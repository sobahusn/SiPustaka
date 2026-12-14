from datetime import date, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlmodel import Session, func, select

from app.database import get_session
from app.models import Book, Loan, LoanStatus, User, UserRole
from app.schemas import LoanCreate, LoanResponse
from app.security import require_active_user, require_admin

router = APIRouter(prefix="/loans", tags=["Loans & Circulation"])

FINE_PER_DAY = 2000
MAX_ACTIVE_LOANS = 3


def generate_transaction_code(session: Session) -> str:
    """Generate a unique transaction code like TRX-202612-001."""
    today = date.today()
    prefix = f"TRX-{today.strftime('%Y%m')}-"
    existing_count = session.exec(
        select(func.count()).select_from(Loan).where(Loan.kode_transaksi.like(f"{prefix}%"))  # type: ignore[attr-defined]
    ).one()
    seq = existing_count + 1
    while True:
        candidate = f"{prefix}{seq:03d}"
        if not session.exec(select(Loan).where(Loan.kode_transaksi == candidate)).first():
            return candidate
        seq += 1


def serialize_loan(loan: Loan, session: Session) -> LoanResponse:
    """Serialize a Loan with related user/book metadata and live fine estimate."""
    user = session.get(User, loan.user_id)
    book = session.get(Book, loan.book_id)

    estimated_fine = loan.denda
    effective_status = loan.status
    if loan.status != LoanStatus.dikembalikan:
        overdue_days = max(0, (date.today() - loan.tanggal_jatuh_tempo).days)
        estimated_fine = overdue_days * FINE_PER_DAY
        if overdue_days > 0:
            effective_status = LoanStatus.terlambat

    return LoanResponse(
        id=loan.id,  # type: ignore[arg-type]
        kode_transaksi=loan.kode_transaksi,
        user_id=loan.user_id,
        book_id=loan.book_id,
        tanggal_pinjam=loan.tanggal_pinjam,
        tanggal_jatuh_tempo=loan.tanggal_jatuh_tempo,
        tanggal_kembali=loan.tanggal_kembali,
        status=effective_status,
        denda=loan.denda,
        is_fine_paid=loan.is_fine_paid,
        extended_count=loan.extended_count,
        user_nama=user.nama if user else None,
        user_nim_nip=user.nim_nip if user else None,
        book_judul=book.judul if book else None,
        book_isbn=book.isbn if book else None,
        estimated_fine=estimated_fine,
    )


def create_loan_record(
    session: Session,
    user: User,
    book: Book,
    duration_days: int = 7,
) -> Loan:
    """Shared helper to validate borrowing rules, create a Loan, and decrement stock."""
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Akun anggota sedang dinonaktifkan dan tidak dapat meminjam buku.",
        )

    active_loans_count = session.exec(
        select(func.count())
        .select_from(Loan)
        .where(Loan.user_id == user.id, Loan.status != LoanStatus.dikembalikan)
    ).one()
    if active_loans_count >= MAX_ACTIVE_LOANS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Batas maksimal peminjaman aktif ({MAX_ACTIVE_LOANS} buku) telah tercapai.",
        )

    if book.stok_tersedia <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Stok buku sedang habis.",
        )

    today = date.today()
    loan = Loan(
        kode_transaksi=generate_transaction_code(session),
        user_id=user.id,  # type: ignore[arg-type]
        book_id=book.id,  # type: ignore[arg-type]
        tanggal_pinjam=today,
        tanggal_jatuh_tempo=today + timedelta(days=duration_days),
        status=LoanStatus.dipinjam,
        denda=0,
        is_fine_paid=True,
        extended_count=0,
    )
    book.stok_tersedia -= 1
    session.add(book)
    session.add(loan)
    session.commit()
    session.refresh(loan)
    return loan


