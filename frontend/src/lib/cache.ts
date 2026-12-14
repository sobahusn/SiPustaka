import type {
  Book,
  BookStockDelta,
  Category,
  Loan,
  PaginatedBooks,
  PublicStats,
  ReportSummary,
  Reservation,
  User,
} from '@/types'

const STORAGE_PREFIX = 'sipustaka_cache:'
export const DEFAULT_TTL_MS = 120_000
export const CATEGORIES_TTL_MS = 300_000

interface CacheEntry<T> {
  data: T
  expiresAt: number
  ttlMs: number
}

type Listener = () => void

const memoryStore = new Map<string, CacheEntry<unknown>>()
const inFlight = new Map<string, Promise<unknown>>()
const listeners = new Map<string, Set<Listener>>()

function notifyKey(key: string): void {
  const subs = listeners.get(key)
  if (!subs) return
  subs.forEach((cb) => cb())
}

export function subscribeCache(key: string, listener: Listener): () => void {
  let subs = listeners.get(key)
  if (!subs) {
    subs = new Set()
    listeners.set(key, subs)
  }
  subs.add(listener)
  return () => {
    subs?.delete(listener)
  }
}

export function getCachedEntry<T>(key: string): CacheEntry<T> | null {
  const mem = memoryStore.get(key) as CacheEntry<T> | undefined
  if (mem) return mem

  try {
    const raw = sessionStorage.getItem(STORAGE_PREFIX + key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as CacheEntry<T>
    memoryStore.set(key, parsed)
    return parsed
  } catch {
    return null
  }
}

export function getCachedData<T>(key: string): T | null {
  const entry = getCachedEntry<T>(key)
  return entry ? entry.data : null
}

export function isCacheFresh(key: string): boolean {
  const entry = getCachedEntry(key)
  return entry !== null && Date.now() < entry.expiresAt
}

export function setCachedEntry<T>(key: string, data: T, ttlMs = DEFAULT_TTL_MS): void {
  const entry: CacheEntry<T> = {
    data,
    expiresAt: Date.now() + ttlMs,
    ttlMs,
  }
  memoryStore.set(key, entry)
  try {
    sessionStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(entry))
  } catch {
    // Ignore sessionStorage quota errors
  }
  notifyKey(key)
}

export function patchCache<T>(key: string, updater: (prev: T) => T): void {
  const entry = getCachedEntry<T>(key)
  if (!entry) return
  const next = updater(entry.data)
  setCachedEntry(key, next, entry.ttlMs)
}

export async function fetchWithCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlMs = DEFAULT_TTL_MS,
  force = false,
): Promise<T> {
  if (!force) {
    const entry = getCachedEntry<T>(key)
    if (entry && Date.now() < entry.expiresAt) {
      return entry.data
    }
  }

  const existing = inFlight.get(key) as Promise<T> | undefined
  if (existing) return existing

  const promise = fetcher()
    .then((data) => {
      setCachedEntry(key, data, ttlMs)
      return data
    })
    .finally(() => {
      inFlight.delete(key)
    })

  inFlight.set(key, promise)
  return promise
}

export function clearAllClientCache(): void {
  memoryStore.clear()
  inFlight.clear()
  try {
    const toRemove: string[] = []
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i)
      if (k && k.startsWith(STORAGE_PREFIX)) toRemove.push(k)
    }
    toRemove.forEach((k) => sessionStorage.removeItem(k))
  } catch {
    // Ignore storage access errors
  }
}

// ---------------------------------------------------------------------------
// Surgical In-Place Cache Patchers (zero post-mutation GET refetches)
// ---------------------------------------------------------------------------

