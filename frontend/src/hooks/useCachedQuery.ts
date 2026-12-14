import { useCallback, useEffect, useRef, useState } from 'react'
import {
  DEFAULT_TTL_MS,
  fetchWithCache,
  getCachedData,
  isCacheFresh,
  subscribeCache,
} from '@/lib/cache'

export function useCachedQuery<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlMs = DEFAULT_TTL_MS,
  enabled = true,
) {
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher

  const [data, setData] = useState<T | null>(() => (enabled ? getCachedData<T>(key) : null))
  const [loading, setLoading] = useState<boolean>(
    () => enabled && getCachedData<T>(key) === null,
  )
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(
    async (force = false) => {
      if (!enabled) return
      if (!force && isCacheFresh(key)) {
        const cached = getCachedData<T>(key)
        if (cached !== null) {
          setData(cached)
          setLoading(false)
          return
        }
      }
      if (getCachedData<T>(key) === null) setLoading(true)
      try {
        const fresh = await fetchWithCache(key, () => fetcherRef.current(), ttlMs, force)
        setData(fresh)
        setError(null)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal memuat data.')
      } finally {
        setLoading(false)
      }
    },
    [enabled, key, ttlMs],
  )

  useEffect(() => {
    if (!enabled) return
    const unsub = subscribeCache(key, () => {
      const updated = getCachedData<T>(key)
      if (updated !== null) {
        setData(updated)
        setLoading(false)
      }
    })
    load(false)
    return unsub
  }, [enabled, key, load])

  return { data, loading, error, refetch: () => load(true) }
}
