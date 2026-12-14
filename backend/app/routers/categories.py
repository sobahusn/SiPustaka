from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select

from app.database import get_session
from app.models import Book, Category, User
from app.schemas import CategoryCreate, CategoryResponse, CategoryUpdate
from app.security import require_admin

router = APIRouter(prefix="/categories", tags=["Categories"])


@router.get("", response_model=list[CategoryResponse])
def list_categories(session: Session = Depends(get_session)) -> list[Category]:
    """List all book categories."""
    return list(session.exec(select(Category).order_by(Category.nama_kategori)).all())


@router.post("", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED)
def create_category(
    payload: CategoryCreate,
    session: Session = Depends(get_session),
    _: User = Depends(require_admin),
) -> Category:
    """Create a new category (Admin only)."""
    existing = session.exec(
        select(Category).where(Category.nama_kategori == payload.nama_kategori)
    ).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Nama kategori sudah ada.",
        )

    category = Category(**payload.model_dump())
    session.add(category)
    session.commit()
    session.refresh(category)
    return category


@router.put("/{category_id}", response_model=CategoryResponse)
def update_category(
    category_id: int,
    payload: CategoryUpdate,
    session: Session = Depends(get_session),
    _: User = Depends(require_admin),
) -> Category:
    """Update an existing category (Admin only)."""
    category = session.get(Category, category_id)
    if not category:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Kategori tidak ditemukan.")

    update_data = payload.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(category, key, value)

    session.add(category)
    session.commit()
    session.refresh(category)
    return category


@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_category(
    category_id: int,
    session: Session = Depends(get_session),
    _: User = Depends(require_admin),
) -> None:
    """Delete a category if no books are assigned to it (Admin only)."""
    category = session.get(Category, category_id)
    if not category:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Kategori tidak ditemukan.")

    has_books = session.exec(select(Book).where(Book.category_id == category_id)).first()
    if has_books:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Kategori tidak dapat dihapus karena masih memiliki buku.",
        )

    session.delete(category)
    session.commit()