export function upsertBookInCache(book: Book): void {
  let oldTotal = 0
  let oldAvail = 0
  let existed = false

  patchCache<PaginatedBooks>('books:all', (prev) => {
    const idx = prev.items.findIndex((b) => b.id === book.id)
    if (idx !== -1) {
      existed = true
      oldTotal = prev.items[idx].stok_total
      oldAvail = prev.items[idx].stok_tersedia
      const nextItems = [...prev.items]
      nextItems[idx] = book
      return { ...prev, items: nextItems }
    }
    return {
      ...prev,
      total: prev.total + 1,
      items: [book, ...prev.items],
    }
  })

  const totalDelta = existed ? book.stok_total - oldTotal : book.stok_total
  const availDelta = existed ? book.stok_tersedia - oldAvail : book.stok_tersedia
  const titleDelta = (book.stok_tersedia > 0 ? 1 : 0) - (existed && oldAvail > 0 ? 1 : 0)

  patchCache<PublicStats>('public:stats', (s) => ({
    ...s,
    total_exemplars: Math.max(0, s.total_exemplars + totalDelta),
    available_titles: Math.max(0, s.available_titles + titleDelta),
    available_exemplars: Math.max(0, s.available_exemplars + availDelta),
  }))

  patchCache<ReportSummary>('reports:summary', (r) => ({
    ...r,
    total_books: existed ? r.total_books : r.total_books + 1,
    total_copies: Math.max(0, r.total_copies + totalDelta),
    available_copies: Math.max(0, r.available_copies + availDelta),
  }))
}

export function removeBookInCache(bookId: number): void {
  let removedTotal = 0
  let removedAvail = 0
  let found = false

  patchCache<PaginatedBooks>('books:all', (prev) => {
    const target = prev.items.find((b) => b.id === bookId)
    if (!target) return prev
    found = true
    removedTotal = target.stok_total
    removedAvail = target.stok_tersedia
    return {
      ...prev,
      total: Math.max(0, prev.total - 1),
      items: prev.items.filter((b) => b.id !== bookId),
    }
  })

  if (!found) return

  patchCache<PublicStats>('public:stats', (s) => ({
    ...s,
    total_exemplars: Math.max(0, s.total_exemplars - removedTotal),
    available_titles: Math.max(0, s.available_titles - (removedAvail > 0 ? 1 : 0)),
    available_exemplars: Math.max(0, s.available_exemplars - removedAvail),
  }))

  patchCache<ReportSummary>('reports:summary', (r) => ({
    ...r,
    total_books: Math.max(0, r.total_books - 1),
    total_copies: Math.max(0, r.total_copies - removedTotal),
    available_copies: Math.max(0, r.available_copies - removedAvail),
  }))
}

function patchBookStockInCache(stock: BookStockDelta): boolean {
  let becameEmpty = false
  let becameAvailable = false

  patchCache<PaginatedBooks>('books:all', (prev) => {
    const idx = prev.items.findIndex((b) => b.id === stock.id)
    if (idx === -1) return prev
    const oldAvail = prev.items[idx].stok_tersedia
    becameEmpty = oldAvail > 0 && stock.stok_tersedia === 0
    becameAvailable = oldAvail === 0 && stock.stok_tersedia > 0
    const nextItems = [...prev.items]
    nextItems[idx] = {
      ...nextItems[idx],
      stok_tersedia: stock.stok_tersedia,
      stok_total: stock.stok_total,
    }
    return { ...prev, items: nextItems }
  })

  return becameEmpty || becameAvailable
}

export function applyLoanCreatedPatch(payload: {
  loan: Loan
  book_stock: BookStockDelta
  reservation_id?: number | null
}): void {
  const { loan, book_stock, reservation_id } = payload

  patchCache<Loan[]>('loans:all', (prev) => [loan, ...prev.filter((l) => l.id !== loan.id)])

  let wasAvailable = true
  const currentBooks = getCachedData<PaginatedBooks>('books:all')
  const match = currentBooks?.items.find((b) => b.id === book_stock.id)
  if (match) wasAvailable = match.stok_tersedia > 0

  patchBookStockInCache(book_stock)

  patchCache<PublicStats>('public:stats', (s) => ({
    ...s,
    available_titles: Math.max(
      0,
      s.available_titles - (wasAvailable && book_stock.stok_tersedia === 0 ? 1 : 0),
    ),
    available_exemplars: Math.max(0, s.available_exemplars - 1),
  }))

  if (reservation_id) {
    patchCache<Reservation[]>('reservations:all', (prev) =>
      prev.map((r) => (r.id === reservation_id ? { ...r, status: 'diambil' } : r)),
    )
  }

  patchCache<ReportSummary>('reports:summary', (r) => ({
    ...r,
    available_copies: Math.max(0, r.available_copies - 1),
    active_loans: r.active_loans + 1,
    pending_reservations: reservation_id
      ? Math.max(0, r.pending_reservations - 1)
      : r.pending_reservations,
  }))
}

