from fastapi import APIRouter, Depends, Request, Response
from sqlmodel import Session, func, select

from app.cache import apply_cache_headers, get_cached, set_cached
from app.database import get_session
from app.models import Book, User, UserRole
from app.schemas import PublicStatsResponse

router = APIRouter(prefix="/public", tags=["Public OPAC"])


@router.get("/stats", response_model=PublicStatsResponse)
def get_public_stats(
    request: Request,
    response: Response,
    session: Session = Depends(get_session),
) -> PublicStatsResponse | Response:
    """Return live collection and member counts for the public OPAC homepage."""
    cached = get_cached("public:stats")
    if cached is None:
        books = session.exec(select(Book)).all()
        active_members = session.exec(
            select(func.count())
            .select_from(User)
            .where(User.role == UserRole.member, User.is_active == True)  # noqa: E712
        ).one()
        cached = {
            "total_exemplars": sum(b.stok_total for b in books),
            "available_titles": sum(1 for b in books if b.stok_tersedia > 0),
            "available_exemplars": sum(b.stok_tersedia for b in books),
            "active_members": active_members,
        }
        set_cached("public:stats", cached, ttl_seconds=120)

    if apply_cache_headers(request, response, cached):
        return Response(status_code=304, headers=dict(response.headers))
    return PublicStatsResponse(**cached)
