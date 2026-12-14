import { useEffect, useMemo, useState } from 'react'
import { MapPin, Search, X } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { MorphingModal } from '@/components/motion/morphing-modal'
import { useAuth } from '@/context/AuthContext'
import { api } from '@/lib/api'
import { getBookCoverTint, getShortBookTitle } from '@/lib/bookUtils'
import { cn } from '@/lib/utils'
import type { Book, Category, PublicStats } from '@/types'

const SHELF_SILHOUETTE_BARS = [
  { h: 52, c: 'bg-[#5B7ED0]' },
  { h: 68, c: 'bg-[#8EA8E5]' },
  { h: 46, c: 'bg-[#4B6FC5]' },
  { h: 64, c: 'bg-[#9AB0E6]' },
  { h: 72, c: 'bg-[#DCE5F9]' },
  { h: 54, c: 'bg-[#6F8FD9]' },
  { h: 66, c: 'bg-[#5B7ED0]' },
  { h: 58, c: 'bg-[#8EA8E5]' },
  { h: 70, c: 'bg-[#B5C7F2]' },
  { h: 48, c: 'bg-[#4B6FC5]' },
  { h: 64, c: 'bg-[#9AB0E6]' },
  { h: 74, c: 'bg-[#DCE5F9]' },
  { h: 52, c: 'bg-[#5B7ED0]' },
  { h: 62, c: 'bg-[#8EA8E5]' },
  { h: 68, c: 'bg-[#6F8FD9]' },
  { h: 50, c: 'bg-[#4B6FC5]' },
  { h: 64, c: 'bg-[#9AB0E6]' },
  { h: 70, c: 'bg-[#B5C7F2]' },
  { h: 56, c: 'bg-[#5B7ED0]' },
  { h: 66, c: 'bg-[#8EA8E5]' },
  { h: 74, c: 'bg-[#DCE5F9]' },
  { h: 54, c: 'bg-[#4B6FC5]' },
  { h: 62, c: 'bg-[#6F8FD9]' },
  { h: 48, c: 'bg-[#9AB0E6]' },
]