export function applyLoanReturnedPatch(payload: {
  loan: Loan
  book_stock: BookStockDelta
}): void {
  const { loan, book_stock } = payload
  let wasOverdue = false

  patchCache<Loan[]>('loans:all', (prev) =>
    prev.map((l) => {
      if (l.id !== loan.id) return l
      wasOverdue = l.status === 'terlambat'
      return loan
    }),
  )

  let wasEmpty = false
  const currentBooks = getCachedData<PaginatedBooks>('books:all')
  const match = currentBooks?.items.find((b) => b.id === book_stock.id)
  if (match) wasEmpty = match.stok_tersedia === 0

  patchBookStockInCache(book_stock)

  patchCache<PublicStats>('public:stats', (s) => ({
    ...s,
    available_titles:
      s.available_titles + (wasEmpty && book_stock.stok_tersedia > 0 ? 1 : 0),
    available_exemplars: s.available_exemplars + 1,
  }))

  patchCache<ReportSummary>('reports:summary', (r) => ({
    ...r,
    available_copies: r.available_copies + 1,
    active_loans: Math.max(0, r.active_loans - 1),
    overdue_loans: wasOverdue ? Math.max(0, r.overdue_loans - 1) : r.overdue_loans,
    total_fines_unpaid:
      loan.denda > 0 && !loan.is_fine_paid ? r.total_fines_unpaid + loan.denda : r.total_fines_unpaid,
  }))
}

export function upsertLoanInCache(loan: Loan): void {
  let finePaidDelta = 0
  patchCache<Loan[]>('loans:all', (prev) =>
    prev.map((l) => {
      if (l.id !== loan.id) return l
      if (!l.is_fine_paid && loan.is_fine_paid && loan.denda > 0) {
        finePaidDelta = loan.denda
      }
      return loan
    }),
  )

  if (finePaidDelta > 0) {
    patchCache<ReportSummary>('reports:summary', (r) => ({
      ...r,
      total_fines_unpaid: Math.max(0, r.total_fines_unpaid - finePaidDelta),
      total_fines_collected: r.total_fines_collected + finePaidDelta,
    }))
  }
}

export function upsertReservationInCache(reservation: Reservation): void {
  let isNewPending = false
  let wasPending = false

  patchCache<Reservation[]>('reservations:all', (prev) => {
    const idx = prev.findIndex((r) => r.id === reservation.id)
    if (idx !== -1) {
      wasPending = prev[idx].status === 'menunggu'
      const next = [...prev]
      next[idx] = reservation
      return next
    }
    isNewPending = reservation.status === 'menunggu'
    return [reservation, ...prev]
  })

  if (isNewPending) {
    patchCache<ReportSummary>('reports:summary', (r) => ({
      ...r,
      pending_reservations: r.pending_reservations + 1,
    }))
  } else if (wasPending && reservation.status !== 'menunggu') {
    patchCache<ReportSummary>('reports:summary', (r) => ({
      ...r,
      pending_reservations: Math.max(0, r.pending_reservations - 1),
    }))
  }
}

export function upsertUserInCache(user: User): void {
  let activeDelta = 0
  patchCache<User[]>('users:members', (prev) =>
    prev.map((u) => {
      if (u.id !== user.id) return u
      if (u.is_active !== user.is_active) {
        activeDelta = user.is_active ? 1 : -1
      }
      return user
    }),
  )

  if (activeDelta !== 0) {
    patchCache<PublicStats>('public:stats', (s) => ({
      ...s,
      active_members: Math.max(0, s.active_members + activeDelta),
    }))
    patchCache<ReportSummary>('reports:summary', (r) => ({
      ...r,
      active_members: Math.max(0, r.active_members + activeDelta),
    }))
  }
}

export function upsertCategoryInCache(category: Category): void {
  patchCache<Category[]>('categories:all', (prev) => {
    const idx = prev.findIndex((c) => c.id === category.id)
    if (idx !== -1) {
      const next = [...prev]
      next[idx] = category
      return next
    }
    return [...prev, category].sort((a, b) => a.nama_kategori.localeCompare(b.nama_kategori))
  })
}
