import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Link } from 'react-router-dom'
import { BrandLogo } from '@/components/BrandLogo'
import { EASE_OUT } from '@/lib/ease'
import { cn } from '@/lib/utils'

const AUTH_SHELF_BARS = [
  { h: 48, c: 'bg-[#3B66C4]' },
  { h: 66, c: 'bg-[#8EA8E5]' },
  { h: 42, c: 'bg-[#5B7ED0]' },
  { h: 60, c: 'bg-[#DCE5F9]' },
  { h: 52, c: 'bg-[#3B66C4]' },
  { h: 70, c: 'bg-[#8EA8E5]' },
  { h: 56, c: 'bg-[#6F8FD9]' },
  { h: 64, c: 'bg-[#B5C7F2]' },
  { h: 46, c: 'bg-[#3B66C4]' },
  { h: 62, c: 'bg-[#8EA8E5]' },
  { h: 72, c: 'bg-[#DCE5F9]' },
  { h: 50, c: 'bg-[#5B7ED0]' },
  { h: 58, c: 'bg-[#8EA8E5]' },
  { h: 44, c: 'bg-[#3B66C4]' },
]

interface AuthLayoutProps {
  heading: string
  subtitle: string
  children: ReactNode
}

export function AuthLayout({ heading, subtitle, children }: AuthLayoutProps) {
  const reduce = useReducedMotion() ?? false

  return (
    <div className="min-h-screen bg-[#F4F6FA] text-[#111827] lg:grid lg:grid-cols-12">
      {/* Mobile top bar */}
      <header className="flex h-14 items-center justify-between bg-[#1E439C] px-4 text-white lg:hidden">
        <Link to="/" aria-label="SiPustaka Beranda">
          <BrandLogo surface="cobalt" size="sm" />
        </Link>
        <Link
          to="/"
          className="text-xs font-medium text-[#DCE5F9] underline-offset-4 hover:text-white hover:underline"
        >
          ← Katalog
        </Link>
      </header>

      {/* Left Cobalt Brand Panel */}
      <aside className="hidden bg-[#1E439C] text-white lg:col-span-5 lg:flex lg:flex-col lg:justify-between lg:px-10 lg:pt-8">
        <div className="flex items-center justify-between">
          <Link to="/" aria-label="SiPustaka Beranda">
            <BrandLogo surface="cobalt" />
          </Link>
          <Link
            to="/"
            className="text-xs font-medium text-[#DCE5F9] underline-offset-4 hover:text-white hover:underline"
          >
            ← Kembali ke katalog
          </Link>
        </div>

        <div className="my-auto py-12">
          <h1 className="text-3xl font-bold leading-tight tracking-tight text-white">{heading}</h1>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#DCE5F9]">{subtitle}</p>
        </div>

        <div className="flex h-20 items-end gap-1.5 border-b-[6px] border-[#8EA8E5]/60">
          {AUTH_SHELF_BARS.map((bar, idx) => (
            <div
              key={idx}
              style={{ height: `${bar.h}px` }}
              className={cn('w-4 rounded-t-sm', bar.c)}
            />
          ))}
        </div>
      </aside>

      {/* Right Flat Form Canvas */}
      <main className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-4 py-10 sm:px-6 lg:col-span-7 lg:min-h-screen">
        <motion.div
          initial={reduce ? { opacity: 1 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduce ? { duration: 0 } : { duration: 0.18, ease: EASE_OUT }}
          className="w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8"
        >
          {children}
        </motion.div>
      </main>
    </div>
  )
}
