import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { formatRupiah, getShortBookTitle } from '@/lib/bookUtils'
import { cn } from '@/lib/utils'
import type { Book, Loan } from '@/types'

type DesktopViewMode = 'two_weeks' | 'month'
type MobileViewMode = 'calendar' | 'agenda'

interface CalendarDay {
  iso: string
  dayNum: number
  isCurrentMonth: boolean
  isToday: boolean
}

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
const FULL_DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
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

function formatIndoFullDay(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  const dateObj = new Date(y, m - 1, d)
  return `${FULL_DAYS_ID[dateObj.getDay()]}, ${d} ${SHORT_MONTHS_ID[m - 1]} ${y}`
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

  const [viewMode, setViewMode] = useState<DesktopViewMode>('two_weeks')
  const [mobileView, setMobileView] = useState<MobileViewMode>('calendar')
  const [anchorDate, setAnchorDate] = useState<Date>(() => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return d
  })
  const [mobileSelectedIso, setMobileSelectedIso] = useState<string>(todayIso)
  const [hasUserSelectedMobileDay, setHasUserSelectedMobileDay] = useState(false)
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

  const sortedDueDates = useMemo(
    () => Array.from(loansByDate.keys()).sort(),
    [loansByDate],
  )

  useEffect(() => {
    // Auto-select earliest active due date on mobile when today has 0 scheduled returns
    if (hasUserSelectedMobileDay || sortedDueDates.length === 0) return
    if ((loansByDate.get(todayIso)?.length ?? 0) === 0) {
      setMobileSelectedIso(sortedDueDates[0])
    }
  }, [hasUserSelectedMobileDay, loansByDate, sortedDueDates, todayIso])

  const calendarDays = useMemo(
    () =>
      viewMode === 'two_weeks'
        ? buildTwoWeekDays(anchorDate, todayIso)
        : buildMonthDays(anchorDate, todayIso),
    [viewMode, anchorDate, todayIso],
  )

  const mobileMonthDays = useMemo(
    () => buildMonthDays(anchorDate, todayIso),
    [anchorDate, todayIso],
  )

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

  const handleStep = (dir: -1 | 1, forceMonth = false) => {
    setAnchorDate((prev) => {
      const next = new Date(prev)
      if (!forceMonth && viewMode === 'two_weeks') {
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
    setHasUserSelectedMobileDay(true)
    setMobileSelectedIso(todayIso)
  }

  const monthYearLabel = `${MONTHS_ID[anchorDate.getMonth()]} ${anchorDate.getFullYear()}`
  const overflowLoans = dayOverflowIso ? (loansByDate.get(dayOverflowIso) ?? []) : []
  const mobileSelectedLoans = loansByDate.get(mobileSelectedIso) ?? []

  const renderMobileLoanCard = (ln: Loan) => {
    const tone = getEventTone(ln, todayIso)
    const canExtend =
      ln.extended_count === 0 && tone !== 'overdue' && ln.tanggal_jatuh_tempo >= todayIso

    return (
      <div
        key={ln.id}
        className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
      >
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => setSelectedLoanId(ln.id)}
            className="text-left text-sm font-semibold leading-snug text-[#111827] hover:text-[#1E439C]"
          >
            {ln.book_judul || 'Buku'}
          </button>
          <span
            className={cn(
              'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold',
              tone === 'overdue' && 'bg-[#FEE2E2] text-[#991B1B]',
              tone === 'today' && 'bg-[#FEF3C7] text-[#92400E]',
              tone === 'upcoming' && 'bg-[#DCE5F9] text-[#1E439C]',
            )}
          >
            {getDueBadgeText(ln, todayIso)}
          </span>
        </div>

        <p className="mt-1 text-xs font-medium text-[#1E439C]">
          {ln.user_nama}
          {ln.user_nim_nip ? ` (${ln.user_nim_nip})` : ''}
        </p>
        <p className="mt-0.5 font-mono text-[11px] text-[#64748B]">
          {ln.kode_transaksi}
          {ln.estimated_fine > 0 ? ` · Denda ${formatRupiah(ln.estimated_fine)}` : ''}
        </p>

        <div className="grid grid-cols-2 gap-2 pt-2.5">
          <button
            type="button"
            disabled={!canExtend}
            onClick={() => onExtend(ln.id)}
            className="rounded-full border border-[#8EA8E5] bg-white py-2 text-xs font-semibold text-[#1E439C] transition-colors hover:bg-[#E8EEFB] disabled:cursor-not-allowed disabled:opacity-45"
          >
            Perpanjang +7h
          </button>
          <button
            type="button"
            onClick={() => onReturn(ln.id)}
            className="rounded-full bg-[#1E439C] py-2 text-xs font-semibold text-white transition-colors hover:bg-[#17357D]"
          >
            Kembalikan
          </button>
        </div>
      </div>
    )
  }

  return (
    <section className="mb-6 rounded-xl border border-[#E2E8F0] bg-white p-4 sm:p-5">
      {/* Toolbar */}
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

        <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-end">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleJumpToday}
              className="rounded-full border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#111827] transition-colors hover:bg-[#F4F6FA]"
            >
              Hari ini
            </button>

            <button
              type="button"
              aria-label="Periode sebelumnya"
              onClick={() => handleStep(-1, mobileView === 'calendar' && window.innerWidth < 768)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#111827] transition-colors hover:bg-[#F4F6FA]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Periode berikutnya"
              onClick={() => handleStep(1, mobileView === 'calendar' && window.innerWidth < 768)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#111827] transition-colors hover:bg-[#F4F6FA]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Desktop 2 Minggu / Bulan toggle */}
          <div className="hidden rounded-full border border-[#E2E8F0] bg-[#F4F6FA] p-0.5 text-xs md:inline-flex">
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

          {/* Mobile Kalender / Agenda toggle */}
          <div className="inline-flex rounded-full border border-[#E2E8F0] bg-[#F4F6FA] p-0.5 text-xs md:hidden">
            <button
              type="button"
              onClick={() => setMobileView('calendar')}
              className={cn(
                'rounded-full px-3 py-1 font-medium transition-colors',
                mobileView === 'calendar'
                  ? 'bg-[#1E439C] text-white'
                  : 'text-[#64748B] hover:text-[#111827]',
              )}
            >
              Kalender
            </button>
            <button
              type="button"
              onClick={() => setMobileView('agenda')}
              className={cn(
                'rounded-full px-3 py-1 font-medium transition-colors',
                mobileView === 'agenda'
                  ? 'bg-[#1E439C] text-white'
                  : 'text-[#64748B] hover:text-[#111827]',
              )}
            >
              Agenda
            </button>
          </div>
        </div>
      </div>

      {/* Desktop 7-Column Calendar Matrix */}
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

      {/* Mobile Compact 7-Column Month Grid or Agenda View */}
      <div className="md:hidden">
        {mobileView === 'calendar' ? (
          <div>
            <div className="grid grid-cols-7 gap-1 pb-1.5">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="text-center text-[11px] font-semibold uppercase text-[#64748B]"
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {mobileMonthDays.map((day) => {
                const dayLoans = loansByDate.get(day.iso) ?? []
                const active = mobileSelectedIso === day.iso
                const hasOverdue = dayLoans.some(
                  (ln) => getEventTone(ln, todayIso) === 'overdue',
                )
                const hasToday = dayLoans.some((ln) => getEventTone(ln, todayIso) === 'today')

                return (
                  <button
                    key={day.iso}
                    type="button"
                    onClick={() => {
                      setHasUserSelectedMobileDay(true)
                      setMobileSelectedIso(day.iso)
                    }}
                    className={cn(
                      'relative flex min-h-[44px] flex-col items-center justify-center rounded-lg border text-xs transition-colors',
                      active
                        ? 'border-[#1E439C] bg-[#1E439C] font-semibold text-white'
                        : day.isToday
                          ? 'border-[#8EA8E5] bg-[#E8EEFB] font-semibold text-[#1E439C]'
                          : day.isCurrentMonth
                            ? 'border-transparent bg-[#F4F6FA] text-[#111827] hover:border-[#E2E8F0]'
                            : 'border-transparent bg-transparent text-[#94A3B8]',
                    )}
                  >
                    <span>{day.dayNum}</span>

                    {dayLoans.length > 0 && (
                      <span className="mt-1 flex items-center gap-0.5">
                        <span
                          className={cn(
                            'h-1.5 w-1.5 rounded-full',
                            active
                              ? 'bg-white'
                              : hasOverdue
                                ? 'bg-[#DC2626]'
                                : hasToday
                                  ? 'bg-[#D97706]'
                                  : 'bg-[#1E439C]',
                          )}
                        />
                        {dayLoans.length > 1 && (
                          <span
                            className={cn(
                              'text-[9px] font-bold leading-none',
                              active ? 'text-white' : 'text-[#1E439C]',
                            )}
                          >
                            {dayLoans.length}
                          </span>
                        )}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>

            <div className="mt-4 space-y-2.5 border-t border-[#E2E8F0] pt-3">
              <p className="text-xs font-bold text-[#111827]">
                Jadwal {formatIndoFullDay(mobileSelectedIso)}
              </p>
              {mobileSelectedLoans.length === 0 ? (
                <p className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3 text-xs text-[#64748B]">
                  Tidak ada buku jatuh tempo pada tanggal ini.
                </p>
              ) : (
                mobileSelectedLoans.map(renderMobileLoanCard)
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {sortedDueDates.length === 0 ? (
              <p className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-6 text-center text-xs text-[#64748B]">
                Tidak ada jadwal jatuh tempo aktif saat ini.
              </p>
            ) : (
              sortedDueDates.map((iso) => {
                const dayLoans = loansByDate.get(iso) ?? []
                return (
                  <div key={iso} className="space-y-2">
                    <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-1.5">
                      <span className="text-xs font-bold text-[#111827]">
                        {formatIndoFullDay(iso)}
                      </span>
                      <span className="rounded-full bg-[#E8EEFB] px-2.5 py-0.5 text-[11px] font-semibold text-[#1E439C]">
                        {dayLoans.length} buku
                      </span>
                    </div>
                    <div className="space-y-2">{dayLoans.map(renderMobileLoanCard)}</div>
                  </div>
                )
              })
            )}
          </div>
        )}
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
