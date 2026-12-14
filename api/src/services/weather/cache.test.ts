import { beforeEach, describe, expect, it } from 'vitest'
import {
  clearWeatherCache,
  getWeatherCache,
  setWeatherCache,
  weatherCacheKey,
} from './cache.ts'
import type { WeatherDay } from './types.ts'

function day(date: string): WeatherDay {
  return { date, status: 'available', hours: [] }
}

describe('weatherCacheKey', () => {
  it('birebir aynı koordinatlar aynı anahtarı üretir', () => {
    expect(weatherCacheKey(41.0086, 28.9802, '2026-12-06', '2026-12-08')).toBe(
      weatherCacheKey(41.0086, 28.9802, '2026-12-06', '2026-12-08'),
    )
  })

  it('birbirine çok yakın ama farklı koordinatlar ayrı anahtar üretir', () => {
    expect(
      weatherCacheKey(41.0000001, 28.0000001, '2026-12-06', '2026-12-08'),
    ).not.toBe(weatherCacheKey(41.0000002, 28.0000002, '2026-12-06', '2026-12-08'))
  })
})

describe('weather cache', () => {
  beforeEach(() => {
    clearWeatherCache()
  })

  it('aynı anahtar için aynı normalize günleri döndürür', () => {
    const key = weatherCacheKey(41.0086, 28.9802, '2026-12-06', '2026-12-08')
    setWeatherCache(key, [day('2026-12-06')])
    expect(getWeatherCache(key)).toEqual([day('2026-12-06')])
  })
})
