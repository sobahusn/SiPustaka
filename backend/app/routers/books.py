from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlmodel import Session, func, or_, select

from app.database import get_session
from app.models import Book, Category, Loan, LoanStatus, User
from app.schemas import BookCreate, BookResponse, BookUpdate, PaginatedBooksResponse
from app.security import require_admin

router = APIRouter(prefix="/books", tags=["Books"])


def _to_book_response(book: Book, category_map: dict[int, str]) -> BookResponse:
    return BookResponse(
        id=book.id,  # type: ignore[arg-type]
        isbn=book.isbn,
        judul=book.judul,
        penulis=book.penulis,
        penerbit=book.penerbit,
        tahun_terbit=book.tahun_terbit,
        lokasi_rak=book.lokasi_rak,
        stok_total=book.stok_total,
        stok_tersedia=book.stok_tersedia,
        category_id=book.category_id,
        category_name=category_map.get(book.category_id),
    )


@router.get("", response_model=PaginatedBooksResponse)
def list_books(
    q: Optional[str] = Query(default=None, description="Search by title, author, or ISBN"),
    category_id: Optional[int] = Query(default=None),
    available_only: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    session: Session = Depends(get_session),
) -> PaginatedBooksResponse:
    """Search, filter, and paginate library books."""
    stmt = select(Book)
    count_stmt = select(func.count()).select_from(Book)

    filters = []
    if q:
        pattern = f"%{q.strip()}%"
        filters.append(
            or_(
                Book.judul.ilike(pattern),  # type: ignore[attr-defined]
                Book.penulis.ilike(pattern),  # type: ignore[attr-defined]
                Book.isbn.ilike(pattern),  # type: ignore[attr-defined]
            )
        )
    if category_id is not None:
        filters.append(Book.category_id == category_id)
    if available_only:
        filters.append(Book.stok_tersedia > 0)

    for flt in filters:
        stmt = stmt.where(flt)
        count_stmt = count_stmt.where(flt)

    total = session.exec(count_stmt).one()
    offset = (page - 1) * limit
    books = session.exec(stmt.order_by(Book.judul).offset(offset).limit(limit)).all()

    categories = session.exec(select(Category)).all()
    category_map = {c.id: c.nama_kategori for c in categories if c.id is not None}

    return PaginatedBooksResponse(
        items=[_to_book_response(b, category_map) for b in books],
        total=total,
        page=page,
        limit=limit,
    )


@router.get("/{book_id}", response_model=BookResponse)
def get_book(book_id: int, session: Session = Depends(get_session)) -> BookResponse:
    """Get book details by ID."""
    book = session.get(Book, book_id)
    if not book:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Buku tidak ditemukan.")
    category = session.get(Category, book.category_id)
    category_map = {category.id: category.nama_kategori} if category and category.id else {}
    return _to_book_response(book, category_map)


@router.post("", response_model=BookResponse, status_code=status.HTTP_201_CREATED)
def create_book(
    payload: BookCreate,
    session: Session = Depends(get_session),
    _: User = Depends(require_admin),
) -> BookResponse:
    """Add a new book to the catalog (Admin only)."""
    existing = session.exec(select(Book).where(Book.isbn == payload.isbn)).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="ISBN sudah terdaftar.")

    category = session.get(Category, payload.category_id)
    if not category:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Kategori tidak ditemukan.")

    stok_tersedia = (
        payload.stok_tersedia if payload.stok_tersedia is not None else payload.stok_total
    )
    if stok_tersedia > payload.stok_total:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Stok tersedia tidak boleh melebihi stok total.",
        )

    book = Book(
        isbn=payload.isbn,
        judul=payload.judul,
        penulis=payload.penulis,
        penerbit=payload.penerbit,
        tahun_terbit=payload.tahun_terbit,
        lokasi_rak=payload.lokasi_rak,
        stok_total=payload.stok_total,
        stok_tersedia=stok_tersedia,
        category_id=payload.category_id,
    )
    session.add(book)
    session.commit()
    session.refresh(book)
    return _to_book_response(book, {category.id: category.nama_kategori} if category.id else {})


@router.put("/{book_id}", response_model=BookResponse)
def update_book(
    book_id: int,
    payload: BookUpdate,
    session: Session = Depends(get_session),
    _: User = Depends(require_admin),
) -> BookResponse:
    """Update book metadata or stock (Admin only)."""
    book = session.get(Book, book_id)
    if not book:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Buku tidak ditemukan.")

    update_data = payload.model_dump(exclude_unset=True)
    if "category_id" in update_data:
        cat = session.get(Category, update_data["category_id"])
        if not cat:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Kategori tidak ditemukan."
            )

    new_total = update_data.get("stok_total", book.stok_total)
    new_avail = update_data.get("stok_tersedia", book.stok_tersedia)
    if new_avail > new_total:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Stok tersedia tidak boleh melebihi stok total.",
        )

    for key, value in update_data.items():
        setattr(book, key, value)

    session.add(book)
    session.commit()
    session.refresh(book)
    category = session.get(Category, book.category_id)
    category_map = {category.id: category.nama_kategori} if category and category.id else {}
    return _to_book_response(book, category_map)


@router.delete("/{book_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_book(
    book_id: int,
    session: Session = Depends(get_session),
    _: User = Depends(require_admin),
) -> None:
    """Delete a book if it has no active loans (Admin only)."""
    book = session.get(Book, book_id)
    if not book:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Buku tidak ditemukan.")

    active_loan = session.exec(
        select(Loan).where(
            Loan.book_id == book_id,
            Loan.status != LoanStatus.dikembalikan,
        )
    ).first()
    if active_loan:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Buku tidak dapat dihapus karena sedang dipinjam.",
        )

    session.delete(book)
    session.commit()
