"""Idempotent database seeder for SiPustaka (demo accounts, catalog, and UAS fine scenarios)."""

from datetime import date, timedelta

from sqlmodel import Session, select

from app.database import create_db_and_tables, engine
from app.models import Book, Category, Loan, LoanStatus, Reservation, ReservationStatus, User, UserRole
from app.security import hash_password


def seed() -> None:
    create_db_and_tables()
    with Session(engine) as session:
        # 1. Users (1 Admin, 2 Members)
        users_data = [
            {
                "nim_nip": "198901012015041001",
                "nama": "Dr. Ahmad Fauzi (Pustakawan)",
                "email": "admin@sipustaka.ac.id",
                "password": "Admin123!",
                "role": UserRole.admin,
            },
            {
                "nim_nip": "240511001",
                "nama": "Budi Santoso",
                "email": "budi@mahasiswa.ac.id",
                "password": "Member123!",
                "role": UserRole.member,
            },
            {
                "nim_nip": "240511002",
                "nama": "Siti Aminah",
                "email": "siti@mahasiswa.ac.id",
                "password": "Member123!",
                "role": UserRole.member,
            },
        ]

        user_map: dict[str, User] = {}
        for item in users_data:
            existing = session.exec(select(User).where(User.email == item["email"])).first()
            if not existing:
                existing = User(
                    nim_nip=item["nim_nip"],
                    nama=item["nama"],
                    email=item["email"],
                    password_hash=hash_password(item["password"]),
                    role=item["role"],
                    is_active=True,
                )
                session.add(existing)
                session.commit()
                session.refresh(existing)
            user_map[item["email"]] = existing

        # 2. Categories (4 categories)
        categories_data = [
            ("Teknologi Informasi", "Pemrograman, rekayasa perangkat lunak, dan arsitektur sistem."),
            ("Sistem Informasi", "Analisis proses bisnis, tata kelola TI, dan sistem enterprise."),
            ("Basis Data & AI", "Perancangan basis data relasional, PostgreSQL, dan kecerdasan buatan."),
            ("Manajemen & Bisnis", "Manajemen proyek TI, kewirausahaan digital, dan strategi organisasi."),
        ]

        cat_map: dict[str, Category] = {}
        for name, desc in categories_data:
            existing = session.exec(select(Category).where(Category.nama_kategori == name)).first()
            if not existing:
                existing = Category(nama_kategori=name, deskripsi=desc)
                session.add(existing)
                session.commit()
                session.refresh(existing)
            cat_map[name] = existing

        # 3. Books (8 sample books)
        books_data = [
            {
                "isbn": "978-0132350884",
                "judul": "Clean Code: A Handbook of Agile Software Craftsmanship",
                "penulis": "Robert C. Martin",
                "penerbit": "Prentice Hall",
                "tahun_terbit": 2008,
                "lokasi_rak": "RAK-A1",
                "stok_total": 5,
                "category": "Teknologi Informasi",
            },
            {
                "isbn": "978-0134757599",
                "judul": "Refactoring: Improving the Design of Existing Code",
                "penulis": "Martin Fowler",
                "penerbit": "Addison-Wesley",
                "tahun_terbit": 2018,
                "lokasi_rak": "RAK-A2",
                "stok_total": 3,
                "category": "Teknologi Informasi",
            },
            {
                "isbn": "978-1119496335",
                "judul": "Systems Analysis and Design",
                "penulis": "Alan Dennis, Barbara Haley Wixom",
                "penerbit": "Wiley",
                "tahun_terbit": 2021,
                "lokasi_rak": "RAK-B1",
                "stok_total": 4,
                "category": "Sistem Informasi",
            },
            {
                "isbn": "978-0136900795",
                "judul": "Management Information Systems: Managing the Digital Firm",
                "penulis": "Kenneth C. Laudon, Jane P. Laudon",
                "penerbit": "Pearson",
                "tahun_terbit": 2022,
                "lokasi_rak": "RAK-B2",
                "stok_total": 4,
                "category": "Sistem Informasi",
            },
            {
                "isbn": "978-1449373320",
                "judul": "Designing Data-Intensive Applications",
                "penulis": "Martin Kleppmann",
                "penerbit": "O'Reilly Media",
                "tahun_terbit": 2017,
                "lokasi_rak": "RAK-C1",
                "stok_total": 4,
                "category": "Basis Data & AI",
            },
            {
                "isbn": "978-0133970777",
                "judul": "Fundamentals of Database Systems",
                "penulis": "Ramez Elmasri, Shamkant B. Navathe",
                "penerbit": "Pearson",
                "tahun_terbit": 2016,
                "lokasi_rak": "RAK-C2",
                "stok_total": 3,
                "category": "Basis Data & AI",
            },
            {
                "isbn": "978-0307887894",
                "judul": "The Lean Startup",
                "penulis": "Eric Ries",
                "penerbit": "Crown Business",
                "tahun_terbit": 2011,
                "lokasi_rak": "RAK-D1",
                "stok_total": 5,
                "category": "Manajemen & Bisnis",
            },
            {
                "isbn": "978-1628251845",
                "judul": "A Guide to the Project Management Body of Knowledge (PMBOK)",
                "penulis": "Project Management Institute",
                "penerbit": "PMI",
                "tahun_terbit": 2021,
                "lokasi_rak": "RAK-D2",
                "stok_total": 2,
                "category": "Manajemen & Bisnis",
            },
        ]

        book_map: dict[str, Book] = {}
        for item in books_data:
            existing = session.exec(select(Book).where(Book.isbn == item["isbn"])).first()
            if not existing:
                cat = cat_map[item["category"]]
                existing = Book(
                    isbn=item["isbn"],
                    judul=item["judul"],
                    penulis=item["penulis"],
                    penerbit=item["penerbit"],
                    tahun_terbit=item["tahun_terbit"],
                    lokasi_rak=item["lokasi_rak"],
                    stok_total=item["stok_total"],
                    stok_tersedia=item["stok_total"],
                    category_id=cat.id,  # type: ignore[arg-type]
                )
                session.add(existing)
                session.commit()
                session.refresh(existing)
            book_map[item["isbn"]] = existing

        # 4. Demo Loans (3 scenarios: returned on time, active, overdue by 3 days)
        budi = user_map["budi@mahasiswa.ac.id"]
        siti = user_map["siti@mahasiswa.ac.id"]
        today = date.today()

        loans_data = [
            {
                "kode_transaksi": "TRX-202612-001",
                "user": budi,
                "book": book_map["978-0132350884"],
                "tanggal_pinjam": today - timedelta(days=10),
                "tanggal_jatuh_tempo": today - timedelta(days=3),
                "tanggal_kembali": today - timedelta(days=4),
                "status": LoanStatus.dikembalikan,
                "denda": 0,
                "is_fine_paid": True,
                "decrement_stock": False,
            },
            {
                "kode_transaksi": "TRX-202612-002",
                "user": budi,
                "book": book_map["978-1449373320"],
                "tanggal_pinjam": today - timedelta(days=3),
                "tanggal_jatuh_tempo": today + timedelta(days=4),
                "tanggal_kembali": None,
                "status": LoanStatus.dipinjam,
                "denda": 0,
                "is_fine_paid": True,
                "decrement_stock": True,
            },
            {
                "kode_transaksi": "TRX-202612-003",
                "user": siti,
                "book": book_map["978-0136900795"],
                "tanggal_pinjam": today - timedelta(days=10),
                "tanggal_jatuh_tempo": today - timedelta(days=3),
                "tanggal_kembali": None,
                "status": LoanStatus.terlambat,
                "denda": 0,
                "is_fine_paid": False,
                "decrement_stock": True,
            },
        ]

        for ln in loans_data:
            existing = session.exec(
                select(Loan).where(Loan.kode_transaksi == ln["kode_transaksi"])
            ).first()
            if not existing:
                loan = Loan(
                    kode_transaksi=ln["kode_transaksi"],
                    user_id=ln["user"].id,  # type: ignore[arg-type]
                    book_id=ln["book"].id,  # type: ignore[arg-type]
                    tanggal_pinjam=ln["tanggal_pinjam"],
                    tanggal_jatuh_tempo=ln["tanggal_jatuh_tempo"],
                    tanggal_kembali=ln["tanggal_kembali"],
                    status=ln["status"],
                    denda=ln["denda"],
                    is_fine_paid=ln["is_fine_paid"],
                )
                session.add(loan)
                if ln["decrement_stock"] and ln["book"].stok_tersedia > 0:
                    ln["book"].stok_tersedia -= 1
                    session.add(ln["book"])
                session.commit()

        # 5. Demo pending reservation for Siti
        pmbok = book_map["978-1628251845"]
        existing_res = session.exec(
            select(Reservation).where(
                Reservation.user_id == siti.id,
                Reservation.book_id == pmbok.id,
            )
        ).first()
        if not existing_res:
            session.add(
                Reservation(
                    user_id=siti.id,  # type: ignore[arg-type]
                    book_id=pmbok.id,  # type: ignore[arg-type]
                    status=ReservationStatus.menunggu,
                )
            )
            session.commit()

    print("SiPustaka database seeded successfully.")


if __name__ == "__main__":
    seed()