export function HomePage() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const [books, setBooks] = useState<Book[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [stats, setStats] = useState<PublicStats | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState<number | 'all'>('all')
  const [selectedBook, setSelectedBook] = useState<Book | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([api.books.list({ limit: 100 }), api.categories.list(), api.public.stats()])
      .then(([booksRes, catsRes, statsRes]) => {
        setBooks(booksRes.items)
        setCategories(catsRes)
        setStats(statsRes)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return books
      .filter((b) => {
        if (activeCategory !== 'all' && b.category_id !== activeCategory) return false
        if (!q) return true
        return (
          b.judul.toLowerCase().includes(q) ||
          b.penulis.toLowerCase().includes(q) ||
          b.isbn.toLowerCase().includes(q) ||
          (b.category_name?.toLowerCase().includes(q) ?? false)
        )
      })
      .sort((a, b) => b.tahun_terbit - a.tahun_terbit)
  }, [books, activeCategory, searchQuery])

  const handleBorrowAction = () => {
    if (!user) {
      navigate('/login?redirect=/katalog')
      return
    }
    navigate('/katalog')
  }

  return (
    <div className="min-h-screen bg-[#F4F6FA] text-[#111827]">
      {/* Cobalt Top Bar & Hero Header */}
      <header className="bg-[#1E439C] text-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="text-lg font-bold tracking-tight text-white">
            SiPustaka
          </Link>

          <nav className="flex items-center gap-5 text-sm">
            <a href="#katalog" className="text-[#DCE5F9] underline-offset-4 hover:text-white hover:underline">
              Katalog
            </a>
            <a href="#panduan" className="text-[#DCE5F9] underline-offset-4 hover:text-white hover:underline">
              Panduan pinjam
            </a>
            {user ? (
              <Link
                to={user.role === 'admin' ? '/admin' : '/katalog'}
                className="rounded-full bg-[#DCE5F9] px-5 py-1.5 font-semibold text-[#1E439C] transition-colors hover:bg-white"
              >
                Dashboard
              </Link>
            ) : (
              <Link
                to="/login"
                className="rounded-full bg-[#DCE5F9] px-5 py-1.5 font-semibold text-[#1E439C] transition-colors hover:bg-white"
              >
                Login
              </Link>
            )}
          </nav>
        </div>

        <div className="mx-auto max-w-3xl px-4 pb-6 pt-8 text-center sm:px-6">
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Mau baca buku apa hari ini?
          </h1>

          <div className="relative mx-auto mt-6 max-w-2xl">
            <Search className="pointer-events-none absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul, penulis, ISBN, atau kategori"
              className="h-12 w-full rounded-full bg-white pl-12 pr-5 text-sm text-[#111827] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#8EA8E5]"
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className={cn(
                'rounded-full border px-4 py-1.5 text-xs font-medium transition-colors',
                activeCategory === 'all'
                  ? 'border-white bg-white text-[#1E439C]'
                  : 'border-[#8EA8E5]/60 text-[#DCE5F9] hover:border-white hover:text-white',
              )}
            >
              Semua
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={cn(
                  'rounded-full border px-4 py-1.5 text-xs font-medium transition-colors',
                  activeCategory === cat.id
                    ? 'border-white bg-white text-[#1E439C]'
                    : 'border-[#8EA8E5]/60 text-[#DCE5F9] hover:border-white hover:text-white',
                )}
              >
                {cat.nama_kategori}
              </button>
            ))}
          </div>
        </div>

        {/* Flat geometric vertical-bar bookshelf silhouette */}
        <div className="mx-auto max-w-4xl px-4">
          <div className="flex h-20 items-end justify-center gap-1.5 border-b-[6px] border-[#8EA8E5]/60 px-2">
            {SHELF_SILHOUETTE_BARS.map((bar, idx) => (
              <div
                key={idx}
                style={{ height: `${bar.h}px` }}
                className={cn('w-4 rounded-t-sm sm:w-5', bar.c)}
              />
            ))}
          </div>
        </div>
      </header>

      {/* Live Library Stats Strip */}
      <section className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
        <div className="grid grid-cols-2 gap-4 border-b border-dashed border-[#CBD5E1] pb-6 sm:grid-cols-4">
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold text-[#1E439C]">
              {stats ? stats.total_exemplars : '-'}
            </span>
            <span className="text-xs text-[#64748B]">eksemplar koleksi</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold text-[#1E439C]">
              {stats ? stats.available_titles : '-'}
            </span>
            <span className="text-xs text-[#64748B]">judul tersedia</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold text-[#1E439C]">
              {stats ? stats.available_exemplars : '-'}
            </span>
            <span className="text-xs text-[#64748B]">eksemplar siap dipinjam</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold text-[#1E439C]">
              {stats ? stats.active_members : '-'}
            </span>
            <span className="text-xs text-[#64748B]">anggota aktif</span>
          </div>
        </div>
      </section>

      {/* Catalog Grid */}
      <section id="katalog" className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <h2 className="mb-6 text-xl font-bold tracking-tight text-[#111827]">
          Koleksi, terbitan terbaru dulu
        </h2>

        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-80 rounded-xl border border-[#E2E8F0] bg-white p-4" />
            ))}
          </div>
        ) : filteredBooks.length === 0 ? (
          <div className="rounded-xl border border-[#E2E8F0] bg-white px-6 py-12 text-center">
            <p className="text-sm font-medium text-[#111827]">Buku tidak ditemukan</p>
            <p className="mt-1 text-xs text-[#64748B]">
              Coba kata kunci lain atau pilih kategori Semua.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {filteredBooks.map((book, idx) => {
              const available = book.stok_tersedia > 0
              return (
                <article
                  key={book.id}
                  className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-4"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => setSelectedBook(book)}
                      className={cn(
                        'flex h-44 w-full flex-col justify-between rounded-lg border-l-[6px] border-[#0F172A] p-4 text-left transition-opacity hover:opacity-90',
                        getBookCoverTint(idx),
                      )}
                    >
                      <span className="text-base font-bold leading-snug text-[#111827]">
                        {getShortBookTitle(book.judul)}
                      </span>
                      <span className="text-xs font-semibold text-[#111827]">
                        {book.tahun_terbit}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedBook(book)}
                      className="mt-3 block text-left text-sm font-bold leading-snug text-[#111827] hover:text-[#1E439C]"
                    >
                      {book.judul}
                    </button>
                    <p className="mt-1 text-xs text-[#64748B]">{book.penulis}</p>
                  </div>

                  <div className="mt-4 space-y-3">
                    <span
                      className={cn(
                        'inline-block rounded-full px-3 py-1 text-[11px] font-medium',
                        available
                          ? 'bg-[#E8EEFB] text-[#1E439C]'
                          : 'bg-[#FEE2E2] text-[#991B1B]',
                      )}
                    >
                      {available
                        ? `Tersedia ${book.stok_tersedia} dari ${book.stok_total}`
                        : 'Dipinjam / Habis'}
                    </span>

                    <button
                      type="button"
                      onClick={handleBorrowAction}
                      className="w-full rounded-full bg-[#1E439C] py-2 text-xs font-semibold text-white transition-colors hover:bg-[#17357D]"
                    >
                      Pinjam
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* Cobalt Footer */}
      <footer id="panduan" className="mt-8 bg-[#1E439C] py-10 text-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:grid-cols-2 sm:px-6">
          <div>
            <h3 className="text-sm font-bold">Jam operasional</h3>
            <ul className="mt-2 space-y-1 text-xs text-[#DCE5F9]">
              <li>Senin–Jumat: 08.00 – 16.00 WIB</li>
              <li>Sabtu: 08.00 – 13.00 WIB</li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-bold">Aturan pinjam</h3>
            <ul className="mt-2 space-y-1 text-xs text-[#DCE5F9]">
              <li>Login dengan akun anggota yang aktif</li>
              <li>Maksimal 3 buku per anggota</li>
              <li>Denda terlambat Rp 2.000 per hari</li>
            </ul>
          </div>
        </div>
      </footer>

      {/* Book Detail Morphing Modal (beUI) */}
      <MorphingModal
        viewId={selectedBook ? 'opac-book-detail' : null}
        onClose={() => setSelectedBook(null)}
        placement="center"
        className="w-full max-w-lg rounded-xl border border-[#E2E8F0] bg-white p-6 text-[#111827]"
      >
        {selectedBook && (
          <div data-view="opac-book-detail" className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="inline-block rounded-full bg-[#E8EEFB] px-3 py-0.5 text-xs font-medium text-[#1E439C]">
                  {selectedBook.category_name || 'Koleksi'}
                </span>
                <h3 className="mt-2 text-lg font-bold leading-snug">{selectedBook.judul}</h3>
                <p className="text-sm text-[#64748B]">{selectedBook.penulis}</p>
              </div>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setSelectedBook(null)}
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F4F6FA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-lg border border-[#E2E8F0] bg-[#F4F6FA] p-3 text-xs">
              <div>
                <span className="text-[#64748B]">ISBN</span>
                <p className="mt-0.5 font-mono font-semibold text-[#111827]">{selectedBook.isbn}</p>
              </div>
              <div>
                <span className="text-[#64748B]">Lokasi Rak</span>
                <p className="mt-0.5 flex items-center gap-1 font-semibold text-[#111827]">
                  <MapPin className="h-3.5 w-3.5 text-[#1E439C]" />
                  {selectedBook.lokasi_rak}
                </p>
              </div>
              <div>
                <span className="text-[#64748B]">Penerbit & Tahun</span>
                <p className="mt-0.5 font-semibold text-[#111827]">
                  {selectedBook.penerbit} ({selectedBook.tahun_terbit})
                </p>
              </div>
              <div>
                <span className="text-[#64748B]">Ketersediaan</span>
                <p className="mt-0.5 font-semibold text-[#111827]">
                  {selectedBook.stok_tersedia} dari {selectedBook.stok_total} eksemplar
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSelectedBook(null)}
                className="rounded-full border border-[#E2E8F0] px-4 py-2 text-xs font-medium text-[#111827] hover:bg-[#F4F6FA]"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={handleBorrowAction}
                className="rounded-full bg-[#1E439C] px-5 py-2 text-xs font-semibold text-white hover:bg-[#17357D]"
              >
                {user ? 'Buka Rak Buku' : 'Login untuk Pinjam'}
              </button>
            </div>
          </div>
        )}
      </MorphingModal>
    </div>
  )
}
