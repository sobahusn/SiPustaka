import { useEffect } from "react";
import { X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

interface PanduanPinjamModalProps {
  open: boolean;
  onClose: () => void;
}

export function PanduanPinjamModal({ open, onClose }: PanduanPinjamModalProps) {
  const reduce = useReducedMotion() ?? false;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="panduan-pinjam-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.14 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45"
          />

          <motion.div
            initial={reduce ? { opacity: 1 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
            transition={{
              duration: reduce ? 0 : 0.14,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="relative z-10 max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white text-[#111827] scrollbar-none [&::-webkit-scrollbar]:hidden"
          >
            <div className="flex items-center justify-between bg-[#1E439C] px-6 py-4 text-white">
              <div>
                <h2 id="panduan-pinjam-title" className="text-base font-bold">
                  Panduan Pinjam Lengkap
                </h2>
                <p className="text-xs text-[#DCE5F9]">
                  Ketentuan layanan sirkulasi dan booking koleksi SiPustaka
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup panduan pinjam"
                onClick={onClose}
                className="rounded-lg p-1.5 text-[#DCE5F9] transition-colors hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5 p-5 text-xs leading-relaxed text-[#111827]">
              <section className="rounded-lg border border-[#E2E8F0] bg-[#F4F6FA] p-3">
                <h3 className="font-bold text-[#1E439C]">
                  1. Syarat Keanggotaan
                </h3>
                <p className="mt-1 text-[#475569]">
                  Wajib terdaftar sebagai mahasiswa, dosen, atau staf aktif
                  menggunakan NIM/NIP dan memiliki status akun Aktif.
                </p>
              </section>

              <section className="rounded-lg border border-[#E2E8F0] bg-[#F4F6FA] p-3">
                <h3 className="font-bold text-[#1E439C]">
                  2. Batas dan Durasi Peminjaman
                </h3>
                <p className="mt-1 text-[#475569]">
                  Maksimal <strong>3 judul buku</strong> aktif dalam waktu
                  bersamaan dengan masa pinjam <strong>7 hari kalender</strong>.
                </p>
              </section>

              <section className="rounded-lg border border-[#E2E8F0] bg-[#F4F6FA] p-3">
                <h3 className="font-bold text-[#1E439C]">
                  3. Prosedur Peminjaman dan Booking
                </h3>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-[#475569]">
                  <li>
                    Cari buku melalui katalog publik (<code>/</code>) atau rak
                    interaktif (<code>/katalog</code>).
                  </li>
                  <li>
                    Lakukan <strong>Booking buku</strong> secara daring (berlaku
                    1x24 jam) atau langsung ajukan peminjaman di meja
                    pustakawan.
                  </li>
                </ul>
              </section>

              <section className="rounded-lg border border-[#E2E8F0] bg-[#F4F6FA] p-3">
                <h3 className="font-bold text-[#1E439C]">
                  4. Perpanjangan Tenggat Waktu
                </h3>
                <p className="mt-1 text-[#475569]">
                  Peminjaman dapat diperpanjang{" "}
                  <strong>1 kali (+7 hari)</strong> melalui menu{" "}
                  <em>Riwayat saya</em> sebelum melewati tanggal jatuh tempo dan
                  selama buku tidak sedang dibooking anggota lain.
                </p>
              </section>

              <section className="rounded-lg border border-[#E2E8F0] bg-[#F4F6FA] p-3">
                <h3 className="font-bold text-[#1E439C]">
                  5. Pengembalian dan Sanksi Keterlambatan
                </h3>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-[#475569]">
                  <li>
                    Buku dikembalikan langsung ke meja pustakawan untuk
                    verifikasi fisik dan pembaruan stok.
                  </li>
                  <li>
                    Keterlambatan pengembalian dikenakan denda{" "}
                    <strong>Rp 2.000 per buku per hari</strong>. Akun dengan
                    denda belum lunas dapat dinonaktifkan sementara hingga
                    pelunasan dikonfirmasi pustakawan.
                  </li>
                </ul>
              </section>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full bg-[#1E439C] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#17357D]"
                >
                  Mengerti
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
