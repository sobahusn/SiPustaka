import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { formatRupiah, getShortBookTitle } from '@/lib/bookUtils'
import { cn } from '@/lib/utils'
import type { Book, Loan } from '@/types'

type CalendarViewMode = 'two_weeks' | 'month'

interface CalendarDay {
  iso: string
  dayNum: number
  isCurrentMonth: boolean
  isToday: boolean
}

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
const MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]
const SHORT_MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
]

function toIsoLocal(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function formatIndoDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  return `${d} ${SHORT_MONTHS_ID[m - 1]} ${y}`
}

function startOfMondayWeek(d: Date): Date {
  const copy = new Date(d)
  copy.setHours(0, 0, 0, 0)
  const day = copy.getDay()
  const diff = day === 0 ? -6 : 1 - day
  copy.setDate(copy.getDate() + diff)
  return copy
}

function buildTwoWeekDays(anchor: Date, todayIso: string): CalendarDay[] {
  const start = startOfMondayWeek(anchor)
  const activeMonth = anchor.getMonth()
  return Array.from({ length: 14 }).map((_, idx) => {
    const d = new Date(start)
    d.setDate(start.getDate() + idx)
    const iso = toIsoLocal(d)
    return {
      iso,
      dayNum: d.getDate(),
      isCurrentMonth: d.getMonth() === activeMonth,
      isToday: iso === todayIso,
    }
  })
}

function buildMonthDays(anchor: Date, todayIso: string): CalendarDay[] {
  const firstOfMonth = new Date(anchor.getFullYear(), anchor.getMonth(), 1)
  const lastOfMonth = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0)
  const gridStart = startOfMondayWeek(firstOfMonth)
  const endDay = lastOfMonth.getDay()
  const trailing = endDay === 0 ? 0 : 7 - endDay
  const totalCells =
    Math.round((lastOfMonth.getTime() - gridStart.getTime()) / (1000 * 60 * 60 * 24)) +
    1 +
    trailing

  return Array.from({ length: totalCells }).map((_, idx) => {
    const d = new Date(gridStart)
    d.setDate(gridStart.getDate() + idx)
    const iso = toIsoLocal(d)
    return {
      iso,
      dayNum: d.getDate(),
      isCurrentMonth: d.getMonth() === anchor.getMonth(),
      isToday: iso === todayIso,
    }
  })
}

function getEventTone(loan: Loan, todayIso: string): 'overdue' | 'today' | 'upcoming' {
  if (loan.status === 'terlambat' || loan.tanggal_jatuh_tempo < todayIso) return 'overdue'
  if (loan.tanggal_jatuh_tempo === todayIso) return 'today'
  return 'upcoming'
}

function getDueBadgeText(loan: Loan, todayIso: string): string {
  const [ty, tm, td] = todayIso.split('-').map(Number)
  const [dy, dm, dd] = loan.tanggal_jatuh_tempo.split('-').map(Number)
  const tDate = new Date(ty, tm - 1, td)
  const dDate = new Date(dy, dm - 1, dd)
  const diff = Math.round((dDate.getTime() - tDate.getTime()) / (1000 * 60 * 60 * 24))
  if (diff < 0) return `Terlambat ${Math.abs(diff)} hari`
  if (diff === 0) return 'Jatuh tempo hari ini'
  return `Jatuh tempo ${diff} hari lagi`
}

interface DueDateCalendarPanelProps {
  activeLoans: Loan[]
  books: Book[]
  onReturn: (loanId: number) => Promise<void> | void
  onExtend: (loanId: number) => Promise<void> | void
  onSelectEmptyDay?: (isoDate: string) => void
}

