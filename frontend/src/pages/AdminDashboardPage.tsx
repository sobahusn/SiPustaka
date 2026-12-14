import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AppShell } from "@/components/AppShell";
import { Button as MotionButton } from "@/components/motion/button/base";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/motion/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/context/ToastContext";
import { useCachedQuery } from "@/hooks/useCachedQuery";
import { api } from "@/lib/api";
import { formatRupiah, getShortBookTitle } from "@/lib/bookUtils";
import {
  applyLoanCreatedPatch,
  applyLoanReturnedPatch,
  CATEGORIES_TTL_MS,
  DEFAULT_TTL_MS,
  removeBookInCache,
  upsertBookInCache,
  upsertCategoryInCache,
  upsertLoanInCache,
  upsertReservationInCache,
  upsertUserInCache,
} from "@/lib/cache";
import { cn } from "@/lib/utils";
import type {
  Book,
  Category,
  Loan,
  PaginatedBooks,
  ReportSummary,
  Reservation,
  User,
} from "@/types";

interface BookFormState {
  isbn: string;
  judul: string;
  penulis: string;
  penerbit: string;
  tahun_terbit: number;
  lokasi_rak: string;
  stok_total: number;
  stok_tersedia: number;
  category_id: number;
}

function toIsoDateLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getTimelineDays(): { iso: string; label: string; isToday: boolean }[] {
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "Mei",
    "Jun",
    "Jul",
    "Agu",
    "Sep",
    "Okt",
    "Nov",
    "Des",
  ];
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  return Array.from({ length: 12 }).map((_, idx) => {
    const d = new Date(base);
    d.setDate(base.getDate() + idx);
    return {
      iso: toIsoDateLocal(d),
      label: idx === 0 ? "Hari ini" : `${d.getDate()} ${months[d.getMonth()]}`,
      isToday: idx === 0,
    };
  });
}

function getRemainingLabel(dueDateStr: string): {
  text: string;
  overdue: boolean;
} {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dueDateStr);
  due.setHours(0, 0, 0, 0);
  const diff = Math.round(
    (due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );
  if (diff < 0)
    return { text: `Terlambat ${Math.abs(diff)} hari`, overdue: true };
  if (diff === 0) return { text: "Hari ini", overdue: false };
  return { text: `${diff} hari lagi`, overdue: false };
}

