import { createContext, useContext, type ReactNode } from 'react'
import {
  AnimatedToastStack,
  useAnimatedToastStack,
  type ToastStatus,
} from '@/components/motion/animated-toast-stack'

interface ToastContextValue {
  notify: (title: string, description?: string, status?: ToastStatus) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const { toasts, showToast, dismissToast } = useAnimatedToastStack({
    defaultDuration: 4000,
    limit: 5,
  })

  const notify = (title: string, description?: string, status: ToastStatus = 'info') => {
    showToast({ title, description, status })
  }

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <AnimatedToastStack
        toasts={toasts}
        onDismiss={dismissToast}
        position="bottom-right"
        fixed
      />
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside ToastProvider')
  return ctx
}
