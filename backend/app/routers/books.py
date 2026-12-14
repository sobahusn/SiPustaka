from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy.orm import selectinload
from sqlmodel import Session, func, or_, select

from app.cache import (
    apply_cache_headers,
    get_cached,
    patch_book_in_cache,
    patch_stats_delta,
    remove_book_from_cache,
    set_cached,
)
from app.database import get_session
from app.models import Book, Category, Loan, LoanStatus, User
from app.schemas import (
    BookCreate,
    BookDeleteResponse,
    BookMutationResponse,
    BookResponse,
    BookUpdate,
    PaginatedBooksResponse,
)
from app.security import require_admin

router = APIRouter(prefix="/books", tags=["Books"])


def _to_book_response(book: Book, category_name: Optional[str] = None) -> BookResponse:
    resolved_cat = category_name if category_name is not None else (
        book.category.nama_kategori if book.category else None
    )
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
        category_name=resolved_cat,
    )


@router.get("", response_model=PaginatedBooksResponse)
def list_books(
    request: Request,
    response: Response,
    q: Optional[str] = Query(default=None, description="Search by title, author, or ISBN"),
    category_id: Optional[int] = Query(default=None),
    available_only: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    session: Session = Depends(get_session),
) -> PaginatedBooksResponse | Response:
    """Search, filter, and paginate library books with eager category loading and ETag."""
    is_default_list = not q and category_id is None and not available_only and page == 1
    cache_key = "books:default" if is_default_list and limit == 100 else (
        f"books:{q or ''}:{category_id or ''}:{available_only}:{page}:{limit}"
    )

    cached = get_cached(cache_key)
    if cached is None:
        stmt = select(Book).options(selectinload(Book.category))  # type: ignore[arg-type]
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
        cached = {
            "items": [_to_book_response(b).model_dump() for b in books],
            "total": total,
            "page": page,
            "limit": limit,
        }
        set_cached(cache_key, cached, ttl_seconds=120)

    if apply_cache_headers(request, response, cached):
        return Response(status_code=304, headers=dict(response.headers))
    return PaginatedBooksResponse(**cached)


@router.get("/{book_id}", response_model=BookResponse)
def get_book(book_id: int, session: Session = Depends(get_session)) -> BookResponse:
    """Get book details by ID."""
    book = session.exec(
        select(Book).options(selectinload(Book.category)).where(Book.id == book_id)  # type: ignore[arg-type]
    ).first()
    if not book:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Buku tidak ditemukan.")
    return _to_book_response(book)


@router.post("", response_model=BookMutationResponse, status_code=status.HTTP_201_CREATED)
def create_book(
    payload: BookCreate,
    session: Session = Depends(get_session),
    _: User = Depends(require_admin),
) -> BookMutationResponse:
    """Add a new book and surgically patch server cache (Admin only)."""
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

    book_resp = _to_book_response(book, category.nama_kategori)
    patch_book_in_cache(book_resp.model_dump())
    patch_stats_delta(
        total_exemplars_delta=book.stok_total,
        available_titles_delta=1 if book.stok_tersedia > 0 else 0,
        available_exemplars_delta=book.stok_tersedia,
    )
    return BookMutationResponse(book=book_resp)


@router.put("/{book_id}", response_model=BookMutationResponse)
def update_book(
    book_id: int,
    payload: BookUpdate,
    session: Session = Depends(get_session),
    _: User = Depends(require_admin),
) -> BookMutationResponse:
    """Update book metadata/stock and surgically patch server cache (Admin only)."""
    book = session.get(Book, book_id)
    if not book:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Buku tidak ditemukan.")

    old_total = book.stok_total
    old_avail = book.stok_tersedia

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
    book_resp = _to_book_response(book, category.nama_kategori if category else None)
    patch_book_in_cache(book_resp.model_dump())

    avail_title_delta = (1 if book.stok_tersedia > 0 else 0) - (1 if old_avail > 0 else 0)
    patch_stats_delta(
        total_exemplars_delta=book.stok_total - old_total,
        available_titles_delta=avail_title_delta,
        available_exemplars_delta=book.stok_tersedia - old_avail,
    )
    return BookMutationResponse(book=book_resp)


@router.delete("/{book_id}", response_model=BookDeleteResponse)
def delete_book(
    book_id: int,
    session: Session = Depends(get_session),
    _: User = Depends(require_admin),
) -> BookDeleteResponse:
    """Delete a book and surgically remove it from server cache (Admin only)."""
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

    old_total = book.stok_total
    old_avail = book.stok_tersedia
    session.delete(book)
    session.commit()

    remove_book_from_cache(book_id)
    patch_stats_delta(
        total_exemplars_delta=-old_total,
        available_titles_delta=-1 if old_avail > 0 else 0,
        available_exemplars_delta=-old_avail,
    )
    return BookDeleteResponse(deleted_id=book_id)
