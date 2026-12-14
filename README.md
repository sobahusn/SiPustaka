# SiPustaka — Sistem Informasi Manajemen Perpustakaan Berbasis Web

**SiPustaka** adalah aplikasi manajemen perpustakaan modern berbasis monorepo dengan arsitektur **FastAPI + SQLModel + NeonDB (Serverless PostgreSQL)** di sisi backend dan **React + TypeScript + Tailwind CSS v4 + beUI** di sisi frontend. Dirancang dengan keamanan berlapis (Bcrypt, JWT, RBAC, rate limiting, CORS dinamis, dan security headers) serta alur sirkulasi lengkap (katalog, peminjaman, perpanjangan, denda keterlambatan otomatis, booking online, dan laporan MIS CSV).

---

## Tech Stack

| Layer           | Teknologi                                                                                                                                    |
| :-------------- | :------------------------------------------------------------------------------------------------------------------------------------------- |
| **Backend API** | FastAPI, SQLModel, Pydantic v2, Uvicorn                                                                                                      |
| **Database**    | NeonDB (Serverless PostgreSQL) + `psycopg2-binary` (`pool_pre_ping`, `pool_recycle=300`)                                                     |
| **Keamanan**    | Bcrypt (`passlib`), PyJWT (Access & Refresh Token), RBAC (`admin`/`member`), `slowapi` (Rate Limit 5 req/menit), Security Headers Middleware |
| **Frontend UI** | React 19, TypeScript, Vite, Tailwind CSS v4, beUI (`drawer`, `morphing-modal`, `tabs`, `animated-toast-stack`), Lucide Icons                 |
| **Orkestrasi**  | Bun + `concurrently` (Root Monorepo Runner)                                                                                                  |

---

## Struktur Direktori

```text
sipustaka/
├── package.json              # Root scripts (concurrently: dev, install:all, seed, build)
├── README.md                 # Dokumentasi proyek, ERD, deployment & akun demo
├── .gitignore
├── backend/
│   ├── app/
│   │   ├── main.py           # Entry point FastAPI, CORS, rate limiter & security headers
│   │   ├── database.py       # Koneksi NeonDB PostgreSQL & session generator
│   │   ├── models.py         # 5 tabel relasional SQLModel
│   │   ├── schemas.py        # Skema validasi request/response Pydantic
│   │   ├── security.py       # Bcrypt, JWT, RBAC & slowapi limiter
│   │   └── routers/          # auth, books, categories, users, loans, reservations, reports
│   ├── seed.py               # Seeder idempoten akun demo & skenario denda UAS
│   ├── Procfile              # Konfigurasi start production backend
│   ├── .env.example          # Template environment backend
│   └── pyproject.toml        # Dependensi Python (uv)
└── frontend/
    ├── src/
    │   ├── components/       # Navbar, ProtectedRoute, ui/, motion/ (beUI)
    │   ├── context/          # AuthContext, ToastContext
    │   ├── lib/              # api.ts (JWT interceptor & 401 auto-logout), utils.ts
    │   ├── pages/            # Login, Register, Katalog, Riwayat, AdminDashboard
    │   └── App.tsx
    ├── netlify.toml          # Konfigurasi SPA deployment Netlify
    ├── .env.example          # Template VITE_API_URL
    └── package.json
```

---

## Prasyarat

- **Bun** (`>= 1.1`) atau **Node.js** (`>= 20`)
- **Python** (`>= 3.12`) & **uv** (`https://docs.astral.sh/uv/`)
- Akun **NeonDB** (untuk PostgreSQL production; secara default development lokal fallback ke SQLite jika `DATABASE_URL` belum diisi)

---

## Quick Start (1-Command Setup & Run)

1. **Salin template environment:**

   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```

   Sesuaikan `DATABASE_URL` dan `SECRET_KEY` di `backend/.env`.

2. **Install seluruh dependensi (root, backend, frontend):**

   ```bash
   bun run install:all
   ```

3. **Isi data awal & skenario denda UAS:**

   ```bash
   bun run seed
   ```

4. **Jalankan Backend (`:8000`) & Frontend (`:5173`) secara bersamaan:**

   ```bash
   bun run dev
   ```

   - Frontend: `http://localhost:5173`
   - Backend Swagger UI: `http://localhost:8000/docs`

5. **Build Production Frontend:**
   ```bash
   bun run build
   ```

---

## Entity Relationship Diagram (NeonDB PostgreSQL)

