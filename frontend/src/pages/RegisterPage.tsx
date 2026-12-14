import { useState, type FormEvent } from 'react'
import { BookOpen } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useToast } from '@/context/ToastContext'
import { api } from '@/lib/api'

export function RegisterPage() {
  const { notify } = useToast()
  const navigate = useNavigate()

  const [nimNip, setNimNip] = useState('')
  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (password.length < 8) {
      setError('Password minimal harus 8 karakter.')
      return
    }
    setSubmitting(true)
    try {
      await api.auth.register({ nim_nip: nimNip, nama, email, password })
      notify('Registrasi Berhasil', 'Silakan login dengan akun baru Anda.', 'success')
      navigate('/login')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Registrasi gagal.'
      setError(msg)
      notify('Registrasi Gagal', msg, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted/40 px-4 py-10">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow">
          <BookOpen className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">SiPustaka</h1>
          <p className="text-xs text-muted-foreground">Pendaftaran Anggota Perpustakaan</p>
        </div>
      </div>

      <Card className="w-full max-w-md shadow-sm">
        <CardHeader>
          <CardTitle className="text-xl">Daftar Akun Anggota</CardTitle>
          <CardDescription>Lengkapi data identitas mahasiswa atau dosen Anda.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="nim_nip" className="text-sm font-medium">
                NIM / NIP
              </label>
              <Input
                id="nim_nip"
                required
                placeholder="Contoh: 240511099"
                value={nimNip}
                onChange={(e) => setNimNip(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="nama" className="text-sm font-medium">
                Nama Lengkap
              </label>
              <Input
                id="nama"
                required
                placeholder="Nama lengkap sesuai KTM"
                value={nama}
                onChange={(e) => setNama(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-email" className="text-sm font-medium">
                Email
              </label>
              <Input
                id="reg-email"
                type="email"
                required
                placeholder="nama@mahasiswa.ac.id"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-password" className="text-sm font-medium">
                Password (min. 8 karakter)
              </label>
              <Input
                id="reg-password"
                type="password"
                required
                minLength={8}
                placeholder="Minimal 8 karakter"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? 'Mendaftarkan...' : 'Daftar Akun'}
            </Button>
          </form>

          <p className="mt-4 text-center text-sm text-muted-foreground">
            Sudah memiliki akun?{' '}
            <Link to="/login" className="font-medium text-primary hover:underline">
              Masuk di sini
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
