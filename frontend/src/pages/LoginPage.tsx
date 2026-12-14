import { useState, type FormEvent } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AuthLayout } from '@/components/AuthLayout'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'

export function LoginPage() {
  const { login } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const user = await login(email, password)
      notify('Login berhasil', `Selamat datang, ${user.nama}`, 'success')
      // Preserve OPAC redirect target (e.g. /login?redirect=/katalog) when valid
      const redirect = searchParams.get('redirect')
      if (redirect && redirect.startsWith('/')) {
        navigate(redirect, { replace: true })
      } else {
        navigate(user.role === 'admin' ? '/admin' : '/katalog', { replace: true })
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk.'
      setError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  const fillDemo = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail)
    setPassword(demoPassword)
    setError(null)
  }

  return (
    <AuthLayout
      heading="Masuk ke SiPustaka"
      subtitle="Akses peminjaman buku, perpanjangan tenggat, dan riwayat sirkulasi."
    >
      <div className="mb-6">
        <h2 className="text-xl font-bold tracking-tight text-[#111827]">Masuk ke akun</h2>
        <p className="mt-1 text-xs text-[#64748B]">
          Gunakan email dan kata sandi anggota atau pustakawan.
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
          <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-[#111827]">
            Email
          </label>
          <input
            id="login-email"
            type="email"
            required
            placeholder="nama@kampus.ac.id"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3.5 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#1E439C] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="mb-1.5 block text-xs font-medium text-[#111827]"
          >
            Kata sandi
          </label>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              required
              placeholder="Masukkan kata sandi"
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
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-full bg-[#1E439C] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#17357D] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Memproses...' : 'Masuk'}
        </button>
      </form>

      <div className="mt-5 rounded-lg border border-[#E2E8F0] bg-[#F4F6FA] p-3.5">
        <p className="mb-2.5 text-xs font-semibold text-[#111827]">Akun demo uji coba</p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => fillDemo('admin@sipustaka.ac.id', 'Admin123!')}
            className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#111827] transition-colors hover:border-[#1E439C] hover:text-[#1E439C]"
          >
            Admin Pustakawan
          </button>
          <button
            type="button"
            onClick={() => fillDemo('siti@mahasiswa.ac.id', 'Member123!')}
            className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#111827] transition-colors hover:border-[#1E439C] hover:text-[#1E439C]"
          >
            Anggota
          </button>
        </div>
      </div>

      <p className="mt-5 text-center text-xs text-[#64748B]">
        Belum punya akun anggota?{' '}
        <Link to="/register" className="font-semibold text-[#1E439C] hover:underline">
          Daftar sekarang
        </Link>
      </p>
    </AuthLayout>
  )
}
