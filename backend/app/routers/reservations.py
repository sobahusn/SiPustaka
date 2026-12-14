from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import selectinload
from sqlmodel import Session, select

from app.database import get_session
from app.models import Book, Reservation, ReservationStatus, User, UserRole
from app.routers.loans import create_loan_record, serialize_loan
from app.schemas import (
    BookStockDelta,
    LoanStockMutationResponse,
    ReservationCreate,
    ReservationMutationResponse,
    ReservationResponse,
)
from app.security import require_active_user, require_admin

router = APIRouter(prefix="/reservations", tags=["Reservations"])


def _serialize_reservation(
    res: Reservation,
    user: Optional[User] = None,
    book: Optional[Book] = None,
) -> ReservationResponse:
    resolved_user = user or res.user
    resolved_book = book or res.book
    return ReservationResponse(
        id=res.id,  # type: ignore[arg-type]
        user_id=res.user_id,
        book_id=res.book_id,
        tanggal_booking=res.tanggal_booking,
        status=res.status,
        user_nama=resolved_user.nama if resolved_user else None,
        user_nim_nip=resolved_user.nim_nip if resolved_user else None,
        book_judul=resolved_book.judul if resolved_book else None,
        book_isbn=resolved_book.isbn if resolved_book else None,
        book_stok_tersedia=resolved_book.stok_tersedia if resolved_book else None,
    )


@router.get("", response_model=list[ReservationResponse])
def list_reservations(
    current_user: User = Depends(require_active_user),
    session: Session = Depends(get_session),
) -> list[ReservationResponse]:
    """List reservations with eager loading (Admin sees all; Member sees only own)."""
    stmt = select(Reservation).options(
        selectinload(Reservation.user),  # type: ignore[arg-type]
        selectinload(Reservation.book),  # type: ignore[arg-type]
    )
    if current_user.role != UserRole.admin:
        stmt = stmt.where(Reservation.user_id == current_user.id)

    rows = session.exec(stmt.order_by(Reservation.id.desc())).all()  # type: ignore[union-attr]
    return [_serialize_reservation(r) for r in rows]


@router.post("", response_model=ReservationMutationResponse, status_code=status.HTTP_201_CREATED)
def create_reservation(
    payload: ReservationCreate,
    current_user: User = Depends(require_active_user),
    session: Session = Depends(get_session),
) -> ReservationMutationResponse:
    """Create a book booking/reservation for the logged-in member."""
    book = session.get(Book, payload.book_id)
    if not book:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Buku tidak ditemukan.")

    if book.stok_tersedia <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Stok buku sedang kosong sehingga tidak dapat dibooking.",
        )

    existing = session.exec(
        select(Reservation).where(
            Reservation.user_id == current_user.id,
            Reservation.book_id == payload.book_id,
            Reservation.status == ReservationStatus.menunggu,
        )
    ).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Anda sudah memiliki booking aktif untuk buku ini.",
        )

    reservation = Reservation(
        user_id=current_user.id,  # type: ignore[arg-type]
        book_id=payload.book_id,
        status=ReservationStatus.menunggu,
    )
    session.add(reservation)
    session.commit()
    session.refresh(reservation)
    return ReservationMutationResponse(
        reservation=_serialize_reservation(reservation, current_user, book)
    )


@router.put("/{reservation_id}/approve", response_model=LoanStockMutationResponse)
def approve_reservation(
    reservation_id: int,
    session: Session = Depends(get_session),
    _: User = Depends(require_admin),
) -> LoanStockMutationResponse:
    """Approve a pending reservation, convert into an active loan, and return stock delta."""
    reservation = session.get(Reservation, reservation_id)
    if not reservation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking tidak ditemukan.")

    if reservation.status != ReservationStatus.menunggu:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Hanya booking berstatus 'menunggu' yang dapat disetujui.",
        )

    user = session.get(User, reservation.user_id)
    book = session.get(Book, reservation.book_id)
    if not user or not book:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Data user atau buku tidak valid.")

    loan = create_loan_record(session, user, book, duration_days=7)
    reservation.status = ReservationStatus.diambil
    session.add(reservation)
    session.commit()
    return LoanStockMutationResponse(
        loan=serialize_loan(loan, user, book),
        book_stock=BookStockDelta(
            id=book.id,  # type: ignore[arg-type]
            stok_tersedia=book.stok_tersedia,
            stok_total=book.stok_total,
        ),
        reservation_id=reservation.id,
    )


@router.put("/{reservation_id}/cancel", response_model=ReservationMutationResponse)
def cancel_reservation(
    reservation_id: int,
    current_user: User = Depends(require_active_user),
    session: Session = Depends(get_session),
) -> ReservationMutationResponse:
    """Cancel a pending reservation (Owner or Admin)."""
    reservation = session.exec(
        select(Reservation)
        .options(selectinload(Reservation.user), selectinload(Reservation.book))  # type: ignore[arg-type]
        .where(Reservation.id == reservation_id)
    ).first()
    if not reservation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking tidak ditemukan.")

    if current_user.role != UserRole.admin and reservation.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Akses ditolak.")

    if reservation.status != ReservationStatus.menunggu:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Booking sudah diproses sebelumnya.",
        )

    reservation.status = ReservationStatus.dibatalkan
    session.add(reservation)
    session.commit()
    session.refresh(reservation)
    return ReservationMutationResponse(reservation=_serialize_reservation(reservation))
