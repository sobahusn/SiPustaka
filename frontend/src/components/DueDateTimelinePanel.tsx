import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { formatRupiah } from '@/lib/bookUtils'
import { cn } from '@/lib/utils'
import type { Loan } from '@/types'

interface TimelineDay {
  iso: string
  headerLabel: string
  fullLabel: string
  isToday: boolean
}

function toIsoDateLocal(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function buildTimelineDays(): TimelineDay[] {
  const shortDays = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
  const fullDays = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

  const base = new Date()
  base.setHours(0, 0, 0, 0)

  return Array.from({ length: 12 }).map((_, idx) => {
    const d = new Date(base)
    d.setDate(base.getDate() + idx)
    const dateStr = `${d.getDate()} ${months[d.getMonth()]}`
    const dayIdx = d.getDay()
    return {
      iso: toIsoDateLocal(d),
      headerLabel: idx === 0 ? `Hari ini • ${dateStr}` : `${shortDays[dayIdx]} • ${dateStr}`,
      fullLabel: `${fullDays[dayIdx]}, ${dateStr} ${d.getFullYear()}`,
      isToday: idx === 0,
    }
  })
}

function getDueStatusText(loan: Loan): { text: string; overdue: boolean } {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(loan.tanggal_jatuh_tempo)
  due.setHours(0, 0, 0, 0)
  const diff = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
  if (diff < 0) {
    const fine = loan.estimated_fine > 0 ? ` • Denda ${formatRupiah(loan.estimated_fine)}` : ''
    return { text: `Terlambat ${Math.abs(diff)} hari${fine}`, overdue: true }
  }
  if (diff === 0) return { text: 'Jatuh tempo hari ini', overdue: false }
  return { text: `${diff} hari lagi`, overdue: false }
}

interface DueDateTimelinePanelProps {
  activeLoans: Loan[]
  onReturn: (loanId: number) => void
  onExtend: (loanId: number) => void
}

export function DueDateTimelinePanel({
  activeLoans,
  onReturn,
  onExtend,
}: DueDateTimelinePanelProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const days = useMemo(() => buildTimelineDays(), [])
  const [onlyScheduled, setOnlyScheduled] = useState(false)

  const loansByDate = useMemo(() => {
    const map = new Map<string, Loan[]>()
    activeLoans.forEach((ln) => {
      const list = map.get(ln.tanggal_jatuh_tempo) ?? []
      list.push(ln)
      map.set(ln.tanggal_jatuh_tempo, list)
    })
    return map
  }, [activeLoans])

  const windowIsoSet = useMemo(() => new Set(days.map((d) => d.iso)), [days])
  const windowLoans = useMemo(
    () => activeLoans.filter((ln) => windowIsoSet.has(ln.tanggal_jatuh_tempo)),
    [activeLoans, windowIsoSet],
  )
  const overdueCount = useMemo(
    () => activeLoans.filter((ln) => ln.status === 'terlambat').length,
    [activeLoans],
  )

  const nearestScheduledIso = useMemo(() => {
    const firstBusy = days.find((d) => (loansByDate.get(d.iso)?.length ?? 0) > 0)
    return firstBusy?.iso ?? days[0].iso
  }, [days, loansByDate])

  const [selectedIso, setSelectedIso] = useState<string>(nearestScheduledIso)

  useEffect(() => {
    // Keep selection synced to nearest scheduled day if current selection becomes empty under filter
    if (!onlyScheduled) return
    if ((loansByDate.get(selectedIso)?.length ?? 0) === 0) {
      setSelectedIso(nearestScheduledIso)
    }
  }, [onlyScheduled, selectedIso, loansByDate, nearestScheduledIso])

  const visibleDays = useMemo(
    () => (onlyScheduled ? days.filter((d) => (loansByDate.get(d.iso)?.length ?? 0) > 0) : days),
    [onlyScheduled, days, loansByDate],
  )

  const selectedDay = days.find((d) => d.iso === selectedIso) ?? days[0]
  const selectedLoans = loansByDate.get(selectedDay.iso) ?? []

  const scrollTrack = (direction: -1 | 1) => {
    trackRef.current?.scrollBy({ left: direction * 360, behavior: 'smooth' })
  }

  return (
    <section className="mb-6 rounded-xl border border-[#E2E8F0] bg-white p-5">
      {/* Header Bar */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-base font-bold text-[#111827]">Jatuh tempo 12 hari ke depan</h2>
            {overdueCount > 0 && (
              <span className="rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[11px] font-semibold text-[#991B1B]">
                {overdueCount} terlambat
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[#64748B]">
            {windowLoans.length} buku jatuh tempo dalam 12 hari
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-[#E2E8F0] bg-[#F4F6FA] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setOnlyScheduled(false)}
              className={cn(
                'rounded-full px-3 py-1 font-medium transition-colors',
                !onlyScheduled
                  ? 'bg-[#1E439C] text-white'
                  : 'text-[#64748B] hover:text-[#111827]',
              )}
            >
              Semua hari
            </button>
            <button
              type="button"
              onClick={() => setOnlyScheduled(true)}
              className={cn(
                'rounded-full px-3 py-1 font-medium transition-colors',
                onlyScheduled
                  ? 'bg-[#1E439C] text-white'
                  : 'text-[#64748B] hover:text-[#111827]',
              )}
            >
              Hanya ada jadwal
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Geser jadwal ke kiri"
              onClick={() => scrollTrack(-1)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#111827] transition-colors hover:bg-[#F4F6FA]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Geser jadwal ke kanan"
              onClick={() => scrollTrack(1)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#111827] transition-colors hover:bg-[#F4F6FA]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Horizontal Spacious Day Track */}
      {visibleDays.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#E2E8F0] bg-[#F4F6FA] py-8 text-center text-xs text-[#64748B]">
          Tidak ada jadwal jatuh tempo dalam 12 hari ke depan.
        </div>
      ) : (
        <div
          ref={trackRef}
          className="grid auto-cols-[minmax(156px,1fr)] grid-flow-col gap-3 overflow-x-auto pb-2 sm:auto-cols-[minmax(176px,1fr)]"
        >
          {visibleDays.map((day) => {
            const dueLoans = loansByDate.get(day.iso) ?? []
            const isSelected = selectedDay.iso === day.iso
            return (
              <div
                key={day.iso}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedIso(day.iso)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    setSelectedIso(day.iso)
                  }
                }}
                className={cn(
                  'flex min-h-[164px] cursor-pointer flex-col rounded-xl border p-3 text-left transition-colors',
                  day.isToday ? 'bg-[#E8EEFB]/70' : 'bg-[#F4F6FA]',
                  isSelected
                    ? 'border-[#1E439C] ring-2 ring-[#1E439C]/20'
                    : 'border-[#E2E8F0] hover:border-[#8EA8E5]',
                )}
              >
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#111827]">{day.headerLabel}</span>
                  <span
                    className={cn(
                      'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold',
                      dueLoans.length > 0
                        ? 'bg-[#1E439C] text-white'
                        : 'bg-white text-[#64748B]',
                    )}
                  >
                    {dueLoans.length}
                  </span>
                </div>

                {dueLoans.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center text-[11px] text-[#94A3B8]">
                    Kosong
                  </div>
                ) : (
                  <div className="space-y-2">
                    {dueLoans.map((ln) => {
                      const isOverdue = ln.status === 'terlambat'
                      return (
                        <div
                          key={ln.id}
                          className={cn(
                            'rounded-lg border p-2.5',
                            isOverdue
                              ? 'border-[#FCA5A5] bg-[#FEF2F2]'
                              : 'border-[#8EA8E5] bg-[#DCE5F9]',
                          )}
                        >
                          <div className="line-clamp-2 text-xs font-semibold leading-snug text-[#111827]">
                            {ln.book_judul || 'Buku'}
                          </div>
                          <div
                            className={cn(
                              'mt-1 text-xs font-medium',
                              isOverdue ? 'text-[#991B1B]' : 'text-[#1E439C]',
                            )}
                          >
                            {ln.user_nama}
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-[#64748B]">
                            {ln.kode_transaksi}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Selected-Day Detail Panel */}
      <div className="mt-3 border-t border-[#E2E8F0] pt-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-[#111827]">
            Jadwal jatuh tempo: {selectedDay.fullLabel} • {selectedLoans.length} transaksi
          </h3>
        </div>

        {selectedLoans.length === 0 ? (
          <p className="rounded-lg bg-[#F4F6FA] px-4 py-3 text-xs text-[#64748B]">
            Tidak ada buku jatuh tempo pada tanggal ini.
          </p>
        ) : (
          <div className="divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] bg-[#F4F6FA]/50 px-4">
            {selectedLoans.map((ln) => {
              const statusInfo = getDueStatusText(ln)
              const canExtend = ln.extended_count === 0 && !statusInfo.overdue
              return (
                <div
                  key={ln.id}
                  className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#111827]">{ln.book_judul}</p>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      <span className="font-medium text-[#1E439C]">{ln.user_nama}</span>
                      {ln.user_nim_nip ? ` (${ln.user_nim_nip})` : ''} ·{' '}
                      <span className="font-mono">{ln.kode_transaksi}</span> ·{' '}
                      <span className={statusInfo.overdue ? 'font-semibold text-red-600' : ''}>
                        {statusInfo.text}
                      </span>
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {canExtend && (
                      <button
                        type="button"
                        onClick={() => onExtend(ln.id)}
                        className="rounded-full border border-[#8EA8E5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1E439C] transition-colors hover:bg-[#E8EEFB]"
                      >
                        Perpanjang +7 hari
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onReturn(ln.id)}
                      className="rounded-full bg-[#1E439C] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#17357D]"
                    >
                      Kembalikan
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
