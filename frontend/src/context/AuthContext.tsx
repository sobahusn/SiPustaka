import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, clearAuthStorage, getStoredToken, getStoredUser, setAuthStorage } from '@/lib/api'
import { clearAllClientCache } from '@/lib/cache'
import type { User } from '@/types'

interface AuthContextValue {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<User>
  logout: () => void
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => getStoredUser())
  const [loading, setLoading] = useState<boolean>(() => Boolean(getStoredToken()))

  useEffect(() => {
    const token = getStoredToken()
    if (!token) {
      setLoading(false)
      return
    }
    api.auth
      .me()
      .then((freshUser) => {
        setUser(freshUser)
        setAuthStorage(token, freshUser)
      })
      .catch(() => {
        clearAuthStorage()
        setUser(null)
      })
      .finally(() => setLoading(false))
  }, [])

  const login = async (email: string, password: string): Promise<User> => {
    clearAllClientCache()
    const res = await api.auth.login(email, password)
    setAuthStorage(res.access_token, res.user)
    setUser(res.user)
    return res.user
  }

  const logout = () => {
    clearAuthStorage()
    clearAllClientCache()
    setUser(null)
  }

  const refreshUser = async () => {
    const fresh = await api.auth.me()
    const token = getStoredToken()
    if (token) setAuthStorage(token, fresh)
    setUser(fresh)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