export function DueDateCalendarPanel({
  activeLoans,
  books,
  onReturn,
  onExtend,
  onSelectEmptyDay,
}: DueDateCalendarPanelProps) {
  const reduce = useReducedMotion() ?? false
  const todayIso = useMemo(() => toIsoLocal(new Date()), [])

  const [viewMode, setViewMode] = useState<CalendarViewMode>('two_weeks')
  const [anchorDate, setAnchorDate] = useState<Date>(() => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return d
  })
  const [mobileSelectedIso, setMobileSelectedIso] = useState<string>(todayIso)
  const [selectedLoanId, setSelectedLoanId] = useState<number | null>(null)
  const [dayOverflowIso, setDayOverflowIso] = useState<string | null>(null)

  const booksById = useMemo(() => {
    const map = new Map<number, Book>()
    books.forEach((b) => map.set(b.id, b))
    return map
  }, [books])

  const loansByDate = useMemo(() => {
    const map = new Map<string, Loan[]>()
    activeLoans.forEach((ln) => {
      const list = map.get(ln.tanggal_jatuh_tempo) ?? []
      list.push(ln)
      map.set(ln.tanggal_jatuh_tempo, list)
    })
    return map
  }, [activeLoans])

  const calendarDays = useMemo(
    () =>
      viewMode === 'two_weeks'
        ? buildTwoWeekDays(anchorDate, todayIso)
        : buildMonthDays(anchorDate, todayIso),
    [viewMode, anchorDate, todayIso],
  )

  const mobileWeekDays = useMemo(() => {
    const start = startOfMondayWeek(anchorDate)
    return Array.from({ length: 7 }).map((_, idx) => {
      const d = new Date(start)
      d.setDate(start.getDate() + idx)
      const iso = toIsoLocal(d)
      return {
        iso,
        dayNum: d.getDate(),
        weekday: WEEKDAYS[idx],
        isToday: iso === todayIso,
      }
    })
  }, [anchorDate, todayIso])

  const selectedLoan = useMemo(
    () => activeLoans.find((l) => l.id === selectedLoanId) ?? null,
    [activeLoans, selectedLoanId],
  )

  useEffect(() => {
    if (selectedLoanId === null && dayOverflowIso === null) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedLoanId(null)
        setDayOverflowIso(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedLoanId, dayOverflowIso])

  const handleStep = (dir: -1 | 1) => {
    setAnchorDate((prev) => {
      const next = new Date(prev)
      if (viewMode === 'two_weeks') {
        next.setDate(prev.getDate() + dir * 14)
      } else {
        next.setMonth(prev.getMonth() + dir)
      }
      return next
    })
  }

  const handleJumpToday = () => {
    const now = new Date()
    now.setHours(0, 0, 0, 0)
    setAnchorDate(now)
    setMobileSelectedIso(todayIso)
  }

  const monthYearLabel = `${MONTHS_ID[anchorDate.getMonth()]} ${anchorDate.getFullYear()}`
  const overflowLoans = dayOverflowIso ? (loansByDate.get(dayOverflowIso) ?? []) : []
  const mobileLoans = loansByDate.get(mobileSelectedIso) ?? []

  return (
    <section className="mb-6 rounded-xl border border-[#E2E8F0] bg-white p-5">
      {/* Google Calendar-Style Toolbar */}
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h2 className="text-base font-bold text-[#111827]">Kalender jatuh tempo</h2>
            <p className="text-xs font-medium text-[#64748B]">{monthYearLabel}</p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[#991B1B]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#DC2626]" />
              Terlambat
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[#92400E]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#D97706]" />
              Hari ini
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCE5F9] px-2.5 py-0.5 text-[#1E439C]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#1E439C]" />
              Terjadwal
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleJumpToday}
            className="rounded-full border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#111827] transition-colors hover:bg-[#F4F6FA]"
          >
            Hari ini
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Periode sebelumnya"
              onClick={() => handleStep(-1)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#111827] transition-colors hover:bg-[#F4F6FA]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Periode berikutnya"
              onClick={() => handleStep(1)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#111827] transition-colors hover:bg-[#F4F6FA]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="inline-flex rounded-full border border-[#E2E8F0] bg-[#F4F6FA] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('two_weeks')}
              className={cn(
                'rounded-full px-3 py-1 font-medium transition-colors',
                viewMode === 'two_weeks'
                  ? 'bg-[#1E439C] text-white'
                  : 'text-[#64748B] hover:text-[#111827]',
              )}
            >
              2 Minggu
            </button>
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={cn(
                'rounded-full px-3 py-1 font-medium transition-colors',
                viewMode === 'month'
                  ? 'bg-[#1E439C] text-white'
                  : 'text-[#64748B] hover:text-[#111827]',
              )}
            >
              Bulan
            </button>
          </div>
        </div>
      </div>

      {/* Desktop 7-Column Calendar Matrix (Zero Horizontal Scrollbars) */}
      <div className="hidden md:block">
        <div className="grid grid-cols-7 border-b border-[#E2E8F0] pb-2">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="px-2 text-center text-xs font-semibold uppercase tracking-wide text-[#64748B]"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 border-l border-[#E2E8F0]">
          {calendarDays.map((day) => {
            const dayLoans = loansByDate.get(day.iso) ?? []
            const visibleLoans = dayLoans.slice(0, 2)
            const hiddenCount = Math.max(0, dayLoans.length - 2)
            const mutedMonth = viewMode === 'month' && !day.isCurrentMonth

            return (
              <div
                key={day.iso}
                onClick={() => onSelectEmptyDay?.(day.iso)}
                className={cn(
                  'min-h-[108px] border-b border-r border-[#E2E8F0] p-2 transition-colors',
                  mutedMonth ? 'bg-[#F8FAFC]' : 'bg-white',
                  onSelectEmptyDay && 'cursor-pointer hover:bg-[#F4F6FA]/70',
                )}
              >
                <div className="mb-1.5 flex justify-end">
                  <span
                    className={cn(
                      'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs',
                      day.isToday
                        ? 'bg-[#1E439C] font-semibold text-white'
                        : mutedMonth
                          ? 'font-medium text-[#94A3B8]'
                          : 'font-medium text-[#111827]',
                    )}
                  >
                    {day.dayNum}
                  </span>
                </div>

                <div className="space-y-1">
                  {visibleLoans.map((ln) => {
                    const tone = getEventTone(ln, todayIso)
                    const shortTitle = ln.book_judul ? getShortBookTitle(ln.book_judul) : 'Buku'
                    return (
                      <button
                        key={ln.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedLoanId(ln.id)
                        }}
                        className={cn(
                          'w-full cursor-pointer truncate rounded border-l-2 px-2 py-1 text-left text-[11px] font-medium transition-colors',
                          tone === 'overdue' && 'border-[#DC2626] bg-[#FEE2E2] text-[#991B1B]',
                          tone === 'today' && 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]',
                          tone === 'upcoming' &&
                            'border-[#1E439C] bg-[#DCE5F9] text-[#1E439C] hover:bg-[#C7D7F7]',
                        )}
                      >
                        {shortTitle} · {ln.user_nama}
                      </button>
                    )
                  })}

                  {hiddenCount > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setDayOverflowIso(day.iso)
                      }}
                      className="w-full rounded px-1.5 py-0.5 text-left text-[11px] font-semibold text-[#1E439C] hover:bg-[#E8EEFB]"
                    >
                      +{hiddenCount} lainnya
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Mobile Compact 7-Day Week Strip + Selected-Day Event List */}
      <div className="md:hidden">
        <div className="grid grid-cols-7 gap-1 border-b border-[#E2E8F0] pb-3">
          {mobileWeekDays.map((day) => {
            const count = loansByDate.get(day.iso)?.length ?? 0
            const active = mobileSelectedIso === day.iso
            return (
              <button
                key={day.iso}
                type="button"
                onClick={() => setMobileSelectedIso(day.iso)}
                className={cn(
                  'flex flex-col items-center rounded-lg py-2 text-xs transition-colors',
                  active
                    ? 'bg-[#1E439C] font-semibold text-white'
                    : day.isToday
                      ? 'bg-[#E8EEFB] font-semibold text-[#1E439C]'
                      : 'bg-[#F4F6FA] text-[#111827]',
                )}
              >
                <span className="text-[10px] opacity-80">{day.weekday}</span>
                <span className="mt-0.5">{day.dayNum}</span>
                <span
                  className={cn(
                    'mt-1 h-1.5 w-1.5 rounded-full',
                    count > 0 ? (active ? 'bg-white' : 'bg-[#1E439C]') : 'bg-transparent',
                  )}
                />
              </button>
            )
          })}
        </div>

        <div className="mt-3 space-y-2">
          <p className="text-xs font-semibold text-[#64748B]">
            Jadwal {formatIndoDate(mobileSelectedIso)}
          </p>
          {mobileLoans.length === 0 ? (
            <p className="rounded-lg bg-[#F4F6FA] px-3 py-3 text-xs text-[#64748B]">
              Tidak ada buku jatuh tempo pada tanggal ini.
            </p>
          ) : (
            mobileLoans.map((ln) => {
              const tone = getEventTone(ln, todayIso)
              return (
                <button
                  key={ln.id}
                  type="button"
                  onClick={() => setSelectedLoanId(ln.id)}
                  className={cn(
                    'w-full rounded-lg border-l-2 p-2.5 text-left text-xs',
                    tone === 'overdue' && 'border-[#DC2626] bg-[#FEE2E2] text-[#991B1B]',
                    tone === 'today' && 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]',
                    tone === 'upcoming' && 'border-[#1E439C] bg-[#DCE5F9] text-[#1E439C]',
                  )}
                >
                  <div className="font-semibold">
                    {ln.book_judul ? getShortBookTitle(ln.book_judul) : 'Buku'} · {ln.user_nama}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] opacity-80">
                    {ln.kode_transaksi}
                  </div>
                </button>
              )
            })
          )}
        </div>
      </div>

      {/* Interactive Event Detail Modal (120ms flat transition) */}
      <AnimatePresence>
        {selectedLoan && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="detail-jatuh-tempo-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduce ? 0 : 0.12 }}
              onClick={() => setSelectedLoanId(null)}
              className="fixed inset-0 bg-black/45"
            />
            <motion.div
              initial={reduce ? { opacity: 1 } : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
              transition={{ duration: reduce ? 0 : 0.12, ease: 'easeOut' }}
              className="relative z-10 w-full max-w-lg rounded-xl border border-[#E2E8F0] bg-white p-6 text-[#111827]"
            >
              {(() => {
                const bookMeta = booksById.get(selectedLoan.book_id)
                const tone = getEventTone(selectedLoan, todayIso)
                const canExtend =
                  selectedLoan.extended_count === 0 &&
                  tone !== 'overdue' &&
                  selectedLoan.tanggal_jatuh_tempo >= todayIso

                const overdueDays =
                  selectedLoan.estimated_fine > 0
                    ? Math.round(selectedLoan.estimated_fine / 2000)
                    : 0

                return (
                  <>
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          {bookMeta?.category_name && (
                            <span className="rounded-full bg-[#E8EEFB] px-2.5 py-0.5 text-[11px] font-medium text-[#1E439C]">
                              {bookMeta.category_name}
                            </span>
                          )}
                          {bookMeta?.lokasi_rak && (
                            <span className="font-mono text-[11px] font-medium text-[#64748B]">
                              Lokasi {bookMeta.lokasi_rak}
                            </span>
                          )}
                          <span
                            className={cn(
                              'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                              tone === 'overdue' && 'bg-[#FEE2E2] text-[#991B1B]',
                              tone === 'today' && 'bg-[#FEF3C7] text-[#92400E]',
                              tone === 'upcoming' && 'bg-[#DCE5F9] text-[#1E439C]',
                            )}
                          >
                            {getDueBadgeText(selectedLoan, todayIso)}
                          </span>
                        </div>
                        <h3
                          id="detail-jatuh-tempo-title"
                          className="mt-2.5 text-base font-bold leading-snug text-[#111827]"
                        >
                          {selectedLoan.book_judul || 'Detail Jatuh Tempo'}
                        </h3>
                      </div>

                      <button
                        type="button"
                        aria-label="Tutup detail jatuh tempo"
                        onClick={() => setSelectedLoanId(null)}
                        className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F4F6FA] hover:text-[#111827]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-[#E2E8F0] bg-[#F4F6FA] p-4 text-xs sm:grid-cols-2">
                      <div>
                        <span className="text-[#64748B]">Peminjam</span>
                        <p className="mt-0.5 font-semibold text-[#111827]">
                          {selectedLoan.user_nama}
                          {selectedLoan.user_nim_nip ? ` (${selectedLoan.user_nim_nip})` : ''}
                        </p>
                      </div>
                      <div>
                        <span className="text-[#64748B]">Kode Transaksi</span>
                        <p className="mt-0.5 font-mono font-semibold text-[#111827]">
                          {selectedLoan.kode_transaksi}
                        </p>
                      </div>
                      <div>
                        <span className="text-[#64748B]">Tanggal Pinjam & Jatuh Tempo</span>
                        <p className="mt-0.5 font-semibold text-[#111827]">
                          {formatIndoDate(selectedLoan.tanggal_pinjam)} {'->'}{' '}
                          {formatIndoDate(selectedLoan.tanggal_jatuh_tempo)}
                        </p>
                      </div>
                      <div>
                        <span className="text-[#64748B]">Status Perpanjangan</span>
                        <p className="mt-0.5 font-semibold text-[#111827]">
                          {selectedLoan.extended_count === 0
                            ? 'Belum diperpanjang (0/1)'
                            : 'Sudah diperpanjang (1/1)'}
                        </p>
                      </div>
                      <div className="sm:col-span-2">
                        <span className="text-[#64748B]">Estimasi Denda</span>
                        <p
                          className={cn(
                            'mt-0.5 font-semibold',
                            selectedLoan.estimated_fine > 0 ? 'text-[#991B1B]' : 'text-[#111827]',
                          )}
                        >
                          {selectedLoan.estimated_fine > 0
                            ? `${formatRupiah(selectedLoan.estimated_fine)} (${overdueDays} hari x Rp 2.000)`
                            : 'Rp 0'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        disabled={!canExtend}
                        onClick={() => onExtend(selectedLoan.id)}
                        className="rounded-full border border-[#8EA8E5] bg-white px-4 py-2 text-xs font-semibold text-[#1E439C] transition-colors hover:bg-[#E8EEFB] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        Perpanjang +7 hari
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await onReturn(selectedLoan.id)
                          setSelectedLoanId(null)
                        }}
                        className="rounded-full bg-[#1E439C] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#17357D]"
                      >
                        Kembalikan Buku
                      </button>
                    </div>
                  </>
                )
              })()}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Overflow Day List Modal (+N lainnya) */}
      <AnimatePresence>
        {dayOverflowIso && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Daftar jatuh tempo ${formatIndoDate(dayOverflowIso)}`}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduce ? 0 : 0.12 }}
              onClick={() => setDayOverflowIso(null)}
              className="fixed inset-0 bg-black/45"
            />
            <motion.div
              initial={reduce ? { opacity: 1 } : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
              transition={{ duration: reduce ? 0 : 0.12, ease: 'easeOut' }}
              className="relative z-10 w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white p-5 text-[#111827]"
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold">
                  Jatuh tempo {formatIndoDate(dayOverflowIso)}
                </h3>
                <button
                  type="button"
                  aria-label="Tutup daftar hari"
                  onClick={() => setDayOverflowIso(null)}
                  className="rounded-lg p-1 text-[#64748B] hover:bg-[#F4F6FA]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-2">
                {overflowLoans.map((ln) => {
                  const tone = getEventTone(ln, todayIso)
                  return (
                    <button
                      key={ln.id}
                      type="button"
                      onClick={() => {
                        setDayOverflowIso(null)
                        setSelectedLoanId(ln.id)
                      }}
                      className={cn(
                        'w-full rounded-lg border-l-2 p-2.5 text-left text-xs',
                        tone === 'overdue' && 'border-[#DC2626] bg-[#FEE2E2] text-[#991B1B]',
                        tone === 'today' && 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]',
                        tone === 'upcoming' && 'border-[#1E439C] bg-[#DCE5F9] text-[#1E439C]',
                      )}
                    >
                      <div className="font-semibold">{ln.book_judul}</div>
                      <div className="mt-0.5 opacity-85">
                        {ln.user_nama} · {ln.kode_transaksi}
                      </div>
                    </button>
                  )
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  )
}
