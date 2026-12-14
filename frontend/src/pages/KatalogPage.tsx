import { useEffect, useState } from 'react'
import { BookmarkPlus, BookOpen, MapPin, Search, X } from 'lucide-react'
import { MorphingModal } from '@/components/motion/morphing-modal'
import { Tabs, TabsList, TabsTrigger } from '@/components/motion/tabs'
import { Navbar } from '@/components/Navbar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { api } from '@/lib/api'
import type { Book, Category } from '@/types'

export function KatalogPage() {
  const { user } = useAuth()
  const { notify } = useToast()

  const [books, setBooks] = useState<Book[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState('all')
  const [availableOnly, setAvailableOnly] = useState(false)
  const [loading, setLoading] = useState(true)
  const [selectedBook, setSelectedBook] = useState<Book | null>(null)
  const [bookingLoading, setBookingLoading] = useState(false)

  useEffect(() => {
    api.categories
      .list()
      .then(setCategories)
      .catch(() => {})
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true)
      api.books
        .list({
          q: searchQuery.trim() || undefined,
          category_id: activeCategory === 'all' ? undefined : Number(activeCategory),
          available_only: availableOnly,
          limit: 50,
        })
        .then((res) => setBooks(res.items))
        .catch((err) => {
          notify('Gagal memuat katalog', err instanceof Error ? err.message : undefined, 'error')
        })
        .finally(() => setLoading(false))
    }, 200)

    return () => clearTimeout(timer)
  }, [searchQuery, activeCategory, availableOnly])

  const handleBookReservation = async (book: Book) => {
    setBookingLoading(true)
    try {
      await api.reservations.create(book.id)
      notify(
        'Booking Berhasil',
        `Buku "${book.judul}" telah dibooking. Silakan ambil di meja sirkulasi.`,
        'success',
      )
      setSelectedBook(null)
    } catch (err) {
      notify(
        'Booking Gagal',
        err instanceof Error ? err.message : 'Tidak dapat membooking buku.',
        'error',
      )
    } finally {
      setBookingLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-muted/20">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Katalog Koleksi Buku</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Cari buku berdasarkan judul, penulis, atau ISBN dan lakukan booking online.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Cari judul, penulis, ISBN..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Button
              type="button"
              variant={availableOnly ? 'default' : 'outline'}
              size="sm"
              onClick={() => setAvailableOnly((prev) => !prev)}
            >
              {availableOnly ? 'Tersedia Saja ✓' : 'Semua Stok'}
            </Button>
          </div>
        </div>

        {/* Sliding category tabs (beUI) */}
        <div className="mb-6 overflow-x-auto pb-1">
          <Tabs value={activeCategory} onValueChange={setActiveCategory} variant="pill">
            <TabsList>
              <TabsTrigger value="all">Semua Kategori</TabsTrigger>
              {categories.map((cat) => (
                <TabsTrigger key={cat.id} value={String(cat.id)}>
                  {cat.nama_kategori}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <Card key={idx} className="h-56 animate-pulse bg-muted/40" />
            ))}
          </div>
        ) : books.length === 0 ? (
          <Card className="py-12 text-center">
            <CardContent className="space-y-2">
              <BookOpen className="mx-auto h-10 w-10 text-muted-foreground" />
              <p className="text-base font-medium text-foreground">Tidak ada buku ditemukan</p>
              <p className="text-sm text-muted-foreground">
                Coba ubah kata kunci pencarian atau pilih kategori lain.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {books.map((book) => {
              const available = book.stok_tersedia > 0
              return (
                <Card
                  key={book.id}
                  className="flex flex-col justify-between transition-shadow hover:shadow-md"
                >
                  <CardHeader className="pb-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <Badge variant="outline" className="text-[11px]">
                        {book.category_name || 'Umum'}
                      </Badge>
                      <Badge variant={available ? 'default' : 'destructive'} className="text-[11px]">
                        {available ? `Stok: ${book.stok_tersedia}/${book.stok_total}` : 'Habis'}
                      </Badge>
                    </div>
                    <CardTitle className="line-clamp-2 text-base leading-snug">
                      {book.judul}
                    </CardTitle>
                    <p className="text-xs text-muted-foreground">{book.penulis}</p>
                  </CardHeader>

                  <CardContent className="pb-3 text-xs text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-primary" />
                      <span>Rak: {book.lokasi_rak}</span>
                    </div>
                    <p className="mt-1">
                      {book.penerbit} • {book.tahun_terbit}
                    </p>
                  </CardContent>

                  <CardFooter className="pt-0">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="w-full"
                      onClick={() => setSelectedBook(book)}
                    >
                      Lihat Detail & Booking
                    </Button>
                  </CardFooter>
                </Card>
              )
            })}
          </div>
        )}
      </main>

      {/* Book Detail & Booking Morphing Modal (beUI) */}
      <MorphingModal
        viewId={selectedBook ? 'book-detail' : null}
        onClose={() => setSelectedBook(null)}
        placement="center"
        className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-xl"
      >
        {selectedBook && (
          <div data-view="book-detail" className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <Badge variant="outline" className="mb-2">
                  {selectedBook.category_name || 'Koleksi'}
                </Badge>
                <h2 className="text-xl font-bold leading-snug">{selectedBook.judul}</h2>
                <p className="text-sm text-muted-foreground">oleh {selectedBook.penulis}</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Tutup"
                onClick={() => setSelectedBook(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-muted/30 p-3 text-sm">
              <div>
                <span className="text-xs text-muted-foreground">ISBN</span>
                <p className="font-mono font-medium">{selectedBook.isbn}</p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">Lokasi Rak</span>
                <p className="font-medium">{selectedBook.lokasi_rak}</p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">Penerbit & Tahun</span>
                <p className="font-medium">
                  {selectedBook.penerbit} ({selectedBook.tahun_terbit})
                </p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">Ketersediaan</span>
                <p className="font-medium">
                  {selectedBook.stok_tersedia} dari {selectedBook.stok_total} eksemplar
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setSelectedBook(null)}>
                Tutup
              </Button>
              {user?.role === 'member' && (
                <Button
                  disabled={selectedBook.stok_tersedia <= 0 || bookingLoading}
                  onClick={() => handleBookReservation(selectedBook)}
                  className="gap-1.5"
                >
                  <BookmarkPlus className="h-4 w-4" />
                  {bookingLoading ? 'Memproses...' : 'Booking Buku'}
                </Button>
              )}
            </div>
          </div>
        )}
      </MorphingModal>
    </div>
  )
}
