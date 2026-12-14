import { cn } from '@/lib/utils'

interface BrandLogoProps {
  surface?: 'light' | 'cobalt'
  size?: 'sm' | 'md'
  className?: string
  showWordmark?: boolean
}

export function BrandLogo({
  surface = 'light',
  size = 'md',
  className,
  showWordmark = true,
}: BrandLogoProps) {
  const onCobalt = surface === 'cobalt'
  const tileBg = onCobalt ? '#FFFFFF' : '#1E439C'
  const spinePrimary = onCobalt ? '#1E439C' : '#FFFFFF'
  const spineAccent = '#8EA8E5'
  const iconSize = size === 'sm' ? 'h-6 w-6' : 'h-7 w-7'

  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className={cn(iconSize, 'shrink-0')}
      >
        <rect width="32" height="32" rx="7" fill={tileBg} />
        <rect x="6.5" y="7.5" width="4.5" height="17.5" rx="1" fill={spinePrimary} />
        <rect x="12.75" y="5.5" width="4.5" height="19.5" rx="1" fill={spinePrimary} />
        <rect
          x="19.5"
          y="8"
          width="4.5"
          height="17"
          rx="1"
          transform="rotate(-10 21.75 16.5)"
          fill={spineAccent}
        />
      </svg>
      {showWordmark && (
        <span
          className={cn(
            'font-bold tracking-tight',
            size === 'sm' ? 'text-base' : 'text-lg',
            onCobalt ? 'text-white' : 'text-[#1E439C]',
          )}
        >
          SiPustaka
        </span>
      )}
    </span>
  )
}
