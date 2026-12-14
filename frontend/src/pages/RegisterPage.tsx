import { useState, type FormEvent } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { AuthLayout } from '@/components/AuthLayout'
import { useToast } from '@/context/ToastContext'
import { api } from '@/lib/api'

export function RegisterPage() {
  const { notify } = useToast()
  const navigate = useNavigate()

  const [nimNip, setNimNip] = useState('')
  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    if (password.length < 8) {
      setError('Kata sandi minimal 8 karakter.')
      return
    }
    if (password !== confirmPassword) {
      setError('Konfirmasi kata sandi tidak cocok.')
      return
    }

    setSubmitting(true)
    try {
      await api.auth.register({ nim_nip: nimNip, nama, email, password })
      notify('Pendaftaran berhasil. Silakan masuk.', undefined, 'success')
      navigate('/login')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Registrasi gagal.'
      setError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      heading="Daftar anggota perpustakaan"
      subtitle="Akses peminjaman buku, perpanjangan tenggat, dan riwayat sirkulasi."
    >
      <div className="mb-6">
        <h2 className="text-xl font-bold tracking-tight text-[#111827]">Buat akun anggota</h2>
        <p className="mt-1 text-xs text-[#64748B]">
          Lengkapi data identitas untuk mendaftar sebagai anggota perpustakaan.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
          >
            {error}
          </div>
        )}

        <div>
          <label htmlFor="reg-nim" className="mb-1.5 block text-xs font-medium text-[#111827]">
            NIM / NIP
          </label>
          <input
            id="reg-nim"
            type="text"
            required
            placeholder="231080200001"
            value={nimNip}
            onChange={(e) => setNimNip(e.target.value)}
            className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3.5 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#1E439C] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="reg-nama" className="mb-1.5 block text-xs font-medium text-[#111827]">
            Nama lengkap
          </label>
          <input
            id="reg-nama"
            type="text"
            required
            placeholder="Nama lengkap sesuai kartu identitas"
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3.5 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#1E439C] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="reg-email" className="mb-1.5 block text-xs font-medium text-[#111827]">
            Email
          </label>
          <input
            id="reg-email"
            type="email"
            required
            placeholder="nama@kampus.ac.id"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3.5 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#1E439C] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="reg-password" className="mb-1.5 block text-xs font-medium text-[#111827]">
            Kata sandi
          </label>
          <div className="relative">
            <input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              placeholder="Minimal 8 karakter"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white pl-3.5 pr-10 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#1E439C] focus:outline-none"
            />
            <button
              type="button"
              aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#64748B] hover:text-[#111827]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <p className="mt-1 text-[11px] text-[#64748B]">
            {password.length > 0 && password.length < 8
              ? `Minimal 8 karakter (${password.length}/8)`
              : 'Minimal 8 karakter'}
          </p>
        </div>

        <div>
          <label htmlFor="reg-confirm" className="mb-1.5 block text-xs font-medium text-[#111827]">
            Konfirmasi kata sandi
          </label>
          <div className="relative">
            <input
              id="reg-confirm"
              type={showConfirm ? 'text' : 'password'}
              required
              placeholder="Ulangi kata sandi"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white pl-3.5 pr-10 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#1E439C] focus:outline-none"
            />
            <button
              type="button"
              aria-label={showConfirm ? 'Sembunyikan konfirmasi' : 'Tampilkan konfirmasi'}
              onClick={() => setShowConfirm((prev) => !prev)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#64748B] hover:text-[#111827]"
            >
              {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-full bg-[#1E439C] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#17357D] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Mendaftarkan...' : 'Buat akun anggota'}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-[#64748B]">
        Sudah terdaftar?{' '}
        <Link to="/login" className="font-semibold text-[#1E439C] hover:underline">
          Masuk di sini
        </Link>
      </p>
    </AuthLayout>
  )
}
