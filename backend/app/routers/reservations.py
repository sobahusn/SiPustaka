from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select

from app.database import get_session
from app.models import Book, Reservation, ReservationStatus, User, UserRole
from app.routers.loans import create_loan_record
from app.schemas import LoanResponse, ReservationCreate, ReservationResponse
from app.security import require_active_user, require_admin

router = APIRouter(prefix="/reservations", tags=["Reservations"])


def _serialize_reservation(res: Reservation, session: Session) -> ReservationResponse:
    user = session.get(User, res.user_id)
    book = session.get(Book, res.book_id)
    return ReservationResponse(
        id=res.id,  # type: ignore[arg-type]
        user_id=res.user_id,
        book_id=res.book_id,
        tanggal_booking=res.tanggal_booking,
        status=res.status,
        user_nama=user.nama if user else None,
        user_nim_nip=user.nim_nip if user else None,
        book_judul=book.judul if book else None,
        book_isbn=book.isbn if book else None,
        book_stok_tersedia=book.stok_tersedia if book else None,
    )


@router.get("", response_model=list[ReservationResponse])
def list_reservations(
    current_user: User = Depends(require_active_user),
    session: Session = Depends(get_session),
) -> list[ReservationResponse]:
    """List reservations (Admin sees all; Member sees only their own)."""
    stmt = select(Reservation)
    if current_user.role != UserRole.admin:
        stmt = stmt.where(Reservation.user_id == current_user.id)

    rows = session.exec(stmt.order_by(Reservation.id.desc())).all()  # type: ignore[union-attr]
    return [_serialize_reservation(r, session) for r in rows]


@router.post("", response_model=ReservationResponse, status_code=status.HTTP_201_CREATED)
def create_reservation(
    payload: ReservationCreate,
    current_user: User = Depends(require_active_user),
    session: Session = Depends(get_session),
) -> ReservationResponse:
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
    return _serialize_reservation(reservation, session)


@router.put("/{reservation_id}/approve", response_model=LoanResponse)
def approve_reservation(
    reservation_id: int,
    session: Session = Depends(get_session),
    _: User = Depends(require_admin),
) -> LoanResponse:
    """Approve a pending reservation and convert it into an active loan (Admin only)."""
    from app.routers.loans import serialize_loan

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
    return serialize_loan(loan, session)


@router.put("/{reservation_id}/cancel", response_model=ReservationResponse)
def cancel_reservation(
    reservation_id: int,
    current_user: User = Depends(require_active_user),
    session: Session = Depends(get_session),
) -> ReservationResponse:
    """Cancel a pending reservation (Owner or Admin)."""
    reservation = session.get(Reservation, reservation_id)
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
    return _serialize_reservation(reservation, session)
