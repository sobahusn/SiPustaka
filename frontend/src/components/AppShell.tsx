import type { ReactNode } from 'react'
import { BookOpen, ClipboardList, History, Home, LogOut } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  AnimatedSidebar,
  AnimatedSidebarContent,
  AnimatedSidebarFooter,
  AnimatedSidebarGroup,
  AnimatedSidebarHeader,
  AnimatedSidebarInset,
  AnimatedSidebarMenu,
  AnimatedSidebarMenuButton,
  AnimatedSidebarMenuItem,
  AnimatedSidebarProvider,
  AnimatedSidebarRail,
  AnimatedSidebarTrigger,
} from '@/components/motion/animated-sidebar'
import { useAuth } from '@/context/AuthContext'
import { cn } from '@/lib/utils'

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const navItems = [
    { to: '/', label: 'Beranda', icon: <Home className="h-4 w-4" />, visible: true },
    { to: '/katalog', label: 'Rak buku', icon: <BookOpen className="h-4 w-4" />, visible: true },
    {
      to: '/riwayat',
      label: 'Riwayat saya',
      icon: <History className="h-4 w-4" />,
      visible: user?.role === 'member',
    },
    {
      to: '/admin',
      label: 'Meja pustakawan',
      icon: <ClipboardList className="h-4 w-4" />,
      visible: user?.role === 'admin',
    },
  ].filter((item) => item.visible)

  return (
    <AnimatedSidebarProvider
      style={{ '--sidebar-width': '220px' }}
      className="min-h-screen bg-[#F4F6FA] text-[#111827]"
    >
      <AnimatedSidebar
        collapsible="icon"
        className="border-r-0 bg-[#1E439C] text-white [&_[data-slot=sidebar-inner]]:bg-[#1E439C]"
      >
        <AnimatedSidebarHeader className="px-4 py-5">
          <Link to="/" className="truncate text-lg font-bold tracking-tight text-white">
            SiPustaka
          </Link>
        </AnimatedSidebarHeader>

        <AnimatedSidebarContent className="px-2">
          <AnimatedSidebarGroup>
            <AnimatedSidebarMenu className="space-y-1">
              {navItems.map((item) => {
                const active =
                  item.to === '/'
                    ? location.pathname === '/'
                    : location.pathname.startsWith(item.to)
                return (
                  <AnimatedSidebarMenuItem key={item.to}>
                    <AnimatedSidebarMenuButton
                      icon={item.icon}
                      isActive={active}
                      onSelect={() => navigate(item.to)}
                      className={cn(
                        'rounded-lg text-sm transition-colors',
                        active
                          ? 'font-semibold text-[#1E439C]'
                          : 'text-[#DCE5F9] hover:bg-white/10 hover:text-white',
                      )}
                    >
                      {item.label}
                    </AnimatedSidebarMenuButton>
                  </AnimatedSidebarMenuItem>
                )
              })}
            </AnimatedSidebarMenu>
          </AnimatedSidebarGroup>
        </AnimatedSidebarContent>

        {user && (
          <AnimatedSidebarFooter className="border-t border-white/15 px-4 py-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">{user.nama}</p>
              <p className="text-xs text-[#DCE5F9]">
                {user.role === 'admin' ? 'Pustakawan' : 'Anggota'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-2 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-[#DCE5F9] transition-colors hover:bg-white/10 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              <span>Keluar</span>
            </button>
          </AnimatedSidebarFooter>
        )}

        <AnimatedSidebarRail />
      </AnimatedSidebar>

      <AnimatedSidebarInset className="bg-[#F4F6FA]">
        <header className="sticky top-0 z-20 flex h-12 items-center gap-3 border-b border-[#E2E8F0] bg-[#F4F6FA] px-4 lg:hidden">
          <AnimatedSidebarTrigger className="rounded-lg border border-[#E2E8F0] bg-white p-1.5 text-[#1E439C]" />
          <Link to="/" className="text-sm font-bold text-[#1E439C]">
            SiPustaka
          </Link>
        </header>

        <div className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-8 sm:py-8">
          {children}
        </div>
      </AnimatedSidebarInset>
    </AnimatedSidebarProvider>
  )
}
