from datetime import date, datetime, timezone
from enum import Enum
from typing import Optional

from sqlmodel import Field, Relationship, SQLModel


class UserRole(str, Enum):
    admin = "admin"
    member = "member"


class LoanStatus(str, Enum):
    dipinjam = "dipinjam"
    dikembalikan = "dikembalikan"
    terlambat = "terlambat"


class ReservationStatus(str, Enum):
    menunggu = "menunggu"
    diambil = "diambil"
    dibatalkan = "dibatalkan"


class User(SQLModel, table=True):
    __tablename__ = "users"

    id: Optional[int] = Field(default=None, primary_key=True)
    nim_nip: str = Field(unique=True, index=True, max_length=50)
    nama: str = Field(max_length=120)
    email: str = Field(unique=True, index=True, max_length=150)
    password_hash: str
    role: UserRole = Field(default=UserRole.member)
    is_active: bool = Field(default=True)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    loans: list["Loan"] = Relationship(back_populates="user")
    reservations: list["Reservation"] = Relationship(back_populates="user")


class Category(SQLModel, table=True):
    __tablename__ = "categories"

    id: Optional[int] = Field(default=None, primary_key=True)
    nama_kategori: str = Field(unique=True, index=True, max_length=100)
    deskripsi: Optional[str] = Field(default=None, max_length=500)

    books: list["Book"] = Relationship(back_populates="category")


class Book(SQLModel, table=True):
    __tablename__ = "books"

    id: Optional[int] = Field(default=None, primary_key=True)
    isbn: str = Field(unique=True, index=True, max_length=32)
    judul: str = Field(index=True, max_length=255)
    penulis: str = Field(index=True, max_length=150)
    penerbit: str = Field(max_length=150)
    tahun_terbit: int
    lokasi_rak: str = Field(max_length=50)
    stok_total: int = Field(default=1, ge=0)
    stok_tersedia: int = Field(default=1, ge=0)
    category_id: int = Field(foreign_key="categories.id")

    category: Optional[Category] = Relationship(back_populates="books")
    loans: list["Loan"] = Relationship(back_populates="book")
    reservations: list["Reservation"] = Relationship(back_populates="book")


class Loan(SQLModel, table=True):
    __tablename__ = "loans"

    id: Optional[int] = Field(default=None, primary_key=True)
    kode_transaksi: str = Field(unique=True, index=True, max_length=40)
    user_id: int = Field(foreign_key="users.id")
    book_id: int = Field(foreign_key="books.id")
    tanggal_pinjam: date = Field(default_factory=date.today)
    tanggal_jatuh_tempo: date
    tanggal_kembali: Optional[date] = Field(default=None)
    status: LoanStatus = Field(default=LoanStatus.dipinjam)
    denda: int = Field(default=0, ge=0)
    is_fine_paid: bool = Field(default=True)
    extended_count: int = Field(default=0, ge=0)

    user: Optional[User] = Relationship(back_populates="loans")
    book: Optional[Book] = Relationship(back_populates="loans")


class Reservation(SQLModel, table=True):
    __tablename__ = "reservations"

    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="users.id")
    book_id: int = Field(foreign_key="books.id")
    tanggal_booking: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    status: ReservationStatus = Field(default=ReservationStatus.menunggu)

    user: Optional[User] = Relationship(back_populates="reservations")
    book: Optional[Book] = Relationship(back_populates="reservations")
