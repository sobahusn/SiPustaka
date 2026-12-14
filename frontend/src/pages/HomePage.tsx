import { useEffect, useMemo, useRef, useState } from 'react'
import { MapPin, Menu, Search, X } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { Link, useNavigate } from 'react-router-dom'
import { BrandLogo } from '@/components/BrandLogo'
import { PanduanPinjamModal } from '@/components/PanduanPinjamModal'
import { Button as MotionButton } from '@/components/motion/button/base'
import {
  CenterMorphModal,
  CenterMorphModalContent,
} from '@/components/motion/center-morph-modal'
import { Pagination } from '@/components/motion/pagination'
import { useAuth } from '@/context/AuthContext'
import { useCachedQuery } from '@/hooks/useCachedQuery'
import { api } from '@/lib/api'
import { getBookCoverTint, getShortBookTitle } from '@/lib/bookUtils'
import { CATEGORIES_TTL_MS, DEFAULT_TTL_MS } from '@/lib/cache'
import { EASE_OUT } from '@/lib/ease'
import { cn } from '@/lib/utils'
import type { Book, Category, PaginatedBooks, PublicStats } from '@/types'

const PAGE_SIZE = 8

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
  const reduce = useReducedMotion() ?? false

  const { data: booksPage, loading } = useCachedQuery<PaginatedBooks>(
    'books:all',
    () => api.books.list({ limit: 100 }),
    DEFAULT_TTL_MS,
  )
  const { data: categoriesData } = useCachedQuery<Category[]>(
    'categories:all',
    () => api.categories.list(),
    CATEGORIES_TTL_MS,
  )
  const { data: stats } = useCachedQuery<PublicStats>(
    'public:stats',
    () => api.public.stats(),
    DEFAULT_TTL_MS,
  )

  const books = booksPage?.items ?? []
  const categories = categoriesData ?? []

  const [searchQuery, setSearchQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState<number | 'all'>('all')
  const [page, setPage] = useState(1)
  const [selectedBook, setSelectedBook] = useState<Book | null>(null)
  const [guideOpen, setGuideOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const headerRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!mobileMenuOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false)
    }
    const onPointerDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    document.addEventListener('mousedown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('mousedown', onPointerDown)
    }
  }, [mobileMenuOpen])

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

  const totalPages = Math.max(1, Math.ceil(filteredBooks.length / PAGE_SIZE))
  const paginatedBooks = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return filteredBooks.slice(start, start + PAGE_SIZE)
  }, [filteredBooks, page])

  const handleCategoryChange = (next: number | 'all') => {
    setActiveCategory(next)
    setPage(1)
  }

  const handleSearchChange = (value: string) => {
    setSearchQuery(value)
    setPage(1)
  }

  const handleBorrowAction = () => {
    if (!user) {
      navigate('/login?redirect=/katalog')
      return
    }
    navigate('/katalog')
  }

  const categoryTabs: { id: number | 'all'; label: string }[] = [
    { id: 'all', label: 'Semua' },
    ...categories.map((c) => ({ id: c.id, label: c.nama_kategori })),
  ]

  return (
    <div className="min-h-screen bg-[#F4F6FA] text-[#111827]">
      <header ref={headerRef} className="bg-[#1E439C] text-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" aria-label="SiPustaka Beranda">
            <BrandLogo surface="cobalt" />
          </Link>

          {/* Desktop navigation */}
          <nav className="hidden items-center gap-5 whitespace-nowrap text-sm md:flex">
            <a
              href="#katalog"
              className="text-[#DCE5F9] underline-offset-4 hover:text-white hover:underline"
            >
              Katalog
            </a>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="text-[#DCE5F9] underline-offset-4 hover:text-white hover:underline"
            >
              Panduan pinjam
            </button>
            {user ? (
              <Link
                to={user.role === 'admin' ? '/admin' : '/katalog'}
                className="rounded-full bg-white px-5 py-2 font-semibold text-[#1E439C] transition-colors hover:bg-[#E8EEFB]"
              >
                Dashboard
              </Link>
            ) : (
              <Link
                to="/login"
                className="rounded-full bg-white px-5 py-2 font-semibold text-[#1E439C] transition-colors hover:bg-[#E8EEFB]"
              >
                Login
              </Link>
            )}
          </nav>

          {/* Mobile compact CTA + hamburger toggle */}
          <div className="flex items-center gap-2.5 md:hidden">
            {user ? (
              <Link
                to={user.role === 'admin' ? '/admin' : '/katalog'}
                className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-[#1E439C] transition-colors hover:bg-[#E8EEFB]"
              >
                Dashboard
              </Link>
            ) : (
              <Link
                to="/login"
                className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-[#1E439C] transition-colors hover:bg-[#E8EEFB]"
              >
                Login
              </Link>
            )}

            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-[#2B52B3] text-white transition-colors hover:bg-[#3560C9]"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5 text-white" />
              ) : (
                <Menu className="h-5 w-5 text-white" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile hamburger dropdown panel */}
        {mobileMenuOpen && (
          <div className="space-y-2 border-t border-white/15 bg-[#1E439C] px-4 py-3 md:hidden">
            <a
              href="#katalog"
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm font-medium text-[#DCE5F9] hover:bg-[#2B52B3] hover:text-white"
            >
              Katalog
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false)
                setGuideOpen(true)
              }}
              className="block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-[#DCE5F9] hover:bg-[#2B52B3] hover:text-white"
            >
              Panduan pinjam
            </button>
            <Link
              to={user ? (user.role === 'admin' ? '/admin' : '/katalog') : '/login'}
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm font-semibold text-white hover:bg-[#2B52B3]"
            >
              {user ? 'Buka Dashboard' : 'Masuk / Daftar anggota'}
            </Link>
          </div>
        )}

        <div className="mx-auto max-w-3xl px-4 pb-6 pt-8 text-center sm:px-6">
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Mau baca buku apa hari ini?
          </h1>

          <div className="relative mx-auto mt-6 max-w-2xl">
            <Search className="pointer-events-none absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Cari judul, penulis, ISBN, atau kategori"
              className="h-12 w-full rounded-full bg-white pl-12 pr-5 text-sm text-[#111827] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#8EA8E5]"
            />
          </div>

          {/* Spring-gliding shared pill category filter */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {categoryTabs.map((tab) => {
              const active = activeCategory === tab.id
              return (
                <button
                  key={String(tab.id)}
                  type="button"
                  onClick={() => handleCategoryChange(tab.id)}
                  className={cn(
                    'relative rounded-full border px-4 py-1.5 text-xs font-medium transition-colors',
                    active
                      ? 'border-white text-[#1E439C]'
                      : 'border-[#8EA8E5]/60 text-[#DCE5F9] hover:border-white hover:text-white',
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="opac-category-pill"
                      transition={reduce ? { duration: 0 } : { duration: 0.2, ease: EASE_OUT }}
                      className="absolute inset-0 rounded-full bg-white"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              )
            })}
          </div>
        </div>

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
        ) : paginatedBooks.length === 0 ? (
          <div className="rounded-xl border border-[#E2E8F0] bg-white px-6 py-12 text-center">
            <p className="text-sm font-medium text-[#111827]">Buku tidak ditemukan</p>
            <p className="mt-1 text-xs text-[#64748B]">
              Coba kata kunci lain atau pilih kategori Semua.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {paginatedBooks.map((book, idx) => {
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

                    <MotionButton
                      type="button"
                      size="sm"
                      onClick={handleBorrowAction}
                      className="w-full bg-[#1E439C] text-xs font-semibold text-white hover:bg-[#17357D]"
                    >
                      Pinjam
                    </MotionButton>
                  </div>
                </article>
              )
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-8 flex justify-center">
            <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
          </div>
        )}
      </section>

      <footer id="panduan" className="mt-8 border-t border-white/15 bg-[#1E439C] pt-10 text-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 pb-8 sm:px-6 md:grid-cols-3">
          <div>
            <BrandLogo surface="cobalt" />
            <p className="mt-3 max-w-xs text-xs leading-relaxed text-[#DCE5F9]">
              Sistem layanan sirkulasi, peminjaman, dan katalog daring koleksi perpustakaan.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-bold">Jam Operasional & Lokasi</h3>
            <ul className="mt-2.5 space-y-1.5 text-xs text-[#DCE5F9]">
              <li>Senin – Jumat: 08.00 – 16.00 WIB</li>
              <li>Sabtu: 08.00 – 13.00 WIB</li>
              <li>Minggu & Hari Libur Nasional: Tutup</li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold">Ringkasan Aturan & Pintasan</h3>
            <ul className="mt-2.5 space-y-1.5 text-xs text-[#DCE5F9]">
              <li>Maksimal 3 buku aktif (durasi 7 hari, perpanjangan 1x)</li>
              <li>Denda keterlambatan Rp 2.000 per hari</li>
            </ul>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                className="text-white underline underline-offset-4 hover:text-[#DCE5F9]"
              >
                Buka panduan pinjam lengkap
              </button>
              <Link
                to={user ? (user.role === 'admin' ? '/admin' : '/katalog') : '/login'}
                className="text-[#DCE5F9] underline-offset-4 hover:text-white hover:underline"
              >
                {user ? 'Buka dashboard' : 'Masuk ke portal'}
              </Link>
            </div>
          </div>
        </div>

        <div className="border-t border-white/15 py-4 text-center text-xs text-[#B8CAFA]">
          © 2026 SiPustaka. Sistem Informasi Manajemen Perpustakaan.
        </div>
      </footer>

      <PanduanPinjamModal open={guideOpen} onClose={() => setGuideOpen(false)} />

      {/* Center-unfolding book detail modal (beUI) */}
      <CenterMorphModal
        open={selectedBook !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedBook(null)
        }}
        labels={{ close: 'Tutup' }}
      >
        <CenterMorphModalContent
          ariaLabel={selectedBook ? `Detail buku ${selectedBook.judul}` : 'Detail buku'}
          className="max-w-lg rounded-xl border-[#E2E8F0] bg-white p-6 text-[#111827]"
        >
          {selectedBook && (
            <div className="space-y-4">
              <div className="pr-8">
                <span className="inline-block rounded-full bg-[#E8EEFB] px-3 py-0.5 text-xs font-medium text-[#1E439C]">
                  {selectedBook.category_name || 'Koleksi'}
                </span>
                <h3 className="mt-2 text-lg font-bold leading-snug">{selectedBook.judul}</h3>
                <p className="text-sm text-[#64748B]">{selectedBook.penulis}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-lg border border-[#E2E8F0] bg-[#F4F6FA] p-3 text-xs">
                <div>
                  <span className="text-[#64748B]">ISBN</span>
                  <p className="mt-0.5 font-mono font-semibold text-[#111827]">
                    {selectedBook.isbn}
                  </p>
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
                <MotionButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedBook(null)}
                >
                  Tutup
                </MotionButton>
                <MotionButton
                  type="button"
                  size="sm"
                  onClick={handleBorrowAction}
                  className="bg-[#1E439C] text-white hover:bg-[#17357D]"
                >
                  {user ? 'Buka Rak Buku' : 'Login untuk Pinjam'}
                </MotionButton>
              </div>
            </div>
          )}
        </CenterMorphModalContent>
      </CenterMorphModal>
    </div>
  )
}
