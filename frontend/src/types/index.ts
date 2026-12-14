export type UserRole = 'admin' | 'member'
export type LoanStatus = 'dipinjam' | 'dikembalikan' | 'terlambat'
export type ReservationStatus = 'menunggu' | 'diambil' | 'dibatalkan'

export interface User {
  id: number
  nim_nip: string
  nama: string
  email: string
  role: UserRole
  is_active: boolean
  created_at: string
}

export interface TokenResponse {
  access_token: string
  refresh_token: string
  token_type: string
  user: User
}

export interface Category {
  id: number
  nama_kategori: string
  deskripsi?: string | null
}

export interface Book {
  id: number
  isbn: string
  judul: string
  penulis: string
  penerbit: string
  tahun_terbit: number
  lokasi_rak: string
  stok_total: number
  stok_tersedia: number
  category_id: number
  category_name?: string | null
}

export interface PaginatedBooks {
  items: Book[]
  total: number
  page: number
  limit: number
}

export interface BookStockDelta {
  id: number
  stok_tersedia: number
  stok_total: number
}

export interface BookMutationResponse {
  book: Book
}

export interface BookDeleteResponse {
  deleted_id: number
}

export interface LoanMutationResponse {
  loan: Loan
}

export interface LoanStockMutationResponse {
  loan: Loan
  book_stock: BookStockDelta
  reservation_id?: number | null
}

export interface ReservationMutationResponse {
  reservation: Reservation
}

export interface UserMutationResponse {
  user: User
}

export interface Loan {
  id: number
  kode_transaksi: string
  user_id: number
  book_id: number
  tanggal_pinjam: string
  tanggal_jatuh_tempo: string
  tanggal_kembali?: string | null
  status: LoanStatus
  denda: number
  is_fine_paid: boolean
  extended_count: number
  user_nama?: string | null
  user_nim_nip?: string | null
  book_judul?: string | null
  book_isbn?: string | null
  estimated_fine: number
}

export interface Reservation {
  id: number
  user_id: number
  book_id: number
  tanggal_booking: string
  status: ReservationStatus
  user_nama?: string | null
  user_nim_nip?: string | null
  book_judul?: string | null
  book_isbn?: string | null
  book_stok_tersedia?: number | null
}

export interface PublicStats {
  total_exemplars: number
  available_titles: number
  available_exemplars: number
  active_members: number
}

export interface ReportSummary {
  total_books: number
  total_copies: number
  available_copies: number
  total_members: number
  active_members: number
  active_loans: number
  overdue_loans: number
  due_today_loans: number
  pending_reservations: number
  total_fines_collected: number
  total_fines_unpaid: number
}
