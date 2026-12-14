import { useState, type ReactNode } from 'react'
import { LogOut, Menu } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Drawer } from '@/components/motion/drawer'
import { useAuth } from '@/context/AuthContext'
import { cn } from '@/lib/utils'

interface NavItem {
  to: string
  label: string
  visible: boolean
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const navItems: NavItem[] = [
    { to: '/', label: 'Beranda', visible: true },
    { to: '/katalog', label: 'Rak buku', visible: true },
    { to: '/riwayat', label: 'Riwayat saya', visible: user?.role === 'member' },
    { to: '/admin', label: 'Meja pustakawan', visible: user?.role === 'admin' },
  ].filter((item) => item.visible)

  const renderSidebarContent = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col justify-between bg-[#1E439C] px-4 py-6 text-white">
      <div>
        <Link
          to="/"
          onClick={onNavigate}
          className="mb-8 block px-3 text-lg font-bold tracking-tight text-white"
        >
          SiPustaka
        </Link>

        <nav aria-label="Navigasi utama" className="space-y-1.5">
          {navItems.map((item) => {
            const active =
              item.to === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(item.to)
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={onNavigate}
                className={cn(
                  'block rounded-lg px-3 py-2 text-sm transition-colors',
                  active
                    ? 'bg-[#E8EEFB] font-semibold text-[#1E439C]'
                    : 'text-[#DCE5F9] hover:bg-white/10 hover:text-white',
                )}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>
      </div>

      {user && (
        <div className="border-t border-white/15 pt-4">
          <div className="px-2">
            <p className="truncate text-sm font-medium text-white">{user.nama}</p>
            <p className="text-xs text-[#DCE5F9]">
              {user.role === 'admin' ? 'Pustakawan' : 'Anggota'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-xs font-medium text-[#DCE5F9] transition-colors hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar
          </button>
        </div>
      )}
    </div>
  )

  return (
    <div className="min-h-screen bg-[#F4F6FA] text-[#111827]">
      {/* Desktop fixed left rail */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-[220px]">
        {renderSidebarContent()}
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between bg-[#1E439C] px-4 text-white lg:hidden">
        <Link to="/" className="text-base font-bold tracking-tight">
          SiPustaka
        </Link>
        <button
          type="button"
          aria-label="Buka menu navigasi"
          onClick={() => setMobileOpen(true)}
          className="rounded-lg p-2 text-white hover:bg-white/10"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      <Drawer
        open={mobileOpen}
        onOpenChange={setMobileOpen}
        side="left"
        ariaLabel="Menu navigasi SiPustaka"
        className="w-[240px] border-none bg-[#1E439C] p-0"
      >
        {renderSidebarContent(() => setMobileOpen(false))}
      </Drawer>

      <main className="lg:pl-[220px]">
        <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-8 sm:py-8">{children}</div>
      </main>
    </div>
  )
}
