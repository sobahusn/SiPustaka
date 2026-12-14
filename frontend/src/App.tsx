import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import { AuthProvider } from '@/context/AuthContext'
import { ToastProvider } from '@/context/ToastContext'
import { HomePage } from '@/pages/HomePage'
import { LoginPage } from '@/pages/LoginPage'
import { RegisterPage } from '@/pages/RegisterPage'

const KatalogPage = lazy(() =>
  import('@/pages/KatalogPage').then((m) => ({ default: m.KatalogPage })),
)
const RiwayatPage = lazy(() =>
  import('@/pages/RiwayatPage').then((m) => ({ default: m.RiwayatPage })),
)
const AdminDashboardPage = lazy(() =>
  import('@/pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })),
)

function PageFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F4F6FA] text-xs text-[#64748B]">
      Memuat halaman...
    </div>
  )
}

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              <Route element={<ProtectedRoute allowedRoles={['member', 'admin']} />}>
                <Route path="/katalog" element={<KatalogPage />} />
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['member']} />}>
                <Route path="/riwayat" element={<RiwayatPage />} />
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                <Route path="/admin" element={<AdminDashboardPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}

export default App