export function AdminDashboardPage() {
  const { notify } = useToast();
  const reduce = useReducedMotion() ?? false;

  const [searchQuery, setSearchQuery] = useState("");
  const [manageTab, setManageTab] = useState("booking");

  const { data: summary } = useCachedQuery<ReportSummary>(
    "reports:summary",
    () => api.reports.summary(),
    DEFAULT_TTL_MS,
  );
  const { data: booksPage } = useCachedQuery<PaginatedBooks>(
    "books:all",
    () => api.books.list({ limit: 100 }),
    DEFAULT_TTL_MS,
  );
  const { data: categoriesData } = useCachedQuery<Category[]>(
    "categories:all",
    () => api.categories.list(),
    CATEGORIES_TTL_MS,
  );
  const { data: membersData } = useCachedQuery<User[]>(
    "users:members",
    () => api.users.list({ role: "member" }),
    DEFAULT_TTL_MS,
  );
  const { data: loansData } = useCachedQuery<Loan[]>(
    "loans:all",
    () => api.loans.list(),
    DEFAULT_TTL_MS,
  );
  const { data: reservationsData } = useCachedQuery<Reservation[]>(
    "reservations:all",
    () => api.reservations.list(),
    DEFAULT_TTL_MS,
  );

  const books = useMemo(() => booksPage?.items ?? [], [booksPage?.items]);
  const categories = categoriesData ?? [];
  const members = membersData ?? [];
  const loans = useMemo(() => loansData ?? [], [loansData]);
  const reservations = useMemo(
    () => reservationsData ?? [],
    [reservationsData],
  );

  const [loanUserId, setLoanUserId] = useState("");
  const [loanBookId, setLoanBookId] = useState("");

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [bookForm, setBookForm] = useState<BookFormState>({
    isbn: "",
    judul: "",
    penulis: "",
    penerbit: "",
    tahun_terbit: 2024,
    lokasi_rak: "RAK-A1",
    stok_total: 1,
    stok_tersedia: 1,
    category_id: 1,
  });
  const [newCategoryName, setNewCategoryName] = useState("");

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  const timelineDays = useMemo(() => getTimelineDays(), []);
  const q = searchQuery.trim().toLowerCase();

  const activeLoans = useMemo(
    () =>
      loans.filter((l) => {
        if (l.status === "dikembalikan") return false;
        if (!q) return true;
        return (
          (l.book_judul?.toLowerCase().includes(q) ?? false) ||
          (l.user_nama?.toLowerCase().includes(q) ?? false) ||
          l.kode_transaksi.toLowerCase().includes(q)
        );
      }),
    [loans, q],
  );

  const returnedLoans = useMemo(
    () => loans.filter((l) => l.status === "dikembalikan").slice(0, 5),
    [loans],
  );

  const filteredBooks = useMemo(() => {
    if (!q) return books;
    return books.filter(
      (b) =>
        b.judul.toLowerCase().includes(q) ||
        b.penulis.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q),
    );
  }, [books, q]);

  const pendingReservations = useMemo(
    () => reservations.filter((r) => r.status === "menunggu"),
    [reservations],
  );

  const handleCreateLoan = async (e: FormEvent) => {
    e.preventDefault();
    if (!loanUserId || !loanBookId) return;
    try {
      const res = await api.loans.create({
        user_id: Number(loanUserId),
        book_id: Number(loanBookId),
      });
      applyLoanCreatedPatch(res);
      notify(
        "Peminjaman dicatat",
        "Transaksi peminjaman baru berhasil dibuat.",
        "success",
      );
      setLoanUserId("");
      setLoanBookId("");
    } catch (err) {
      notify(
        "Gagal mencatat peminjaman",
        err instanceof Error ? err.message : undefined,
        "error",
      );
    }
  };

  const handleReturnBook = async (loanId: number) => {
    try {
      const res = await api.loans.returnBook(loanId);
      applyLoanReturnedPatch(res);
      const msg =
        res.loan.denda > 0
          ? `Buku dikembalikan dengan denda ${formatRupiah(res.loan.denda)}.`
          : "Buku dikembalikan tepat waktu tanpa denda.";
      notify("Pengembalian diproses", msg, "success");
    } catch (err) {
      notify(
        "Gagal memproses pengembalian",
        err instanceof Error ? err.message : undefined,
        "error",
      );
    }
  };

  const handlePayFine = async (loanId: number) => {
    try {
      const res = await api.loans.payFine(loanId);
      upsertLoanInCache(res.loan);
      notify("Denda lunas", "Status pembayaran denda diperbarui.", "success");
    } catch (err) {
      notify(
        "Gagal melunasi denda",
        err instanceof Error ? err.message : undefined,
        "error",
      );
    }
  };

  const handleApproveReservation = async (resId: number) => {
    try {
      const res = await api.reservations.approve(resId);
      applyLoanCreatedPatch(res);
      notify(
        "Booking disetujui",
        "Reservasi dikonversi menjadi peminjaman aktif.",
        "success",
      );
    } catch (err) {
      notify(
        "Gagal menyetujui booking",
        err instanceof Error ? err.message : undefined,
        "error",
      );
    }
  };

  const handleCancelReservation = async (resId: number) => {
    try {
      const res = await api.reservations.cancel(resId);
      upsertReservationInCache(res.reservation);
      notify("Booking dibatalkan", "Reservasi berhasil dibatalkan.", "info");
    } catch (err) {
      notify(
        "Gagal membatalkan booking",
        err instanceof Error ? err.message : undefined,
        "error",
      );
    }
  };

  const openAddBook = () => {
    setEditingBook(null);
    setBookForm({
      isbn: "",
      judul: "",
      penulis: "",
      penerbit: "",
      tahun_terbit: new Date().getFullYear(),
      lokasi_rak: "RAK-A1",
      stok_total: 3,
      stok_tersedia: 3,
      category_id: categories[0]?.id ?? 1,
    });
    setDrawerOpen(true);
  };

  const openEditBook = (book: Book) => {
    setEditingBook(book);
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
    });
    setDrawerOpen(true);
  };

  const handleSaveBook = async (e: FormEvent) => {
    e.preventDefault();
    try {
      if (editingBook) {
        const res = await api.books.update(editingBook.id, bookForm);
        upsertBookInCache(res.book);
        notify(
          "Buku diperbarui",
          `"${bookForm.judul}" berhasil diperbarui.`,
          "success",
        );
      } else {
        const res = await api.books.create(bookForm);
        upsertBookInCache(res.book);
        notify(
          "Buku ditambahkan",
          `"${bookForm.judul}" ditambahkan ke katalog.`,
          "success",
        );
      }
      setDrawerOpen(false);
    } catch (err) {
      notify(
        "Gagal menyimpan buku",
        err instanceof Error ? err.message : undefined,
        "error",
      );
    }
  };

  const handleDeleteBook = async (book: Book) => {
    try {
      const res = await api.books.delete(book.id);
      removeBookInCache(res.deleted_id);
      notify("Buku dihapus", `"${book.judul}" telah dihapus.`, "info");
    } catch (err) {
      notify(
        "Gagal menghapus buku",
        err instanceof Error ? err.message : undefined,
        "error",
      );
    }
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    try {
      const created = await api.categories.create({
        nama_kategori: newCategoryName.trim(),
      });
      upsertCategoryInCache(created);
      notify(
        "Kategori ditambahkan",
        `Kategori "${newCategoryName}" berhasil dibuat.`,
        "success",
      );
      setNewCategoryName("");
    } catch (err) {
      notify(
        "Gagal menambah kategori",
        err instanceof Error ? err.message : undefined,
        "error",
      );
    }
  };

  const handleToggleMember = async (member: User) => {
    try {
      const res = await api.users.toggleStatus(member.id);
      upsertUserInCache(res.user);
      notify(
        "Status anggota diperbarui",
        `${res.user.nama} kini ${res.user.is_active ? "Aktif" : "Ditangguhkan"}.`,
        "info",
      );
    } catch (err) {
      notify(
        "Gagal mengubah status",
        err instanceof Error ? err.message : undefined,
        "error",
      );
    }
  };

  const handleExportCsv = async () => {
    try {
      await api.reports.exportCsv();
      notify(
        "Ekspor CSV berhasil",
        "Laporan sirkulasi berhasil diunduh.",
        "success",
      );
    } catch (err) {
      notify(
        "Gagal ekspor CSV",
        err instanceof Error ? err.message : undefined,
        "error",
      );
    }
  };

  return (
    <AppShell>
      {/* Header + Search */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
          Meja pustakawan
        </h1>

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

      {/* 5 Solid Cobalt KPI Cards */}
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="rounded-xl bg-[#1E439C] px-5 py-4 text-white">
          <div className="text-2xl font-bold">
            {summary?.active_loans ?? "-"}
          </div>
          <div className="mt-0.5 text-xs text-[#DCE5F9]">pinjaman aktif</div>
        </div>
        <div className="rounded-xl bg-[#1E439C] px-5 py-4 text-white">
          <div className="text-2xl font-bold">
            {summary?.overdue_loans ?? "-"}
          </div>
          <div className="mt-0.5 text-xs text-[#DCE5F9]">terlambat</div>
        </div>
        <div className="rounded-xl bg-[#1E439C] px-5 py-4 text-white">
          <div className="text-2xl font-bold">
            {summary?.pending_reservations ?? "-"}
          </div>
          <div className="mt-0.5 text-xs text-[#DCE5F9]">booking menunggu</div>
        </div>
        <div className="rounded-xl bg-[#1E439C] px-5 py-4 text-white">
          <div className="text-2xl font-bold">
            {summary ? formatRupiah(summary.total_fines_unpaid) : "-"}
          </div>
          <div className="mt-0.5 text-xs text-[#DCE5F9]">denda belum lunas</div>
        </div>
        <div className="col-span-2 rounded-xl bg-[#1E439C] px-5 py-4 text-white lg:col-span-1">
          <div className="text-2xl font-bold">
            {summary
              ? `${summary.active_members}/${summary.total_members}`
              : "-"}
          </div>
          <div className="mt-0.5 text-xs text-[#DCE5F9]">anggota aktif</div>
        </div>
      </div>

      {/* 12-Day Due-Date Timeline */}
      <section className="mb-6 rounded-xl border border-[#E2E8F0] bg-white p-5">
        <h2 className="mb-4 text-sm font-bold text-[#111827]">
          Jatuh tempo 12 hari ke depan
        </h2>

        <div className="overflow-x-auto">
          <div className="grid min-w-230 grid-cols-12 gap-2">
            {timelineDays.map((day) => {
              const dueLoans = activeLoans.filter(
                (l) => l.tanggal_jatuh_tempo === day.iso,
              );
              return (
                <div
                  key={day.iso}
                  className={cn(
                    "min-h-37 rounded-lg p-2",
                    day.isToday ? "bg-[#E8EEFB]" : "bg-[#F4F6FA]",
                  )}
                >
                  <div className="mb-2 text-[11px] font-semibold text-[#111827]">
                    {day.label}
                  </div>
                  <div className="space-y-1.5">
                    {dueLoans.map((ln) => {
                      const isOverdue = ln.status === "terlambat";
                      return (
                        <div
                          key={ln.id}
                          className={cn(
                            "rounded-md p-1.5 text-[10px] leading-tight",
                            isOverdue
                              ? "bg-[#FEE2E2] text-[#991B1B]"
                              : "bg-[#B5C7F2] text-[#111827]",
                          )}
                        >
                          <div className="font-bold">
                            {ln.book_judul
                              ? getShortBookTitle(ln.book_judul)
                              : "Buku"}
                          </div>
                          <div className="mt-0.5 truncate text-[10px] opacity-85">
                            {ln.user_nama}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Middle 2-Column Action Area */}
      <div className="mb-6 grid gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 lg:col-span-2">
          <h2 className="mb-4 text-sm font-bold text-[#111827]">
            Pinjaman aktif
          </h2>

          {activeLoans.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#64748B]">
              Tidak ada pinjaman aktif saat ini.
            </p>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {activeLoans.map((ln) => {
                const rem = getRemainingLabel(ln.tanggal_jatuh_tempo);
                return (
                  <div
                    key={ln.id}
                    className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#111827]">
                        {ln.book_judul
                          ? getShortBookTitle(ln.book_judul)
                          : ln.book_judul}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {ln.user_nama} · {ln.kode_transaksi}
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <span
                        className={cn(
                          "text-xs font-medium",
                          rem.overdue ? "text-red-600" : "text-[#64748B]",
                        )}
                      >
                        {rem.text}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleReturnBook(ln.id)}
                        className="rounded-full bg-[#1E439C] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#17357D]"
                      >
                        Kembalikan
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <h2 className="mb-4 text-sm font-bold text-[#111827]">
            Pinjamkan buku
          </h2>

          <form onSubmit={handleCreateLoan} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#111827]">
                Anggota
              </label>
              <select
                required
                value={loanUserId}
                onChange={(e) => setLoanUserId(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs text-[#111827] focus:border-[#1E439C] focus:outline-none"
              >
                <option value="">Pilih anggota</option>
                {members
                  .filter((m) => m.is_active)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nama} ({m.nim_nip})
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#111827]">
                Buku
              </label>
              <select
                required
                value={loanBookId}
                onChange={(e) => setLoanBookId(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs text-[#111827] focus:border-[#1E439C] focus:outline-none"
              >
                <option value="">Pilih buku tersedia</option>
                {books
                  .filter((b) => b.stok_tersedia > 0)
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {getShortBookTitle(b.judul)} ({b.stok_tersedia}/
                      {b.stok_total})
                    </option>
                  ))}
              </select>
            </div>

            <button
              type="submit"
              className="mt-2 w-full rounded-full bg-[#2554C7] py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E439C]"
            >
              Proses peminjaman
            </button>
          </form>
        </section>
      </div>

      {/* Bottom 2-Column Inventory & Quota Summary */}
      <div className="mb-6 grid gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 lg:col-span-2">
          <h2 className="mb-4 text-sm font-bold text-[#111827]">
            Ketersediaan per judul
          </h2>

          <div className="space-y-2.5">
            {filteredBooks.map((book) => {
              const avail = book.stok_tersedia;
              const borrowed = Math.max(
                0,
                book.stok_total - book.stok_tersedia,
              );
              return (
                <div
                  key={book.id}
                  className="grid grid-cols-12 items-center gap-3 text-xs"
                >
                  <span className="col-span-5 truncate font-medium text-[#111827] sm:col-span-4">
                    {getShortBookTitle(book.judul)}
                  </span>
                  <div className="col-span-5 flex flex-wrap items-center gap-1 sm:col-span-6">
                    {Array.from({ length: avail }).map((_, i) => (
                      <span
                        key={`a-${i}`}
                        className="h-3.5 w-5 rounded-[3px] bg-[#2554C7]"
                      />
                    ))}
                    {Array.from({ length: borrowed }).map((_, i) => (
                      <span
                        key={`b-${i}`}
                        className="h-3.5 w-5 rounded-[3px] bg-[#B5C7F2]"
                      />
                    ))}
                  </div>
                  <span className="col-span-2 text-right font-medium text-[#64748B]">
                    {book.stok_tersedia}/{book.stok_total}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="space-y-5 rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div>
            <h2 className="mb-2.5 text-sm font-bold text-[#111827]">
              Jatah anggota
            </h2>
            <div className="space-y-1.5 text-xs text-[#111827]">
              {members.map((m) => {
                const count = loans.filter(
                  (l) => l.user_id === m.id && l.status !== "dikembalikan",
                ).length;
                return (
                  <p key={m.id}>
                    {m.nama}: <span className="font-bold">{count} dari 3</span>
                  </p>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[#E2E8F0] pt-4">
            <h2 className="mb-2.5 text-sm font-bold text-[#111827]">
              Sudah kembali
            </h2>
            {returnedLoans.length === 0 ? (
              <p className="text-xs text-[#64748B]">Belum ada pengembalian.</p>
            ) : (
              <div className="space-y-2.5 text-xs">
                {returnedLoans.map((ln) => (
                  <div
                    key={ln.id}
                    className="flex items-start justify-between gap-2"
                  >
                    <div>
                      <p className="font-semibold text-[#111827]">
                        {ln.book_judul
                          ? getShortBookTitle(ln.book_judul)
                          : ln.book_judul}
                        , {ln.user_nama}
                      </p>
                      <p className="text-[#64748B]">
                        {ln.denda > 0
                          ? `Denda ${formatRupiah(ln.denda)}, ${ln.is_fine_paid ? "lunas" : "belum lunas"}`
                          : "Tanpa denda"}
                      </p>
                    </div>
                    {ln.denda > 0 && !ln.is_fine_paid && (
                      <button
                        type="button"
                        onClick={() => handlePayFine(ln.id)}
                        className="shrink-0 rounded-full bg-[#1E439C] px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-[#17357D]"
                      >
                        Lunasi
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Management Tabs: Booking, Katalog/Drawer, Anggota, Export CSV */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-bold text-[#111827]">
            Pengelolaan & Laporan
          </h2>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 self-start rounded-full border border-[#E2E8F0] bg-white px-4 py-1.5 text-xs font-semibold text-[#1E439C] hover:bg-[#F4F6FA]"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>

        <Tabs
          value={manageTab}
          onValueChange={setManageTab}
          variant="underline"
        >
          <TabsList>
            <TabsTrigger value="booking">
              Booking masuk ({pendingReservations.length})
            </TabsTrigger>
            <TabsTrigger value="katalog">Kelola buku & kategori</TabsTrigger>
            <TabsTrigger value="anggota">Kelola anggota</TabsTrigger>
          </TabsList>

          <TabsContent value="booking">
            {pendingReservations.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#64748B]">
                Tidak ada booking menunggu persetujuan.
              </p>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {pendingReservations.map((res) => (
                  <div
                    key={res.id}
                    className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#111827]">
                        {res.book_judul}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {res.user_nama} ({res.user_nim_nip}) ·{" "}
                        {new Date(res.tanggal_booking).toLocaleDateString(
                          "id-ID",
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCancelReservation(res.id)}
                        className="rounded-full border border-[#E2E8F0] px-3 py-1 text-xs font-medium text-[#64748B] hover:bg-[#F4F6FA]"
                      >
                        Batalkan
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApproveReservation(res.id)}
                        className="rounded-full bg-[#1E439C] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#17357D]"
                      >
                        Setujui ke peminjaman
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="katalog" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <form
                onSubmit={handleAddCategory}
                className="flex items-center gap-2"
              >
                <Input
                  placeholder="Tambah kategori baru..."
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  className="h-9 w-56 text-xs"
                />
                <Button type="submit" variant="outline" size="sm">
                  Tambah kategori
                </Button>
              </form>

              <button
                type="button"
                onClick={openAddBook}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#1E439C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#17357D]"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah buku
              </button>
            </div>

            <div className="divide-y divide-[#E2E8F0]">
              {filteredBooks.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-xs font-bold text-[#111827]">
                      {b.judul}
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      {b.isbn} · {b.category_name} · Rak {b.lokasi_rak} · Stok{" "}
                      {b.stok_tersedia}/{b.stok_total}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => openEditBook(b)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="text-red-600 hover:text-red-700"
                      onClick={() => handleDeleteBook(b)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="anggota">
            <div className="divide-y divide-[#E2E8F0]">
              {members.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#111827]">
                      {m.nama}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {m.nim_nip} · {m.email}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={m.is_active ? "default" : "destructive"}>
                      {m.is_active ? "Aktif" : "Ditangguhkan"}
                    </Badge>
                    <button
                      type="button"
                      onClick={() => handleToggleMember(m)}
                      className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] px-3 py-1 text-xs font-medium text-[#111827] hover:bg-[#F4F6FA]"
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
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </section>

      {/* Add / Edit Book Modal (120ms near-instant flat transition) */}
      <AnimatePresence>
        {drawerOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editingBook ? "Edit data buku" : "Tambah buku baru"}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduce ? 0 : 0.12 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-black/45"
            />
            <motion.div
              initial={reduce ? { opacity: 1 } : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
              transition={{ duration: reduce ? 0 : 0.12, ease: "easeOut" }}
              className="relative z-10 max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white p-6 text-[#111827]"
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-bold">
                  {editingBook ? "Edit data buku" : "Tambah buku baru"}
                </h2>
                <button
                  type="button"
                  aria-label="Tutup"
                  onClick={() => setDrawerOpen(false)}
                  className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F4F6FA] hover:text-[#111827]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveBook} className="space-y-3">
                <div>
                  <label className="text-xs font-medium">ISBN</label>
                  <Input
                    required
                    value={bookForm.isbn}
                    onChange={(e) =>
                      setBookForm({ ...bookForm, isbn: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="text-xs font-medium">Judul buku</label>
                  <Input
                    required
                    value={bookForm.judul}
                    onChange={(e) =>
                      setBookForm({ ...bookForm, judul: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="text-xs font-medium">Penulis</label>
                  <Input
                    required
                    value={bookForm.penulis}
                    onChange={(e) =>
                      setBookForm({ ...bookForm, penulis: e.target.value })
                    }
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-medium">Penerbit</label>
                    <Input
                      required
                      value={bookForm.penerbit}
                      onChange={(e) =>
                        setBookForm({ ...bookForm, penerbit: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium">Tahun terbit</label>
                    <Input
                      type="number"
                      required
                      value={bookForm.tahun_terbit}
                      onChange={(e) =>
                        setBookForm({
                          ...bookForm,
                          tahun_terbit: Number(e.target.value),
                        })
                      }
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-medium">Lokasi rak</label>
                    <Input
                      required
                      value={bookForm.lokasi_rak}
                      onChange={(e) =>
                        setBookForm({ ...bookForm, lokasi_rak: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium">Kategori</label>
                    <select
                      value={bookForm.category_id}
                      onChange={(e) =>
                        setBookForm({
                          ...bookForm,
                          category_id: Number(e.target.value),
                        })
                      }
                      className="h-9 w-full rounded-md border border-[#E2E8F0] bg-white px-3 text-xs"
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
                    <label className="text-xs font-medium">Stok total</label>
                    <Input
                      type="number"
                      min={0}
                      required
                      value={bookForm.stok_total}
                      onChange={(e) =>
                        setBookForm({
                          ...bookForm,
                          stok_total: Number(e.target.value),
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium">Stok tersedia</label>
                    <Input
                      type="number"
                      min={0}
                      required
                      value={bookForm.stok_tersedia}
                      onChange={(e) =>
                        setBookForm({
                          ...bookForm,
                          stok_tersedia: Number(e.target.value),
                        })
                      }
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-4">
                  <MotionButton
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setDrawerOpen(false)}
                  >
                    Batal
                  </MotionButton>
                  <MotionButton
                    type="submit"
                    size="sm"
                    className="bg-[#1E439C] text-white hover:bg-[#17357D]"
                  >
                    Simpan buku
                  </MotionButton>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </AppShell>
  );
}
