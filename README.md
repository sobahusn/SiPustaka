<p align="left">
  <img src="frontend/public/favicon.svg" alt="SiPustaka Logo" width="64" height="64" />
</p>

# SiPustaka: Sistem Informasi Manajemen Perpustakaan Berbasis Web

SiPustaka adalah aplikasi web manajemen perpustakaan untuk mengelola katalog buku, sirkulasi peminjaman, perpanjangan tenggat, perhitungan denda keterlambatan sebesar Rp 2.000 per hari, booking online, serta ekspor laporan sirkulasi dalam format CSV. Backend dibangun dengan FastAPI, SQLModel, dan NeonDB PostgreSQL, sedangkan frontend dibangun dengan React, TypeScript, Tailwind CSS v4, dan beUI.

## Tampilan dan Halaman Utama

- `/` (Beranda publik OPAC): pencarian buku berdasarkan judul, penulis, ISBN, atau kategori, statistik koleksi langsung dari database, daftar terbitan terbaru, serta jam operasional dan aturan pinjam di footer.
- `/katalog` (Rak buku interaktif): visualisasi punggung buku per kategori, lokasi rak, rasio ketersediaan eksemplar, dan tombol booking buku bagi anggota.
- `/admin` (Meja pustakawan): ringkasan 5 indikator sirkulasi, linimasa jatuh tempo 12 hari ke depan, pemrosesan peminjaman dan pengembalian buku, manajemen koleksi, status anggota, serta ekspor laporan CSV.
- `/riwayat` (Riwayat anggota): daftar pinjaman aktif, perpanjangan tenggat 7 hari, status denda, dan daftar booking.
- `/login` dan `/register` (Autentikasi): halaman masuk dan pendaftaran anggota baru dengan tata letak dua kolom yang terhubung ke katalog publik.

## Tech Stack

| Layer | Teknologi |
| :--- | :--- |
| Backend API | FastAPI, SQLModel, Pydantic v2, Uvicorn |
| Database | NeonDB PostgreSQL, psycopg2-binary (`pool_pre_ping`, `pool_recycle=300`) |
| Autentikasi & Keamanan | passlib[bcrypt], PyJWT (Access & Refresh Token), RBAC (`admin` / `member`), slowapi (5 req/menit), Security Headers Middleware |
| Frontend UI | React 19, TypeScript, Vite, Tailwind CSS v4, beUI (`drawer`, `morphing-modal`, `tabs`, `animated-toast-stack`), Lucide Icons |
| Orkestrasi Monorepo | Bun, concurrently |

## Arsitektur Caching dan Performa

- Cache sisi klien (`frontend/src/lib/cache.ts` dan `frontend/src/hooks/useCachedQuery.ts`): menyimpan respons ke `sessionStorage` dan memori agar refresh (`F5`) merender data langsung tanpa request `GET` ulang, sekaligus menduplikasi request `GET` bersamaan.
- Surgical In-Place Cache Patching: setiap mutasi (`POST /loans`, `PUT /loans/{id}/return`, `PUT /loans/{id}/extend`, `POST /books`, `PUT /books/{id}`, `DELETE /books/{id}`, `POST /reservations`, `PATCH /users/{id}/toggle-status`) mengembalikan payload lengkap beserta delta stok sehingga state React, cache klien, dan ringkasan statistik diperbarui di tempat tanpa memicu `GET` refetch.
- Cache sisi server (`backend/app/cache.py`): cache TTL in-memory dengan patching tertarget (`patch_book_in_cache`, `patch_book_stock_in_cache`, `remove_book_from_cache`, `patch_stats_delta`), header `ETag` (`304 Not Modified`), `Cache-Control: public, max-age=60, stale-while-revalidate=120`, serta `selectinload` untuk mencegah N+1 query pada SQLModel.

## Struktur Direktori

