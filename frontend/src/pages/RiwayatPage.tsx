import { useEffect, useState } from 'react'
import { CalendarClock, RefreshCw, XCircle } from 'lucide-react'
import { Navbar } from '@/components/Navbar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
import type { Loan, Reservation } from '@/types'

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount)
}

function getDueCountdown(dueDateStr: string, status: string): string {
  if (status === 'dikembalikan') return 'Selesai'
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(dueDateStr)
  due.setHours(0, 0, 0, 0)
  const diffDays = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
  if (diffDays < 0) return `Terlambat ${Math.abs(diffDays)} hari`
  if (diffDays === 0) return 'Jatuh tempo hari ini'
  return `${diffDays} hari lagi`
}

export function RiwayatPage() {
  const { notify } = useToast()
  const [loans, setLoans] = useState<Loan[]>([])
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [loading, setLoading] = useState(true)

  const fetchData = async () => {
    setLoading(true)
    try {
      const [loanData, resData] = await Promise.all([api.loans.list(), api.reservations.list()])
      setLoans(loanData)
      setReservations(resData)
    } catch (err) {
      notify('Gagal memuat riwayat', err instanceof Error ? err.message : undefined, 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  const handleExtend = async (loanId: number) => {
    try {
      await api.loans.extend(loanId)
      notify('Perpanjangan Berhasil', 'Jatuh tempo diperpanjang +7 hari.', 'success')
      fetchData()
    } catch (err) {
      notify('Gagal Memperpanjang', err instanceof Error ? err.message : undefined, 'error')
    }
  }

  const handleCancelReservation = async (resId: number) => {
    try {
      await api.reservations.cancel(resId)
      notify('Booking Dibatalkan', 'Reservasi buku berhasil dibatalkan.', 'info')
      fetchData()
    } catch (err) {
      notify('Gagal Membatalkan', err instanceof Error ? err.message : undefined, 'error')
    }
  }

  return (
    <div className="min-h-screen bg-muted/20">
      <Navbar />

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Riwayat Peminjaman & Booking
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pantau tenggat waktu pengembalian, perpanjang pinjaman, dan status denda Anda.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <CalendarClock className="h-5 w-5 text-primary" />
              Daftar Peminjaman Saya
            </CardTitle>
            <CardDescription>
              Maksimal 3 peminjaman aktif. Perpanjangan (+7 hari) hanya dapat dilakukan 1x sebelum
              jatuh tempo.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Memuat data...</p>
            ) : loans.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Belum ada riwayat peminjaman.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Kode</TableHead>
                    <TableHead>Judul Buku</TableHead>
                    <TableHead>Tgl Pinjam</TableHead>
                    <TableHead>Jatuh Tempo</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Denda</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loans.map((loan) => {
                    const fineAmount =
                      loan.status === 'dikembalikan' ? loan.denda : loan.estimated_fine
                    const canExtend =
                      loan.status === 'dipinjam' && loan.extended_count === 0 && loan.estimated_fine === 0

                    return (
                      <TableRow key={loan.id}>
                        <TableCell className="font-mono text-xs font-medium">
                          {loan.kode_transaksi}
                        </TableCell>
                        <TableCell className="font-medium">{loan.book_judul}</TableCell>
                        <TableCell className="text-xs">{loan.tanggal_pinjam}</TableCell>
                        <TableCell className="text-xs">
                          <div>{loan.tanggal_jatuh_tempo}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {getDueCountdown(loan.tanggal_jatuh_tempo, loan.status)}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              loan.status === 'dikembalikan'
                                ? 'secondary'
                                : loan.status === 'terlambat'
                                  ? 'destructive'
                                  : 'default'
                            }
                          >
                            {loan.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs">
                          {fineAmount > 0 ? (
                            <span className={loan.is_fine_paid ? 'text-muted-foreground' : 'font-semibold text-destructive'}>
                              {formatRupiah(fineAmount)} ({loan.is_fine_paid ? 'Lunas' : 'Belum Lunas'})
                            </span>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {canExtend ? (
                            <Button
                              size="sm"
                              variant="outline"
                              className="gap-1"
                              onClick={() => handleExtend(loan.id)}
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              Perpanjang (+7h)
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">-</span>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Booking Buku Online</CardTitle>
            <CardDescription>
              Daftar reservasi buku yang menunggu persetujuan petugas sirkulasi.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {reservations.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Belum ada riwayat booking buku.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Judul Buku</TableHead>
                    <TableHead>ISBN</TableHead>
                    <TableHead>Tanggal Booking</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reservations.map((res) => (
                    <TableRow key={res.id}>
                      <TableCell className="font-medium">{res.book_judul}</TableCell>
                      <TableCell className="font-mono text-xs">{res.book_isbn}</TableCell>
                      <TableCell className="text-xs">
                        {new Date(res.tanggal_booking).toLocaleDateString('id-ID')}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            res.status === 'diambil'
                              ? 'default'
                              : res.status === 'dibatalkan'
                                ? 'outline'
                                : 'secondary'
                          }
                        >
                          {res.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {res.status === 'menunggu' ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="gap-1 text-destructive hover:text-destructive"
                            onClick={() => handleCancelReservation(res.id)}
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Batalkan
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
