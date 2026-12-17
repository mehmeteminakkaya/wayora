import type { WeatherDay } from './types.ts'

const CACHE_TTL_MS = 15 * 60 * 1000

type CacheEntry = {
  value: WeatherDay[]
  expiresAt: number
}

const store = new Map<string, CacheEntry>()

export function weatherCacheKey(
  latitude: number,
  longitude: number,
  startDate: string,
  endDate: string,
): string {
  // Birebir sayısal eşitlik: yuvarlama yapılmaz; çok yakın ama farklı
  // koordinatlar ayrı cache kaydı almalıdır.
  return `weather:${latitude}:${longitude}:${startDate}:${endDate}`
}

export function getWeatherCache(key: string): WeatherDay[] | null {
  const entry = store.get(key)
  if (!entry) return null
  if (Date.now() > entry.expiresAt) {
    store.delete(key)
    return null
  }
  return entry.value
}

export function setWeatherCache(key: string, value: WeatherDay[]): void {
  store.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS })
}

export function clearWeatherCache(): void {
  store.clear()
}
