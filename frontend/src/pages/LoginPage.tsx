import { useState, type FormEvent } from 'react'
import { Lock, Mail } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'

export function LoginPage() {
  const { login } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const user = await login(email, password)
      notify('Login berhasil', `Selamat datang, ${user.nama}`, 'success')
      const redirect = searchParams.get('redirect')
      if (redirect && redirect.startsWith('/')) {
        navigate(redirect, { replace: true })
      } else {
        navigate(user.role === 'admin' ? '/admin' : '/katalog', { replace: true })
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk.'
      setError(msg)
      notify('Login Gagal', msg, 'error')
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
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F6FA] px-4 py-10">
      <Link to="/" className="mb-6 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-[#1E439C]">SiPustaka</h1>
        <p className="text-xs text-[#64748B]">Sistem Informasi Manajemen Perpustakaan</p>
      </Link>

      <Card className="w-full max-w-md border-[#E2E8F0] bg-white shadow-none">
        <CardHeader>
          <CardTitle className="text-xl">Masuk ke Akun</CardTitle>
          <CardDescription>
            Gunakan email dan password terdaftar untuk mengakses portal perpustakaan.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="email" className="text-sm font-medium text-foreground">
                Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  required
                  placeholder="nama@kampus.ac.id"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="password" className="text-sm font-medium text-foreground">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  required
                  placeholder="Minimal 8 karakter"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? 'Memproses...' : 'Masuk'}
            </Button>
          </form>

          <div className="mt-5 rounded-lg border border-border bg-muted/40 p-3">
            <p className="mb-2 text-xs font-semibold text-muted-foreground">
              Akun Demo UAS (Klik untuk isi cepat):
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fillDemo('admin@sipustaka.ac.id', 'Admin123!')}
              >
                Admin / Pustakawan
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fillDemo('budi@mahasiswa.ac.id', 'Member123!')}
              >
                Anggota (Budi)
              </Button>
            </div>
          </div>

          <p className="mt-4 text-center text-sm text-muted-foreground">
            Belum punya akun anggota?{' '}
            <Link to="/register" className="font-medium text-primary hover:underline">
              Daftar sekarang
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
