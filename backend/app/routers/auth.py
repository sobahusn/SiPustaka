from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlmodel import Session, select

from app.database import get_session
from app.models import User, UserRole
from app.schemas import (
    ChangePasswordRequest,
    TokenResponse,
    UserLogin,
    UserRegister,
    UserResponse,
)
from app.security import (
    create_access_token,
    create_refresh_token,
    get_current_user,
    hash_password,
    limiter,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, session: Session = Depends(get_session)) -> User:
    """Register a new library member account."""
    existing_email = session.exec(select(User).where(User.email == payload.email)).first()
    if existing_email:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email sudah terdaftar.",
        )

    existing_nim = session.exec(select(User).where(User.nim_nip == payload.nim_nip)).first()
    if existing_nim:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="NIM/NIP sudah terdaftar.",
        )

    user = User(
        nim_nip=payload.nim_nip,
        nama=payload.nama,
        email=str(payload.email).lower(),
        password_hash=hash_password(payload.password),
        role=UserRole.member,
        is_active=True,
    )
    session.add(user)
    session.commit()
    session.refresh(user)
    return user


@router.post("/login", response_model=TokenResponse)
@limiter.limit("5/minute")
def login(
    request: Request,
    payload: UserLogin,
    session: Session = Depends(get_session),
) -> TokenResponse:
    """Authenticate user with rate-limiting (max 5 req/min per IP) and issue JWT tokens."""
    email = str(payload.email).lower()
    user = session.exec(select(User).where(User.email == email)).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email atau password salah.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Akun Anda sedang dinonaktifkan. Hubungi petugas perpustakaan.",
        )

    token_data = {"sub": str(user.id), "role": user.role.value, "email": user.email}
    return TokenResponse(
        access_token=create_access_token(token_data),
        refresh_token=create_refresh_token(token_data),
        user=UserResponse.model_validate(user),
    )


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)) -> User:
    """Return the authenticated user's profile."""
    return current_user


@router.put("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> dict[str, str]:
    """Update the authenticated user's password after verifying current password."""
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password saat ini tidak sesuai.",
        )

    current_user.password_hash = hash_password(payload.new_password)
    session.add(current_user)
    session.commit()
    return {"message": "Password berhasil diperbarui."}
