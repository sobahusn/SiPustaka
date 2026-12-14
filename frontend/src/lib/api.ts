import { clearAllClientCache } from '@/lib/cache'
import type {
  Book,
  BookDeleteResponse,
  BookMutationResponse,
  Category,
  Loan,
  LoanMutationResponse,
  LoanStockMutationResponse,
  PaginatedBooks,
  PublicStats,
  ReportSummary,
  Reservation,
  ReservationMutationResponse,
  TokenResponse,
  User,
  UserMutationResponse,
} from '@/types'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const TOKEN_KEY = 'sipustaka_access_token'
const USER_KEY = 'sipustaka_user'

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function getStoredUser(): User | null {
  const raw = localStorage.getItem(USER_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as User
  } catch {
    return null
  }
}

export function setAuthStorage(token: string, user: User): void {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

export function clearAuthStorage(): void {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken()
  const headers = new Headers(options.headers)

  if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  })

  if (response.status === 401) {
    clearAuthStorage()
    clearAllClientCache()
    if (!window.location.pathname.startsWith('/login')) {
      window.location.href = '/login'
    }
    const errBody = await response.json().catch(() => ({}))
    throw new Error(errBody.detail || 'Sesi berakhir. Silakan login kembali.')
  }

  if (response.status === 429) {
    throw new Error('Terlalu banyak percobaan login. Silakan tunggu 1 menit sebelum mencoba lagi.')
  }

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}))
    throw new Error(errBody.detail || errBody.error || `Terjadi kesalahan (${response.status})`)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}

export const api = {
  auth: {
    login: (email: string, password: string) =>
      request<TokenResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
    register: (payload: { nim_nip: string; nama: string; email: string; password: string }) =>
      request<User>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    me: () => request<User>('/auth/me'),
  },

  public: {
    stats: () => request<PublicStats>('/public/stats'),
  },

  categories: {
    list: () => request<Category[]>('/categories'),
    create: (payload: { nama_kategori: string; deskripsi?: string }) =>
      request<Category>('/categories', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    delete: (id: number) => request<void>(`/categories/${id}`, { method: 'DELETE' }),
  },

  books: {
    list: (params?: {
      q?: string
      category_id?: number
      available_only?: boolean
      page?: number
      limit?: number
    }) => {
      const sp = new URLSearchParams()
      if (params?.q) sp.set('q', params.q)
      if (params?.category_id !== undefined) sp.set('category_id', String(params.category_id))
      if (params?.available_only) sp.set('available_only', 'true')
      if (params?.page) sp.set('page', String(params.page))
      if (params?.limit) sp.set('limit', String(params.limit))
      const qs = sp.toString()
      return request<PaginatedBooks>(`/books${qs ? `?${qs}` : ''}`)
    },
    create: (payload: Omit<Book, 'id' | 'category_name'>) =>
      request<BookMutationResponse>('/books', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    update: (id: number, payload: Partial<Omit<Book, 'id' | 'category_name'>>) =>
      request<BookMutationResponse>(`/books/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    delete: (id: number) => request<BookDeleteResponse>(`/books/${id}`, { method: 'DELETE' }),
  },

  users: {
    list: (params?: { q?: string; role?: string }) => {
      const sp = new URLSearchParams()
      if (params?.q) sp.set('q', params.q)
      if (params?.role) sp.set('role', params.role)
      const qs = sp.toString()
      return request<User[]>(`/users${qs ? `?${qs}` : ''}`)
    },
    toggleStatus: (id: number) =>
      request<UserMutationResponse>(`/users/${id}/toggle-status`, { method: 'PATCH' }),
  },

  loans: {
    list: (status?: string) =>
      request<Loan[]>(`/loans${status ? `?status=${encodeURIComponent(status)}` : ''}`),
    create: (payload: { user_id: number; book_id: number; duration_days?: number }) =>
      request<LoanStockMutationResponse>('/loans', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    extend: (id: number) => request<LoanMutationResponse>(`/loans/${id}/extend`, { method: 'PUT' }),
    returnBook: (id: number) =>
      request<LoanStockMutationResponse>(`/loans/${id}/return`, { method: 'PUT' }),
    payFine: (id: number) =>
      request<LoanMutationResponse>(`/loans/${id}/pay-fine`, { method: 'PATCH' }),
  },

  reservations: {
    list: () => request<Reservation[]>('/reservations'),
    create: (book_id: number) =>
      request<ReservationMutationResponse>('/reservations', {
        method: 'POST',
        body: JSON.stringify({ book_id }),
      }),
    approve: (id: number) =>
      request<LoanStockMutationResponse>(`/reservations/${id}/approve`, { method: 'PUT' }),
    cancel: (id: number) =>
      request<ReservationMutationResponse>(`/reservations/${id}/cancel`, { method: 'PUT' }),
  },

  reports: {
    summary: () => request<ReportSummary>('/reports/summary'),
    exportCsv: async () => {
      const token = getStoredToken()
      const res = await fetch(`${API_URL}/reports/export-csv`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      if (!res.ok) throw new Error('Gagal mengunduh laporan CSV.')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'sipustaka_circulation_report.csv'
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    },
  },
}