```mermaid
erDiagram
    users ||--o{ loans : "meminjam"
    users ||--o{ reservations : "membooking"
    categories ||--o{ books : "mengelompokkan"
    books ||--o{ loans : "dipinjam_dalam"
    books ||--o{ reservations : "dibooking_dalam"

    users {
        int id PK
        string nim_nip UK
        string nama
        string email UK
        string password_hash
        string role
        boolean is_active
        datetime created_at
    }

    categories {
        int id PK
        string nama_kategori UK
        string deskripsi
    }

    books {
        int id PK
        string isbn UK
        string judul
        string penulis
        string penerbit
        int tahun_terbit
        string lokasi_rak
        int stok_total
        int stok_tersedia
        int category_id FK
    }

    loans {
        int id PK
        string kode_transaksi UK
        int user_id FK
        int book_id FK
        date tanggal_pinjam
        date tanggal_jatuh_tempo
        date tanggal_kembali
        string status
        int denda
        boolean is_fine_paid
        int extended_count
    }

    reservations {
        int id PK
        int user_id FK
        int book_id FK
        datetime tanggal_booking
        string status
    }
```

---

## Ringkasan Endpoint API

| Modul         | Method & Path                                         | Akses          | Keterangan                                                     |
| :------------ | :---------------------------------------------------- | :------------- | :------------------------------------------------------------- |
| **Auth**      | `POST /auth/register`                                 | Publik         | Registrasi anggota baru (password >= 8 karakter)               |
|               | `POST /auth/login`                                    | Publik (5/min) | Login JWT + rate limiting `slowapi`                            |
|               | `GET /auth/me`                                        | Authenticated  | Profil pengguna aktif                                          |
|               | `PUT /auth/change-password`                           | Authenticated  | Ubah password terverifikasi Bcrypt                             |
| **Katalog**   | `GET /books`                                          | Publik/Member  | Pencarian judul/penulis/ISBN, filter kategori, stok & paginasi |
|               | `POST/PUT/DELETE /books`                              | Admin          | CRUD koleksi buku & lokasi rak                                 |
|               | `GET /categories`, `POST/PUT/DELETE`                  | Publik / Admin | Manajemen kategori buku                                        |
| **Anggota**   | `GET /users`, `PATCH /users/{id}/toggle-status`       | Admin          | Daftar anggota & suspend/aktivasi akun                         |
| **Sirkulasi** | `GET /loans`, `POST /loans`                           | Member / Admin | Riwayat & transaksi peminjaman (maks. 3 buku aktif)            |
|               | `PUT /loans/{id}/extend`                              | Owner / Admin  | Perpanjang jatuh tempo +7 hari (1x jika belum terlambat)       |
|               | `PUT /loans/{id}/return`                              | Admin          | Pengembalian & hitung denda otomatis (`Rp 2.000/hari`)         |
|               | `PATCH /loans/{id}/pay-fine`                          | Admin          | Pelunasan denda keterlambatan                                  |
| **Booking**   | `POST /reservations`, `PUT /reservations/{id}/cancel` | Member         | Booking buku online & pembatalan                               |
|               | `PUT /reservations/{id}/approve`                      | Admin          | Konversi booking menjadi peminjaman aktif                      |
| **Laporan**   | `GET /reports/summary`                                | Admin          | Ringkasan KPI dashboard                                        |
|               | `GET /reports/export-csv`                             | Admin          | Ekspor laporan sirkulasi ke file CSV                           |

---

## Panduan Deployment (Netlify + NeonDB)

1. **Database (NeonDB):**
   - Buat project baru di [Neon](https://neon.tech) dan salin connection string PostgreSQL (`?sslmode=require`).
2. **Backend (Railway / Render / Fly.io):**
   - Gunakan `backend/Procfile` (`web: uvicorn app.main:app --host 0.0.0.0 --port $PORT`).
   - Set environment variables: `DATABASE_URL`, `SECRET_KEY`, dan `CORS_ORIGINS=https://<nama-app>.netlify.app`.
   - Jalankan `uv run python seed.py` sekali untuk mengisi data awal.
3. **Frontend (Netlify):**
   - Hubungkan repositori ke Netlify (konfigurasi otomatis terbaca dari `frontend/netlify.toml`).
   - Set environment variable `VITE_API_URL=https://<url-backend-anda>`.

---

## Akun Demo UAS

| Peran                  | Email                   | Password     | Keterangan                                                                          |
| :--------------------- | :---------------------- | :----------- | :---------------------------------------------------------------------------------- |
| **Admin / Pustakawan** | `admin@sipustaka.ac.id` | `Admin123!`  | Akses penuh portal admin, sirkulasi, anggota & ekspor CSV                           |
| **Anggota 1**          | `budi@mahasiswa.ac.id`  | `Member123!` | Memiliki 1 pinjaman selesai & 1 pinjaman aktif                                      |
| **Anggota 2**          | `siti@mahasiswa.ac.id`  | `Member123!` | Memiliki 1 pinjaman terlambat 3 hari (simulasi denda Rp 6.000) & 1 booking menunggu |
