import { useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '@/components/AppShell'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { api } from '@/lib/api'
import { getShortBookTitle } from '@/lib/bookUtils'
import { cn } from '@/lib/utils'
import type { Book, Category } from '@/types'

export function KatalogPage() {
  const { user } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()

  const [books, setBooks] = useState<Book[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedBook, setSelectedBook] = useState<Book | null>(null)
  const [loading, setLoading] = useState(true)
  const [bookingLoading, setBookingLoading] = useState(false)

  useEffect(() => {
    Promise.all([api.books.list({ limit: 100 }), api.categories.list()])
      .then(([booksRes, catsRes]) => {
        setBooks(booksRes.items)
        setCategories(catsRes)
        if (booksRes.items.length > 0) {
          const defaultSelection =
            booksRes.items.find((b) => b.stok_tersedia < b.stok_total) || booksRes.items[0]
          setSelectedBook(defaultSelection)
        }
      })
      .catch((err) => {
        notify('Gagal memuat rak buku', err instanceof Error ? err.message : undefined, 'error')
      })
      .finally(() => setLoading(false))
  }, [])

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return books
    return books.filter(
      (b) =>
        b.judul.toLowerCase().includes(q) ||
        b.penulis.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q) ||
        b.lokasi_rak.toLowerCase().includes(q),
    )
  }, [books, searchQuery])

  const totalExemplars = books.reduce((sum, b) => sum + b.stok_total, 0)
  const availableExemplars = books.reduce((sum, b) => sum + b.stok_tersedia, 0)
  const borrowedExemplars = totalExemplars - availableExemplars

  const handleBooking = async (book: Book) => {
    if (user?.role === 'admin') {
      navigate('/admin')
      return
    }
    setBookingLoading(true)
    try {
      await api.reservations.create(book.id)
      notify(
        'Booking berhasil',
        `Buku "${getShortBookTitle(book.judul)}" siap diproses di meja pustakawan.`,
        'success',
      )
    } catch (err) {
      notify(
        'Booking gagal',
        err instanceof Error ? err.message : 'Tidak dapat membooking buku.',
        'error',
      )
    } finally {
      setBookingLoading(false)
    }
  }

  return (
    <AppShell>
      {/* Header + Search */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-[#111827]">Rak buku</h1>

        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari judul, penulis, atau ISBN"
            className="h-10 w-full rounded-full border border-[#E2E8F0] bg-white pl-10 pr-4 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#1E439C] focus:outline-none"
          />
        </div>
      </div>

      {/* 4 Solid Cobalt KPI Cards */}
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl bg-[#1E439C] px-5 py-4 text-white">
          <div className="text-2xl font-bold">{books.length}</div>
          <div className="mt-0.5 text-xs text-[#DCE5F9]">judul</div>
        </div>
        <div className="rounded-xl bg-[#1E439C] px-5 py-4 text-white">
          <div className="text-2xl font-bold">{totalExemplars}</div>
          <div className="mt-0.5 text-xs text-[#DCE5F9]">eksemplar</div>
        </div>
        <div className="rounded-xl bg-[#1E439C] px-5 py-4 text-white">
          <div className="text-2xl font-bold">{availableExemplars}</div>
          <div className="mt-0.5 text-xs text-[#DCE5F9]">siap dipinjam</div>
        </div>
        <div className="rounded-xl bg-[#1E439C] px-5 py-4 text-white">
          <div className="text-2xl font-bold">{borrowedExemplars}</div>
          <div className="mt-0.5 text-xs text-[#DCE5F9]">sedang dipinjam</div>
        </div>
      </div>

      {/* Visual Interactive Bookshelf Grid + Right Detail Inspector */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="grid gap-5 sm:grid-cols-2 lg:col-span-2">
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-56 rounded-xl border border-[#E2E8F0] bg-white p-5" />
            ))
          ) : (
            categories.map((cat) => {
              const shelfBooks = filteredBooks.filter((b) => b.category_id === cat.id)
              return (
                <section
                  key={cat.id}
                  className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-5"
                >
                  <h2 className="mb-4 text-sm font-bold text-[#111827]">{cat.nama_kategori}</h2>

                  {shelfBooks.length === 0 ? (
                    <div className="flex h-32 items-center justify-center border-b-[6px] border-[#1E439C] text-xs text-[#64748B]">
                      Tidak ada judul cocok
                    </div>
                  ) : (
                    <div className="flex items-end gap-1 overflow-x-auto border-b-[6px] border-[#1E439C] pb-0 pt-2">
                      {shelfBooks.map((book, bIdx) => {
                        const shortTitle = getShortBookTitle(book.judul)
                        const isSelected = selectedBook?.id === book.id
                        const borrowedCount = Math.max(0, book.stok_total - book.stok_tersedia)
                        const availableCount = book.stok_tersedia
                        const spineTint = bIdx % 2 === 0 ? 'bg-[#2855C0]' : 'bg-[#183882]'

                        return (
                          <div
                            key={book.id}
                            className={cn(
                              'flex shrink-0 items-end gap-1 rounded-t-md px-0.5 pt-1',
                              isSelected && 'bg-[#DCE5F9]/70 ring-1 ring-[#8EA8E5]',
                            )}
                          >
                            {Array.from({ length: availableCount }).map((_, idx) => (
                              <button
                                key={`avail-${idx}`}
                                type="button"
                                title={`${book.judul} (Tersedia)`}
                                onClick={() => setSelectedBook(book)}
                                className={cn(
                                  'flex h-32 w-7 items-center justify-center rounded-t-sm px-1 text-[10px] font-medium text-white transition-opacity hover:opacity-90',
                                  spineTint,
                                )}
                              >
                                <span className="truncate [writing-mode:vertical-rl]">
                                  {shortTitle}
                                </span>
                              </button>
                            ))}

                            {Array.from({ length: borrowedCount }).map((_, idx) => (
                              <button
                                key={`borrowed-${idx}`}
                                type="button"
                                title={`${book.judul} (Sedang dipinjam)`}
                                onClick={() => setSelectedBook(book)}
                                className="flex h-32 w-7 items-center justify-center rounded-t-sm border border-dashed border-[#94A3B8] bg-white px-1 text-[10px] font-medium text-[#64748B] hover:border-[#1E439C]"
                              >
                                <span className="[writing-mode:vertical-rl]">Dipinjam</span>
                              </button>
                            ))}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </section>
              )
            })
          )}
        </div>

        {/* Right Detail Inspector */}
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
            {selectedBook ? (
              <>
                <div className="flex h-36 w-full items-end rounded-lg bg-[#1E439C] p-4 text-white">
                  <span className="text-lg font-bold leading-snug">
                    {getShortBookTitle(selectedBook.judul)}
                  </span>
                </div>

                <h3 className="mt-4 text-base font-bold leading-snug text-[#111827]">
                  {selectedBook.judul}
                </h3>
                <p className="mt-1 text-xs text-[#64748B]">{selectedBook.penulis}</p>

                <div className="mt-4 space-y-1 text-xs text-[#111827]">
                  <p>
                    Lokasi <span className="font-bold">{selectedBook.lokasi_rak}</span>
                  </p>
                  <p>
                    Tersedia{' '}
                    <span className="font-bold">
                      {selectedBook.stok_tersedia}/{selectedBook.stok_total}
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  disabled={
                    bookingLoading || (user?.role === 'member' && selectedBook.stok_tersedia <= 0)
                  }
                  onClick={() => handleBooking(selectedBook)}
                  className="mt-5 w-full rounded-full bg-[#2554C7] py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E439C] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {user?.role === 'admin'
                    ? 'Pinjamkan di meja pustakawan'
                    : bookingLoading
                      ? 'Memproses...'
                      : selectedBook.stok_tersedia > 0
                        ? 'Booking buku ini'
                        : 'Stok habis'}
                </button>
              </>
            ) : (
              <p className="py-12 text-center text-xs text-[#64748B]">
                Pilih punggung buku pada rak untuk melihat detail.
              </p>
            )}
          </div>
        </aside>
      </div>

      {/* Bottom Table: Semua judul */}
      <section className="mt-6 rounded-xl border border-[#E2E8F0] bg-white p-5">
        <h2 className="mb-4 text-sm font-bold text-[#111827]">Semua judul</h2>

        <div className="divide-y divide-[#E2E8F0]">
          {filteredBooks.map((book) => {
            const pct =
              book.stok_total > 0 ? Math.round((book.stok_tersedia / book.stok_total) * 100) : 0
            return (
              <button
                key={book.id}
                type="button"
                onClick={() => setSelectedBook(book)}
                className="grid w-full grid-cols-12 items-center gap-3 py-3 text-left text-xs transition-colors hover:bg-[#F4F6FA]"
              >
                <span className="col-span-5 truncate font-semibold text-[#111827] sm:col-span-4">
                  {book.judul}
                </span>
                <span className="col-span-4 hidden truncate text-[#64748B] sm:col-span-4 sm:block">
                  {book.penulis}
                </span>
                <span className="col-span-3 font-mono text-[#64748B] sm:col-span-2">
                  {book.lokasi_rak}
                </span>
                <div className="col-span-4 flex items-center justify-end gap-3 sm:col-span-2">
                  <div className="h-2.5 w-20 overflow-hidden rounded-sm bg-[#DCE5F9]">
                    <div className="h-full bg-[#2554C7]" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="w-8 text-right font-medium text-[#64748B]">
                    {book.stok_tersedia}/{book.stok_total}
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      </section>
    </AppShell>
  )
}