@router.get("", response_model=list[LoanResponse])
def list_loans(
    status_filter: Optional[LoanStatus] = Query(default=None, alias="status"),
    current_user: User = Depends(require_active_user),
    session: Session = Depends(get_session),
) -> list[LoanResponse]:
    """List loans (Admin sees all; Member sees only their own loans)."""
    stmt = select(Loan)
    if current_user.role != UserRole.admin:
        stmt = stmt.where(Loan.user_id == current_user.id)
    if status_filter is not None:
        stmt = stmt.where(Loan.status == status_filter)

    loans = session.exec(stmt.order_by(Loan.id.desc())).all()  # type: ignore[union-attr]
    return [serialize_loan(loan, session) for loan in loans]


@router.post("", response_model=LoanResponse, status_code=status.HTTP_201_CREATED)
def create_loan(
    payload: LoanCreate,
    current_user: User = Depends(require_active_user),
    session: Session = Depends(get_session),
) -> LoanResponse:
    """Create a new loan (Admin can lend to any member; Member can lend for self)."""
    if current_user.role != UserRole.admin and payload.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Anda hanya dapat membuat peminjaman untuk akun Anda sendiri.",
        )

    target_user = session.get(User, payload.user_id)
    if not target_user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Anggota tidak ditemukan.")

    book = session.get(Book, payload.book_id)
    if not book:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Buku tidak ditemukan.")

    loan = create_loan_record(session, target_user, book, payload.duration_days)
    return serialize_loan(loan, session)


@router.put("/{loan_id}/extend", response_model=LoanResponse)
def extend_loan(
    loan_id: int,
    current_user: User = Depends(require_active_user),
    session: Session = Depends(get_session),
) -> LoanResponse:
    """Extend loan due date by +7 days (allowed once if not overdue)."""
    loan = session.get(Loan, loan_id)
    if not loan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Data peminjaman tidak ditemukan.")

    if current_user.role != UserRole.admin and loan.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Akses ditolak.")

    if loan.status == LoanStatus.dikembalikan:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Buku sudah dikembalikan.",
        )

    if date.today() > loan.tanggal_jatuh_tempo:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Peminjaman yang sudah terlambat tidak dapat diperpanjang.",
        )

    if loan.extended_count >= 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Perpanjangan hanya diperbolehkan 1 kali per transaksi.",
        )

    loan.tanggal_jatuh_tempo = loan.tanggal_jatuh_tempo + timedelta(days=7)
    loan.extended_count += 1
    session.add(loan)
    session.commit()
    session.refresh(loan)
    return serialize_loan(loan, session)


@router.put("/{loan_id}/return", response_model=LoanResponse)
def return_loan(
    loan_id: int,
    session: Session = Depends(get_session),
    _: User = Depends(require_admin),
) -> LoanResponse:
    """Process book return, auto-calculate overdue fine (Rp 2.000/day), and restore stock (Admin only)."""
    loan = session.get(Loan, loan_id)
    if not loan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Data peminjaman tidak ditemukan.")

    if loan.status == LoanStatus.dikembalikan:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Buku sudah dikembalikan sebelumnya.",
        )

    today = date.today()
    overdue_days = max(0, (today - loan.tanggal_jatuh_tempo).days)
    fine = overdue_days * FINE_PER_DAY

    loan.tanggal_kembali = today
    loan.denda = fine
    loan.is_fine_paid = fine == 0
    loan.status = LoanStatus.dikembalikan

    book = session.get(Book, loan.book_id)
    if book and book.stok_tersedia < book.stok_total:
        book.stok_tersedia += 1
        session.add(book)

    session.add(loan)
    session.commit()
    session.refresh(loan)
    return serialize_loan(loan, session)


@router.patch("/{loan_id}/pay-fine", response_model=LoanResponse)
def pay_fine(
    loan_id: int,
    session: Session = Depends(get_session),
    _: User = Depends(require_admin),
) -> LoanResponse:
    """Mark an overdue loan fine as paid (Admin only)."""
    loan = session.get(Loan, loan_id)
    if not loan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Data peminjaman tidak ditemukan.")

    loan.is_fine_paid = True
    session.add(loan)
    session.commit()
    session.refresh(loan)
    return serialize_loan(loan, session)