```text
sipustaka/
├── package.json
├── README.md
├── neon.ts
├── .gitignore
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── cache.py
│   │   ├── database.py
│   │   ├── models.py
│   │   ├── schemas.py
│   │   ├── security.py
│   │   └── routers/
│   │       ├── auth.py
│   │       ├── books.py
│   │       ├── categories.py
│   │       ├── loans.py
│   │       ├── public.py
│   │       ├── reports.py
│   │       ├── reservations.py
│   │       └── users.py
│   ├── seed.py
│   ├── Procfile
│   ├── .env.example
│   └── pyproject.toml
└── frontend/
    ├── public/
    │   ├── apple-touch-icon.png
    │   ├── favicon.ico
    │   ├── favicon.svg
    │   ├── icon-192.png
    │   ├── icon-512.png
    │   └── site.webmanifest
    ├── src/
    │   ├── components/
    │   │   ├── AppShell.tsx
    │   │   ├── AuthLayout.tsx
    │   │   ├── BrandLogo.tsx
    │   │   ├── ProtectedRoute.tsx
    │   │   ├── motion/
    │   │   └── ui/
    │   ├── context/
    │   │   ├── AuthContext.tsx
    │   │   └── ToastContext.tsx
    │   ├── hooks/
    │   │   └── useCachedQuery.ts
    │   ├── lib/
    │   │   ├── api.ts
    │   │   ├── bookUtils.ts
    │   │   ├── cache.ts
    │   │   └── utils.ts
    │   ├── pages/
    │   │   ├── AdminDashboardPage.tsx
    │   │   ├── HomePage.tsx
    │   │   ├── KatalogPage.tsx
    │   │   ├── LoginPage.tsx
    │   │   ├── RegisterPage.tsx
    │   │   └── RiwayatPage.tsx
    │   ├── types/
    │   │   └── index.ts
    │   └── App.tsx
    ├── index.html
    ├── netlify.toml
    ├── .env.example
    └── package.json
```

## Quick Start (Menjalankan Proyek Secara Lokal)

1. Salin file konfigurasi `.env.example` menjadi `.env` di folder `backend` dan `frontend`, lalu sesuaikan `DATABASE_URL` dan `SECRET_KEY` pada `backend/.env`:
   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```
2. Jalankan `bun run install:all` dari folder root untuk memasang seluruh dependensi.
3. Jalankan `bun run seed` untuk membuat tabel database dan mengisi akun demo.
4. Jalankan `bun run dev` untuk menyalakan server FastAPI (`http://localhost:8000`) dan Vite (`http://localhost:5173`) secara bersamaan.

Perintah tambahan yang tersedia di `package.json` root:
- `bun run dev:backend`: menjalankan backend FastAPI saja pada port `8000`.
- `bun run dev:frontend`: menjalankan frontend Vite saja pada port `5173`.
- `bun run build`: menjalankan pengecekan TypeScript dan build produksi frontend ke folder `frontend/dist`.

## Skema Basis Data RDBMS (NeonDB PostgreSQL)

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

| Tabel | Kunci Utama & Asing | Fungsi dalam Sistem |
| :--- | :--- | :--- |
| `users` | PK `id`, UK `nim_nip`, UK `email` | Menyimpan akun admin dan anggota beserta status aktif (`is_active`). |
| `categories` | PK `id`, UK `nama_kategori` | Menyimpan daftar kategori koleksi buku. |
| `books` | PK `id`, UK `isbn`, FK `category_id` | Menyimpan metadata buku, lokasi rak, stok total, dan stok tersedia. |
| `loans` | PK `id`, UK `kode_transaksi`, FK `user_id`, FK `book_id` | Mencatat transaksi peminjaman, jatuh tempo, perpanjangan, dan denda. |
| `reservations` | PK `id`, FK `user_id`, FK `book_id` | Mencatat antrean booking buku online sebelum diambil di meja pustakawan. |

## Daftar Endpoint API

