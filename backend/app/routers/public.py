from fastapi import APIRouter, Depends
from sqlmodel import Session, func, select

from app.database import get_session
from app.models import Book, User, UserRole
from app.schemas import PublicStatsResponse

router = APIRouter(prefix="/public", tags=["Public OPAC"])


@router.get("/stats", response_model=PublicStatsResponse)
def get_public_stats(session: Session = Depends(get_session)) -> PublicStatsResponse:
    """Return live collection and member counts for the public OPAC homepage."""
    books = session.exec(select(Book)).all()
    active_members = session.exec(
        select(func.count())
        .select_from(User)
        .where(User.role == UserRole.member, User.is_active == True)  # noqa: E712
    ).one()

    return PublicStatsResponse(
        total_exemplars=sum(b.stok_total for b in books),
        available_titles=sum(1 for b in books if b.stok_tersedia > 0),
        available_exemplars=sum(b.stok_tersedia for b in books),
        active_members=active_members,
    )
