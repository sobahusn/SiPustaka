from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.models import LoanStatus, ReservationStatus, UserRole


# ---------------------------------------------------------------------------
# Auth & User Schemas
# ---------------------------------------------------------------------------
class UserRegister(BaseModel):
    nim_nip: str = Field(min_length=4, max_length=50)
    nama: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

    @field_validator("nim_nip", "nama", mode="before")
    @classmethod
    def strip_text(cls, v: str) -> str:
        return v.strip() if isinstance(v, str) else v


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class UserResponse(BaseModel):
    id: int
    nim_nip: str
    nama: str
    email: EmailStr
    role: UserRole
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserResponse


# ---------------------------------------------------------------------------
# Category Schemas
# ---------------------------------------------------------------------------
class CategoryCreate(BaseModel):
    nama_kategori: str = Field(min_length=2, max_length=100)
    deskripsi: Optional[str] = Field(default=None, max_length=500)

    @field_validator("nama_kategori", "deskripsi", mode="before")
    @classmethod
    def strip_text(cls, v: Optional[str]) -> Optional[str]:
        return v.strip() if isinstance(v, str) else v


class CategoryUpdate(BaseModel):
    nama_kategori: Optional[str] = Field(default=None, min_length=2, max_length=100)
    deskripsi: Optional[str] = Field(default=None, max_length=500)


class CategoryResponse(BaseModel):
    id: int
    nama_kategori: str
    deskripsi: Optional[str] = None

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Book Schemas
# ---------------------------------------------------------------------------
class BookCreate(BaseModel):
    isbn: str = Field(min_length=5, max_length=32)
    judul: str = Field(min_length=1, max_length=255)
    penulis: str = Field(min_length=1, max_length=150)
    penerbit: str = Field(min_length=1, max_length=150)
    tahun_terbit: int = Field(ge=1450, le=2100)
    lokasi_rak: str = Field(min_length=1, max_length=50)
    stok_total: int = Field(ge=0, le=10000)
    stok_tersedia: Optional[int] = Field(default=None, ge=0, le=10000)
    category_id: int

    @field_validator("isbn", "judul", "penulis", "penerbit", "lokasi_rak", mode="before")
    @classmethod
    def strip_text(cls, v: str) -> str:
        return v.strip() if isinstance(v, str) else v


class BookUpdate(BaseModel):
    isbn: Optional[str] = Field(default=None, min_length=5, max_length=32)
    judul: Optional[str] = Field(default=None, min_length=1, max_length=255)
    penulis: Optional[str] = Field(default=None, min_length=1, max_length=150)
    penerbit: Optional[str] = Field(default=None, min_length=1, max_length=150)
    tahun_terbit: Optional[int] = Field(default=None, ge=1450, le=2100)
    lokasi_rak: Optional[str] = Field(default=None, min_length=1, max_length=50)
    stok_total: Optional[int] = Field(default=None, ge=0, le=10000)
    stok_tersedia: Optional[int] = Field(default=None, ge=0, le=10000)
    category_id: Optional[int] = None


class BookResponse(BaseModel):
    id: int
    isbn: str
    judul: str
    penulis: str
    penerbit: str
    tahun_terbit: int
    lokasi_rak: str
    stok_total: int
    stok_tersedia: int
    category_id: int
    category_name: Optional[str] = None

    model_config = {"from_attributes": True}


class PaginatedBooksResponse(BaseModel):
    items: list[BookResponse]
    total: int
    page: int
    limit: int


class BookStockDelta(BaseModel):
    id: int
    stok_tersedia: int
    stok_total: int


class BookMutationResponse(BaseModel):
    book: BookResponse


class BookDeleteResponse(BaseModel):
    deleted_id: int


class UserMutationResponse(BaseModel):
    user: UserResponse


# ---------------------------------------------------------------------------
# Loan Schemas
# ---------------------------------------------------------------------------
class LoanCreate(BaseModel):
    user_id: int
    book_id: int
    duration_days: int = Field(default=7, ge=1, le=30)


class LoanResponse(BaseModel):
    id: int
    kode_transaksi: str
    user_id: int
    book_id: int
    tanggal_pinjam: date
    tanggal_jatuh_tempo: date
    tanggal_kembali: Optional[date] = None
    status: LoanStatus
    denda: int
    is_fine_paid: bool
    extended_count: int
    user_nama: Optional[str] = None
    user_nim_nip: Optional[str] = None
    book_judul: Optional[str] = None
    book_isbn: Optional[str] = None
    estimated_fine: int = 0

    model_config = {"from_attributes": True}


class LoanMutationResponse(BaseModel):
    loan: LoanResponse


class LoanStockMutationResponse(BaseModel):
    loan: LoanResponse
    book_stock: BookStockDelta
    reservation_id: Optional[int] = None


# ---------------------------------------------------------------------------
# Reservation Schemas
# ---------------------------------------------------------------------------
class ReservationCreate(BaseModel):
    book_id: int


class ReservationResponse(BaseModel):
    id: int
    user_id: int
    book_id: int
    tanggal_booking: datetime
    status: ReservationStatus
    user_nama: Optional[str] = None
    user_nim_nip: Optional[str] = None
    book_judul: Optional[str] = None
    book_isbn: Optional[str] = None
    book_stok_tersedia: Optional[int] = None

    model_config = {"from_attributes": True}


class ReservationMutationResponse(BaseModel):
    reservation: ReservationResponse


# ---------------------------------------------------------------------------
# Report Schemas
# ---------------------------------------------------------------------------
class PublicStatsResponse(BaseModel):
    total_exemplars: int
    available_titles: int
    available_exemplars: int
    active_members: int


class ReportSummaryResponse(BaseModel):
    total_books: int
    total_copies: int
    available_copies: int
    total_members: int
    active_members: int
    active_loans: int
    overdue_loans: int
    due_today_loans: int
    pending_reservations: int
    total_fines_collected: int
    total_fines_unpaid: int