| Modul | Method & Endpoint | Hak Akses | Keterangan |
| :--- | :--- | :--- | :--- |
| Publik | `GET /public/stats` | Publik | Mengembalikan jumlah eksemplar koleksi, judul tersedia, eksemplar siap dipinjam, dan anggota aktif. |
| Auth | `POST /auth/register` | Publik | Mendaftarkan akun anggota baru dengan password minimal 8 karakter. |
| Auth | `POST /auth/login` | Publik (5/menit) | Mengautentikasi pengguna dengan rate limiting `slowapi` dan mengeluarkan token JWT. |
| Auth | `GET /auth/me` | Authenticated | Mengembalikan profil pengguna yang sedang masuk. |
| Auth | `PUT /auth/change-password` | Authenticated | Memperbarui password setelah memverifikasi password lama dengan Bcrypt. |
| Katalog | `GET /books` | Publik / Member | Mencari judul, penulis, atau ISBN, memfilter kategori dan ketersediaan, serta paginasi. |
| Katalog | `GET /books/{id}` | Publik / Member | Mengambil detail satu buku berdasarkan ID. |
| Katalog | `POST /books`, `PUT /books/{id}`, `DELETE /books/{id}` | Admin | Menambah, mengubah, dan menghapus data buku serta lokasi rak. |
| Katalog | `GET /categories`, `POST /categories`, `PUT /categories/{id}`, `DELETE /categories/{id}` | Publik / Admin | Melihat daftar kategori dan mengelola kategori buku. |
| Anggota | `GET /users`, `PATCH /users/{id}/toggle-status` | Admin | Melihat daftar anggota dan mengaktifkan atau menangguhkan akun. |
| Sirkulasi | `GET /loans`, `POST /loans` | Member / Admin | Melihat riwayat pinjaman dan mencatat peminjaman baru (maksimal 3 buku aktif per anggota). |
| Sirkulasi | `PUT /loans/{id}/extend` | Owner / Admin | Memperpanjang jatuh tempo selama 7 hari (berlaku 1 kali jika belum terlambat). |
| Sirkulasi | `PUT /loans/{id}/return` | Admin | Memproses pengembalian buku dan menghitung denda otomatis (`Rp 2.000` per hari terlambat). |
| Sirkulasi | `PATCH /loans/{id}/pay-fine` | Admin | Menandai denda keterlambatan sebagai lunas. |
| Booking | `GET /reservations`, `POST /reservations`, `PUT /reservations/{id}/cancel` | Member / Admin | Melihat, membuat, dan membatalkan booking buku online. |
| Booking | `PUT /reservations/{id}/approve` | Admin | Menyetujui booking menjadi transaksi peminjaman aktif. |
| Laporan | `GET /reports/summary` | Admin | Mengambil ringkasan indikator dashboard admin. |
| Laporan | `GET /reports/export-csv` | Admin | Mengunduh seluruh riwayat transaksi sirkulasi dalam format CSV. |

## Panduan Deployment (NeonDB, FastAPI Cloud, dan Netlify)

1. Database (NeonDB):
   Buat project PostgreSQL di Neon, salin connection string berakhiran `?sslmode=require`, masukkan ke `DATABASE_URL` pada `backend/.env`, lalu jalankan `bun run seed` untuk mengisi skema dan data awal.
2. Backend (FastAPI Cloud):
   Deploy folder `backend` menggunakan paket `fastapi[standard]` (`fastapi run app/main.py`) dan isi environment variables `DATABASE_URL`, `SECRET_KEY`, serta `CORS_ORIGINS=http://localhost:5173,https://<nama-app>.netlify.app`.
3. Frontend (Netlify):
   Hubungkan repositori GitHub dengan pengaturan `Base directory: frontend`, `Build command: bun run build`, dan `Publish directory: dist` (sesuai `frontend/netlify.toml`), serta isi environment variable `VITE_API_URL=https://<url-backend>.fastapicloud.dev`.

## Akun Demo

| Peran | Email | Password | Kondisi Data Awal |
| :--- | :--- | :--- | :--- |
| Admin / Pustakawan | `admin@sipustaka.ac.id` | `Admin123!` | Akses penuh ke meja pustakawan, katalog, anggota, dan ekspor CSV. |
| Anggota 1 | `budi@mahasiswa.ac.id` | `Member123!` | Memiliki 1 pinjaman selesai tepat waktu dan 1 pinjaman aktif. |
| Anggota 2 | `siti@mahasiswa.ac.id` | `Member123!` | Memiliki 1 pinjaman terlambat 3 hari (simulasi denda Rp 6.000) dan 1 booking menunggu. |
