import { useEffect, useState } from 'react'
import { RefreshCw, XCircle } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/context/ToastContext'
import { api } from '@/lib/api'
import { formatRupiah } from '@/lib/bookUtils'
import type { Loan, Reservation } from '@/types'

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
      notify('Perpanjangan berhasil', 'Jatuh tempo diperpanjang +7 hari.', 'success')
      fetchData()
    } catch (err) {
      notify('Gagal memperpanjang', err instanceof Error ? err.message : undefined, 'error')
    }
  }

  const handleCancelReservation = async (resId: number) => {
    try {
      await api.reservations.cancel(resId)
      notify('Booking dibatalkan', 'Reservasi buku berhasil dibatalkan.', 'info')
      fetchData()
    } catch (err) {
      notify('Gagal membatalkan', err instanceof Error ? err.message : undefined, 'error')
    }
  }

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-[#111827]">Riwayat saya</h1>
        <p className="mt-1 text-xs text-[#64748B]">
          Maksimal 3 peminjaman aktif per anggota. Perpanjangan +7 hari berlaku 1x sebelum jatuh
          tempo.
        </p>
      </div>

      <div className="space-y-6">
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <h2 className="mb-4 text-sm font-bold text-[#111827]">Daftar peminjaman</h2>

          {loading ? (
            <p className="py-6 text-center text-xs text-[#64748B]">Memuat data...</p>
          ) : loans.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#64748B]">
              Belum ada riwayat peminjaman.
            </p>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {loans.map((loan) => {
                const fineAmount = loan.status === 'dikembalikan' ? loan.denda : loan.estimated_fine
                const canExtend =
                  loan.status === 'dipinjam' && loan.extended_count === 0 && loan.estimated_fine === 0

                return (
                  <div
                    key={loan.id}
                    className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#111827]">{loan.book_judul}</p>
                      <p className="mt-0.5 text-xs text-[#64748B]">
                        {loan.kode_transaksi} · Pinjam {loan.tanggal_pinjam} · Jatuh tempo{' '}
                        {loan.tanggal_jatuh_tempo} ({getDueCountdown(loan.tanggal_jatuh_tempo, loan.status)})
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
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

                      {fineAmount > 0 && (
                        <span
                          className={
                            loan.is_fine_paid
                              ? 'text-xs text-[#64748B]'
                              : 'text-xs font-semibold text-red-600'
                          }
                        >
                          {formatRupiah(fineAmount)} ({loan.is_fine_paid ? 'Lunas' : 'Belum lunas'})
                        </span>
                      )}

                      {canExtend && (
                        <button
                          type="button"
                          onClick={() => handleExtend(loan.id)}
                          className="inline-flex items-center gap-1 rounded-full bg-[#1E439C] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#17357D]"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Perpanjang (+7h)
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <h2 className="mb-4 text-sm font-bold text-[#111827]">Booking buku online</h2>

          {reservations.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#64748B]">
              Belum ada riwayat booking buku.
            </p>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {reservations.map((res) => (
                <div
                  key={res.id}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#111827]">{res.book_judul}</p>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      ISBN {res.book_isbn} · Dibooking{' '}
                      {new Date(res.tanggal_booking).toLocaleDateString('id-ID')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Badge variant={res.status === 'diambil' ? 'default' : 'secondary'}>
                      {res.status}
                    </Badge>
                    {res.status === 'menunggu' && (
                      <button
                        type="button"
                        onClick={() => handleCancelReservation(res.id)}
                        className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                      >
                        <XCircle className="h-3 w-3" />
                        Batalkan
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  )
}
