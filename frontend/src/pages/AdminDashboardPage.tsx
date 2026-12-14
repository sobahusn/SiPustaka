import { useEffect, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Download,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  UserCheck,
  UserX,
  Wallet,
} from 'lucide-react'
import { Drawer } from '@/components/motion/drawer'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/motion/tabs'
import { Navbar } from '@/components/Navbar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useToast } from '@/context/ToastContext'
import { api } from '@/lib/api'
import type { Book, Category, Loan, ReportSummary, Reservation, User } from '@/types'

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount)
}

interface BookFormState {
  isbn: string
  judul: string
  penulis: string
  penerbit: string
  tahun_terbit: number
  lokasi_rak: string
  stok_total: number
  stok_tersedia: number
  category_id: number
}

export function AdminDashboardPage() {
  const { notify } = useToast()

  const [activeTab, setActiveTab] = useState('sirkulasi')
  const [summary, setSummary] = useState<ReportSummary | null>(null)
  const [books, setBooks] = useState<Book[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [members, setMembers] = useState<User[]>([])
  const [loans, setLoans] = useState<Loan[]>([])
  const [reservations, setReservations] = useState<Reservation[]>([])

  // New Loan form
  const [loanUserId, setLoanUserId] = useState('')
  const [loanBookId, setLoanBookId] = useState('')

  // Book Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editingBook, setEditingBook] = useState<Book | null>(null)
  const [bookForm, setBookForm] = useState<BookFormState>({
    isbn: '',
    judul: '',
    penulis: '',
    penerbit: '',
    tahun_terbit: 2024,
    lokasi_rak: 'RAK-A1',
    stok_total: 1,
    stok_tersedia: 1,
    category_id: 1,
  })

  // Quick category add
  const [newCategoryName, setNewCategoryName] = useState('')

  // Reports filter
  const [reportFilter, setReportFilter] = useState<'all' | 'dipinjam' | 'terlambat' | 'dikembalikan'>(
    'all',
  )

  const loadAll = async () => {
    try {
      const [sumData, booksData, catData, memData, loanData, resData] = await Promise.all([
        api.reports.summary(),
        api.books.list({ limit: 100 }),
        api.categories.list(),
        api.users.list({ role: 'member' }),
        api.loans.list(),
        api.reservations.list(),
      ])
      setSummary(sumData)
      setBooks(booksData.items)
      setCategories(catData)
      setMembers(memData)
      setLoans(loanData)
      setReservations(resData)
      if (catData.length > 0 && !bookForm.category_id) {
        setBookForm((prev) => ({ ...prev, category_id: catData[0].id }))
      }
    } catch (err) {
      notify('Gagal memuat data admin', err instanceof Error ? err.message : undefined, 'error')
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  // Circulation actions
  const handleCreateLoan = async (e: FormEvent) => {
    e.preventDefault()
    if (!loanUserId || !loanBookId) return
    try {
      await api.loans.create({ user_id: Number(loanUserId), book_id: Number(loanBookId) })
      notify('Peminjaman Dicatat', 'Transaksi peminjaman baru berhasil dibuat.', 'success')
      setLoanUserId('')
      setLoanBookId('')
      loadAll()
    } catch (err) {
      notify('Gagal Mencatat Peminjaman', err instanceof Error ? err.message : undefined, 'error')
    }
  }

  const handleApproveReservation = async (resId: number) => {
    try {
      await api.reservations.approve(resId)
      notify('Booking Disetujui', 'Reservasi berhasil dikonversi menjadi peminjaman aktif.', 'success')
      loadAll()
    } catch (err) {
      notify('Gagal Menyetujui Booking', err instanceof Error ? err.message : undefined, 'error')
    }
  }

  const handleReturnBook = async (loanId: number) => {
    try {
      const updated = await api.loans.returnBook(loanId)
      const msg =
        updated.denda > 0
          ? `Buku dikembalikan dengan denda ${formatRupiah(updated.denda)}.`
          : 'Buku dikembalikan tepat waktu tanpa denda.'
      notify('Pengembalian Diproses', msg, 'success')
      loadAll()
    } catch (err) {
      notify('Gagal Memproses Pengembalian', err instanceof Error ? err.message : undefined, 'error')
    }
  }

  const handlePayFine = async (loanId: number) => {
    try {
      await api.loans.payFine(loanId)
      notify('Denda Lunas', 'Status pembayaran denda diperbarui.', 'success')
      loadAll()
    } catch (err) {
      notify('Gagal Melunasi Denda', err instanceof Error ? err.message : undefined, 'error')
    }
  }

  // Book Drawer handlers
  const openAddBook = () => {
    setEditingBook(null)
    setBookForm({
      isbn: '',
      judul: '',
      penulis: '',
      penerbit: '',
      tahun_terbit: new Date().getFullYear(),
      lokasi_rak: 'RAK-A1',
      stok_total: 3,
      stok_tersedia: 3,
      category_id: categories[0]?.id ?? 1,
    })
    setDrawerOpen(true)
  }

  const openEditBook = (book: Book) => {
    setEditingBook(book)
    setBookForm({
      isbn: book.isbn,
      judul: book.judul,
      penulis: book.penulis,
      penerbit: book.penerbit,
      tahun_terbit: book.tahun_terbit,
      lokasi_rak: book.lokasi_rak,
      stok_total: book.stok_total,
      stok_tersedia: book.stok_tersedia,
      category_id: book.category_id,
    })
    setDrawerOpen(true)
  }

  const handleSaveBook = async (e: FormEvent) => {
    e.preventDefault()
    try {
      if (editingBook) {
        await api.books.update(editingBook.id, bookForm)
        notify('Buku Diperbarui', `"${bookForm.judul}" berhasil diperbarui.`, 'success')
      } else {
        await api.books.create(bookForm)
        notify('Buku Ditambahkan', `"${bookForm.judul}" berhasil ditambahkan ke katalog.`, 'success')
      }
      setDrawerOpen(false)
      loadAll()
    } catch (err) {
      notify('Gagal Menyimpan Buku', err instanceof Error ? err.message : undefined, 'error')
    }
  }

  const handleDeleteBook = async (book: Book) => {
    try {
      await api.books.delete(book.id)
      notify('Buku Dihapus', `"${book.judul}" telah dihapus.`, 'info')
      loadAll()
    } catch (err) {
      notify('Gagal Menghapus Buku', err instanceof Error ? err.message : undefined, 'error')
    }
  }

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault()
    if (!newCategoryName.trim()) return
    try {
      await api.categories.create({ nama_kategori: newCategoryName.trim() })
      notify('Kategori Ditambahkan', `Kategori "${newCategoryName}" berhasil dibuat.`, 'success')
      setNewCategoryName('')
      loadAll()
    } catch (err) {
      notify('Gagal Menambah Kategori', err instanceof Error ? err.message : undefined, 'error')
    }
  }

  const handleToggleMember = async (member: User) => {
    try {
      const updated = await api.users.toggleStatus(member.id)
      notify(
        'Status Anggota Diperbarui',
        `${updated.nama} kini ${updated.is_active ? 'Aktif' : 'Ditangguhkan'}.`,
        'info',
      )
      loadAll()
    } catch (err) {
      notify('Gagal Mengubah Status', err instanceof Error ? err.message : undefined, 'error')
    }
  }

  const handleExportCsv = async () => {
    try {
      await api.reports.exportCsv()
      notify('Ekspor CSV Berhasil', 'Laporan sirkulasi berhasil diunduh.', 'success')
    } catch (err) {
      notify('Gagal Ekspor CSV', err instanceof Error ? err.message : undefined, 'error')
    }
  }

  const pendingReservations = reservations.filter((r) => r.status === 'menunggu')
  const filteredReportLoans =
    reportFilter === 'all' ? loans : loans.filter((l) => l.status === reportFilter)

  return (
    <div className="min-h-screen bg-muted/20">
      <Navbar />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Portal Administrator SiPustaka
            </h1>
            <p className="text-sm text-muted-foreground">
              Kelola katalog buku, sirkulasi peminjaman, persetujuan booking, dan laporan MIS.
            </p>
          </div>
          <Button onClick={handleExportCsv} variant="outline" className="gap-2 self-start">
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>

        {/* Due-today / overdue alert */}
        {summary && (summary.due_today_loans > 0 || summary.overdue_loans > 0) && (
          <div className="flex items-center gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span>
              Perhatian Sirkulasi: Terdapat{' '}
              <strong>{summary.due_today_loans}</strong> peminjaman jatuh tempo hari ini dan{' '}
              <strong>{summary.overdue_loans}</strong> peminjaman berstatus terlambat.
            </span>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total Judul / Stok</CardDescription>
              <CardTitle className="text-2xl">
                {summary ? `${summary.total_books} / ${summary.available_copies}` : '-'}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Anggota Aktif</CardDescription>
              <CardTitle className="text-2xl">
                {summary ? `${summary.active_members}/${summary.total_members}` : '-'}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Peminjaman Aktif</CardDescription>
              <CardTitle className="text-2xl">{summary?.active_loans ?? '-'}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Booking Menunggu</CardDescription>
              <CardTitle className="text-2xl">{summary?.pending_reservations ?? '-'}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Denda Belum Lunas</CardDescription>
              <CardTitle className="text-2xl text-destructive">
                {summary ? formatRupiah(summary.total_fines_unpaid) : '-'}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>

        {/* Admin Workspace Tabs (beUI) */}
        <Tabs value={activeTab} onValueChange={setActiveTab} variant="underline">
          <TabsList>
            <TabsTrigger value="sirkulasi">Sirkulasi & Booking</TabsTrigger>
            <TabsTrigger value="katalog">Katalog & Kategori</TabsTrigger>
            <TabsTrigger value="anggota">Anggota</TabsTrigger>
            <TabsTrigger value="laporan">Laporan MIS</TabsTrigger>
          </TabsList>

          {/* TAB 1: Sirkulasi & Booking */}
          <TabsContent value="sirkulasi" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Catat Peminjaman Baru</CardTitle>
                <CardDescription>
                  Validasi akun aktif, batas maksimal 3 buku, dan pengurangan stok otomatis.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateLoan} className="grid gap-3 sm:grid-cols-3">
                  <select
                    required
                    value={loanUserId}
                    onChange={(e) => setLoanUserId(e.target.value)}
                    className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="">Pilih Anggota...</option>
                    {members
                      .filter((m) => m.is_active)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.nama} ({m.nim_nip})
                        </option>
                      ))}
                  </select>

                  <select
                    required
                    value={loanBookId}
                    onChange={(e) => setLoanBookId(e.target.value)}
                    className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="">Pilih Buku Tersedia...</option>
                    {books
                      .filter((b) => b.stok_tersedia > 0)
                      .map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.judul} (Stok: {b.stok_tersedia})
                        </option>
                      ))}
                  </select>

                  <Button type="submit" className="gap-1.5">
                    <Plus className="h-4 w-4" />
                    Proses Peminjaman
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Antrean Booking Online ({pendingReservations.length})
                </CardTitle>
                <CardDescription>
                  Setujui booking anggota untuk langsung dikonversi menjadi transaksi peminjaman.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {pendingReservations.length === 0 ? (
                  <p className="py-4 text-center text-sm text-muted-foreground">
                    Tidak ada booking yang menunggu persetujuan.
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Anggota</TableHead>
                        <TableHead>Judul Buku</TableHead>
                        <TableHead>Tanggal Booking</TableHead>
                        <TableHead className="text-right">Aksi</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pendingReservations.map((res) => (
                        <TableRow key={res.id}>
                          <TableCell>
                            <div className="font-medium">{res.user_nama}</div>
                            <div className="text-xs text-muted-foreground">{res.user_nim_nip}</div>
                          </TableCell>
                          <TableCell>{res.book_judul}</TableCell>
                          <TableCell className="text-xs">
                            {new Date(res.tanggal_booking).toLocaleString('id-ID')}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              className="gap-1"
                              onClick={() => handleApproveReservation(res.id)}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Setujui ke Peminjaman
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Pengembalian & Penyelesaian Denda</CardTitle>
                <CardDescription>
                  Denda keterlambatan dihitung otomatis sebesar Rp 2.000 / hari saat pengembalian.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Kode</TableHead>
                      <TableHead>Anggota</TableHead>
                      <TableHead>Buku</TableHead>
                      <TableHead>Jatuh Tempo</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Denda</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loans.map((ln) => {
                      const fine = ln.status === 'dikembalikan' ? ln.denda : ln.estimated_fine
                      return (
                        <TableRow key={ln.id}>
                          <TableCell className="font-mono text-xs">{ln.kode_transaksi}</TableCell>
                          <TableCell>
                            <div className="text-sm font-medium">{ln.user_nama}</div>
                            <div className="text-xs text-muted-foreground">{ln.user_nim_nip}</div>
                          </TableCell>
                          <TableCell className="max-w-[220px] truncate text-sm">
                            {ln.book_judul}
                          </TableCell>
                          <TableCell className="text-xs">{ln.tanggal_jatuh_tempo}</TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                ln.status === 'dikembalikan'
                                  ? 'secondary'
                                  : ln.status === 'terlambat'
                                    ? 'destructive'
                                    : 'default'
                              }
                            >
                              {ln.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs">
                            {fine > 0 ? (
                              <span className={ln.is_fine_paid ? 'text-muted-foreground' : 'font-semibold text-destructive'}>
                                {formatRupiah(fine)} ({ln.is_fine_paid ? 'Lunas' : 'Belum'})
                              </span>
                            ) : (
                              '-'
                            )}
                          </TableCell>
                          <TableCell className="space-x-2 text-right">
                            {ln.status !== 'dikembalikan' && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="gap-1"
                                onClick={() => handleReturnBook(ln.id)}
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Kembalikan
                              </Button>
                            )}
                            {ln.status === 'dikembalikan' && ln.denda > 0 && !ln.is_fine_paid && (
                              <Button
                                size="sm"
                                className="gap-1"
                                onClick={() => handlePayFine(ln.id)}
                              >
                                <Wallet className="h-3.5 w-3.5" />
                                Lunasi Denda
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB 2: Katalog & Kategori */}
          <TabsContent value="katalog" className="space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base">Manajemen Koleksi Buku</CardTitle>
                  <CardDescription>Tambah, ubah lokasi rak, atau perbarui stok buku.</CardDescription>
                </div>
                <Button onClick={openAddBook} className="gap-1.5">
                  <Plus className="h-4 w-4" />
                  Tambah Buku
                </Button>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>ISBN</TableHead>
                      <TableHead>Judul</TableHead>
                      <TableHead>Kategori</TableHead>
                      <TableHead>Rak</TableHead>
                      <TableHead>Stok</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {books.map((b) => (
                      <TableRow key={b.id}>
                        <TableCell className="font-mono text-xs">{b.isbn}</TableCell>
                        <TableCell>
                          <div className="font-medium">{b.judul}</div>
                          <div className="text-xs text-muted-foreground">{b.penulis}</div>
                        </TableCell>
                        <TableCell className="text-xs">{b.category_name}</TableCell>
                        <TableCell className="font-mono text-xs">{b.lokasi_rak}</TableCell>
                        <TableCell className="text-xs">
                          {b.stok_tersedia} / {b.stok_total}
                        </TableCell>
                        <TableCell className="space-x-1 text-right">
                          <Button size="icon" variant="ghost" onClick={() => openEditBook(b)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="text-destructive hover:text-destructive"
                            onClick={() => handleDeleteBook(b)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Kategori Buku</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <form onSubmit={handleAddCategory} className="flex gap-2">
                  <Input
                    placeholder="Nama kategori baru..."
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    className="max-w-xs"
                  />
                  <Button type="submit" variant="secondary">
                    Tambah Kategori
                  </Button>
                </form>
                <div className="flex flex-wrap gap-2">
                  {categories.map((c) => (
                    <Badge key={c.id} variant="outline" className="px-3 py-1">
                      {c.nama_kategori}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB 3: Anggota */}
          <TabsContent value="anggota">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Daftar Anggota Perpustakaan</CardTitle>
                <CardDescription>
                  Aktifkan atau tangguhkan akun anggota yang bermasalah.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>NIM / NIP</TableHead>
                      <TableHead>Nama</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {members.map((m) => (
                      <TableRow key={m.id}>
                        <TableCell className="font-mono text-xs">{m.nim_nip}</TableCell>
                        <TableCell className="font-medium">{m.nama}</TableCell>
                        <TableCell className="text-xs">{m.email}</TableCell>
                        <TableCell>
                          <Badge variant={m.is_active ? 'default' : 'destructive'}>
                            {m.is_active ? 'Aktif' : 'Ditangguhkan'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1.5"
                            onClick={() => handleToggleMember(m)}
                          >
                            {m.is_active ? (
                              <>
                                <UserX className="h-3.5 w-3.5" />
                                Tangguhkan
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-3.5 w-3.5" />
                                Aktifkan
                              </>
                            )}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB 4: Laporan MIS */}
          <TabsContent value="laporan">
            <Card>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-base">Log Transaksi Sirkulasi (MIS)</CardTitle>
                  <CardDescription>
                    Filter riwayat sirkulasi atau unduh dalam format CSV.
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {(['all', 'dipinjam', 'terlambat', 'dikembalikan'] as const).map((st) => (
                    <Button
                      key={st}
                      size="sm"
                      variant={reportFilter === st ? 'default' : 'outline'}
                      onClick={() => setReportFilter(st)}
                    >
                      {st === 'all' ? 'Semua' : st}
                    </Button>
                  ))}
                  <Button size="sm" variant="secondary" onClick={handleExportCsv} className="gap-1.5">
                    <Download className="h-3.5 w-3.5" />
                    Export CSV
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Kode</TableHead>
                      <TableHead>Anggota</TableHead>
                      <TableHead>Buku</TableHead>
                      <TableHead>Pinjam</TableHead>
                      <TableHead>Kembali</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Denda</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredReportLoans.map((ln) => (
                      <TableRow key={ln.id}>
                        <TableCell className="font-mono text-xs">{ln.kode_transaksi}</TableCell>
                        <TableCell className="text-xs">{ln.user_nama}</TableCell>
                        <TableCell className="text-xs">{ln.book_judul}</TableCell>
                        <TableCell className="text-xs">{ln.tanggal_pinjam}</TableCell>
                        <TableCell className="text-xs">{ln.tanggal_kembali || '-'}</TableCell>
                        <TableCell>
                          <Badge variant={ln.status === 'terlambat' ? 'destructive' : 'secondary'}>
                            {ln.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs">
                          {formatRupiah(ln.status === 'dikembalikan' ? ln.denda : ln.estimated_fine)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {/* Add / Edit Book Drawer (beUI) */}
      <Drawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        side="right"
        ariaLabel={editingBook ? 'Edit Buku' : 'Tambah Buku'}
        className="w-full max-w-md overflow-y-auto bg-card p-6 text-card-foreground shadow-xl"
      >
        <div className="mb-4 flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-bold">
            {editingBook ? 'Edit Data Buku' : 'Tambah Buku Baru'}
          </h2>
        </div>

        <form onSubmit={handleSaveBook} className="space-y-3">
          <div>
            <label className="text-xs font-medium">ISBN</label>
            <Input
              required
              value={bookForm.isbn}
              onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })}
            />
          </div>
          <div>
            <label className="text-xs font-medium">Judul Buku</label>
            <Input
              required
              value={bookForm.judul}
              onChange={(e) => setBookForm({ ...bookForm, judul: e.target.value })}
            />
          </div>
          <div>
            <label className="text-xs font-medium">Penulis</label>
            <Input
              required
              value={bookForm.penulis}
              onChange={(e) => setBookForm({ ...bookForm, penulis: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-medium">Penerbit</label>
              <Input
                required
                value={bookForm.penerbit}
                onChange={(e) => setBookForm({ ...bookForm, penerbit: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-medium">Tahun Terbit</label>
              <Input
                type="number"
                required
                value={bookForm.tahun_terbit}
                onChange={(e) =>
                  setBookForm({ ...bookForm, tahun_terbit: Number(e.target.value) })
                }
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-medium">Lokasi Rak</label>
              <Input
                required
                value={bookForm.lokasi_rak}
                onChange={(e) => setBookForm({ ...bookForm, lokasi_rak: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-medium">Kategori</label>
              <select
                value={bookForm.category_id}
                onChange={(e) =>
                  setBookForm({ ...bookForm, category_id: Number(e.target.value) })
                }
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama_kategori}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-medium">Stok Total</label>
              <Input
                type="number"
                min={0}
                required
                value={bookForm.stok_total}
                onChange={(e) =>
                  setBookForm({ ...bookForm, stok_total: Number(e.target.value) })
                }
              />
            </div>
            <div>
              <label className="text-xs font-medium">Stok Tersedia</label>
              <Input
                type="number"
                min={0}
                required
                value={bookForm.stok_tersedia}
                onChange={(e) =>
                  setBookForm({ ...bookForm, stok_tersedia: Number(e.target.value) })
                }
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => setDrawerOpen(false)}>
              Batal
            </Button>
            <Button type="submit">Simpan Buku</Button>
          </div>
        </form>
      </Drawer>
    </div>
  )
}
