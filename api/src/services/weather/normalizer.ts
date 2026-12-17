import type { ProviderResponse, WeatherDay, WeatherHour } from './types.ts'
import {
  buildDisplayText,
  buildPrimaryAlert,
  wmoToCondition,
} from './rules.ts'

function isoToDateStr(isoTime: string): string {
  return isoTime.slice(0, 10)
}

function isoToHourStr(isoTime: string): string {
  return isoTime.slice(11, 16)
}

function padHour(hour: string): string {
  const [h, m] = hour.split(':')
  return `${String(h).padStart(2, '0')}:${String(m ?? '00').padStart(2, '0')}`
}

function nextHour(hour: string): string {
  const [h, m] = hour.split(':').map(Number)
  const next = ((h ?? 0) + 1) % 24
  return `${String(next).padStart(2, '0')}:${String(m ?? 0).padStart(2, '0')}`
}

function normalizeHour(
  time: string,
  code: number | null,
  temp: number | null,
  prob: number | null,
): WeatherHour {
  const startStr = padHour(isoToHourStr(time))
  const condition = wmoToCondition(code)
  const primary = buildPrimaryAlert(condition, temp, prob)
  const displayText = buildDisplayText(condition, null, temp, true)
  return {
    start: startStr,
    end: nextHour(startStr),
    condition,
    temperature: temp !== null ? Math.round(temp) : null,
    precipitationProbability: prob !== null ? Math.round(prob) : null,
    rainWarning: condition === 'rain' || condition === 'snow' || condition === 'storm' || (prob !== null && prob >= 50),
    primaryAlert: primary,
    displayText,
  }
}

type DayAccumulator = {
  hours: WeatherHour[]
}

/**
 * Tek bir konum için provider saatlik verisini Trip tarih aralığına göre
 * tarih gruplu `WeatherDay` listesine çevirir. Günlük özet üretmez.
 */
export function normalizeLocationDays(
  provider: ProviderResponse,
  tripDates: string[],
): WeatherDay[] {
  const { time, weather_code, temperature_2m, precipitation_probability } = provider.hourly

  const byDate = new Map<string, DayAccumulator>()
  for (const date of tripDates) {
    byDate.set(date, { hours: [] })
  }

  for (let i = 0; i < time.length; i++) {
    const t = time[i]
    if (!t) continue
    const date = isoToDateStr(t)
    const acc = byDate.get(date)
    if (!acc) continue

    const code = weather_code[i] ?? null
    const temp = temperature_2m[i] ?? null
    const prob = precipitation_probability[i] ?? null

    acc.hours.push(normalizeHour(t, code, temp, prob))
  }

  return tripDates.map((date) => {
    const acc = byDate.get(date)
    if (!acc || acc.hours.length === 0) {
      return unknownDay(date)
    }

    return {
      date,
      status: 'available' as const,
      hours: acc.hours,
    }
  })
}

export function unknownDay(date: string): WeatherDay {
  return {
    date,
    status: 'unknown',
    hours: [],
  }
}

export function unknownLocationDays(tripDates: string[]): WeatherDay[] {
  return tripDates.map(unknownDay)
}
