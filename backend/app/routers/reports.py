import csv
import io
from datetime import date

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlmodel import Session, select

from app.database import get_session
from app.models import (
    Book,
    Loan,
    LoanStatus,
    Reservation,
    ReservationStatus,
    User,
    UserRole,
)
from app.schemas import ReportSummaryResponse
from app.security import require_admin

router = APIRouter(prefix="/reports", tags=["Reports & MIS"])


@router.get("/summary", response_model=ReportSummaryResponse)
def get_summary(
    session: Session = Depends(get_session),
    _: User = Depends(require_admin),
) -> ReportSummaryResponse:
    """Return KPI summary metrics for the Admin Dashboard (Admin only)."""
    books = session.exec(select(Book)).all()
    members = session.exec(select(User).where(User.role == UserRole.member)).all()
    loans = session.exec(select(Loan)).all()
    pending_res = session.exec(
        select(Reservation).where(Reservation.status == ReservationStatus.menunggu)
    ).all()

    today = date.today()
    active_loans = [ln for ln in loans if ln.status != LoanStatus.dikembalikan]
    overdue_loans = [ln for ln in active_loans if ln.tanggal_jatuh_tempo < today]
    due_today_loans = [ln for ln in active_loans if ln.tanggal_jatuh_tempo == today]

    fines_collected = sum(ln.denda for ln in loans if ln.is_fine_paid and ln.denda > 0)
    fines_unpaid = sum(ln.denda for ln in loans if not ln.is_fine_paid and ln.denda > 0)

    return ReportSummaryResponse(
        total_books=len(books),
        total_copies=sum(b.stok_total for b in books),
        available_copies=sum(b.stok_tersedia for b in books),
        total_members=len(members),
        active_members=sum(1 for m in members if m.is_active),
        active_loans=len(active_loans),
        overdue_loans=len(overdue_loans),
        due_today_loans=len(due_today_loans),
        pending_reservations=len(pending_res),
        total_fines_collected=fines_collected,
        total_fines_unpaid=fines_unpaid,
    )


@router.get("/export-csv")
def export_circulation_csv(
    session: Session = Depends(get_session),
    _: User = Depends(require_admin),
) -> StreamingResponse:
    """Export all circulation transactions as a downloadable CSV report (Admin only)."""
    loans = session.exec(select(Loan).order_by(Loan.id.desc())).all()  # type: ignore[union-attr]
    users_map = {u.id: u for u in session.exec(select(User)).all() if u.id is not None}
    books_map = {b.id: b for b in session.exec(select(Book)).all() if b.id is not None}

    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(
        [
            "Kode Transaksi",
            "NIM/NIP",
            "Nama Anggota",
            "ISBN",
            "Judul Buku",
            "Tanggal Pinjam",
            "Jatuh Tempo",
            "Tanggal Kembali",
            "Status",
            "Denda (Rp)",
            "Status Denda",
        ]
    )

    today = date.today()
    for ln in loans:
        user = users_map.get(ln.user_id)
        book = books_map.get(ln.book_id)
        effective_status = ln.status.value
        effective_fine = ln.denda
        if ln.status != LoanStatus.dikembalikan and ln.tanggal_jatuh_tempo < today:
            effective_status = LoanStatus.terlambat.value
            effective_fine = (today - ln.tanggal_jatuh_tempo).days * 2000

        writer.writerow(
            [
                ln.kode_transaksi,
                user.nim_nip if user else "-",
                user.nama if user else "-",
                book.isbn if book else "-",
                book.judul if book else "-",
                ln.tanggal_pinjam.isoformat(),
                ln.tanggal_jatuh_tempo.isoformat(),
                ln.tanggal_kembali.isoformat() if ln.tanggal_kembali else "-",
                effective_status,
                effective_fine,
                "Lunas" if ln.is_fine_paid else "Belum Lunas",
            ]
        )

    buffer.seek(0)
    return StreamingResponse(
        iter([buffer.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": 'attachment; filename="sipustaka_circulation_report.csv"'
        },
    )
