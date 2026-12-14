from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlmodel import Session, or_, select

from app.cache import patch_stats_delta
from app.database import get_session
from app.models import User, UserRole
from app.schemas import UserMutationResponse, UserResponse
from app.security import require_admin

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("", response_model=list[UserResponse])
def list_users(
    q: Optional[str] = Query(default=None),
    role: Optional[UserRole] = Query(default=None),
    session: Session = Depends(get_session),
    _: User = Depends(require_admin),
) -> list[User]:
    """List library users/members (Admin only)."""
    stmt = select(User)
    if q:
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                User.nama.ilike(pattern),  # type: ignore[attr-defined]
                User.nim_nip.ilike(pattern),  # type: ignore[attr-defined]
                User.email.ilike(pattern),  # type: ignore[attr-defined]
            )
        )
    if role:
        stmt = stmt.where(User.role == role)

    return list(session.exec(stmt.order_by(User.created_at.desc())).all())  # type: ignore[attr-defined]


@router.patch("/{user_id}/toggle-status", response_model=UserMutationResponse)
def toggle_user_status(
    user_id: int,
    session: Session = Depends(get_session),
    admin_user: User = Depends(require_admin),
) -> UserMutationResponse:
    """Suspend or activate a member account and adjust active member count (Admin only)."""
    if admin_user.id == user_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Anda tidak dapat menonaktifkan akun Anda sendiri.",
        )

    user = session.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pengguna tidak ditemukan.")

    user.is_active = not user.is_active
    session.add(user)
    session.commit()
    session.refresh(user)

    if user.role == UserRole.member:
        patch_stats_delta(active_members_delta=1 if user.is_active else -1)

    return UserMutationResponse(user=UserResponse.model_validate(user))
