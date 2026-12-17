import type { ProviderResponse } from './types.ts'

const BASE_URL = 'https://api.open-meteo.com/v1/forecast'
const TIMEOUT_MS = 5_000

export type AdapterInput = {
  latitude: number
  longitude: number
  startDate: string
  endDate: string
}

export type AdapterResult =
  | { ok: true; data: ProviderResponse }
  | { ok: false; error: 'timeout' | 'rate_limited' | 'server_error' | 'invalid_response' }

function buildUrl(input: AdapterInput): string {
  const params = new URLSearchParams({
    latitude: String(input.latitude),
    longitude: String(input.longitude),
    start_date: input.startDate,
    end_date: input.endDate,
    hourly: 'weather_code,temperature_2m,precipitation_probability,precipitation',
    timezone: 'auto',
  })
  return `${BASE_URL}?${params.toString()}`
}

function isValidLocalHour(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const match = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):([0-5]\d)$/.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() + 1 === month &&
    date.getUTCDate() === day
}

function isValidProviderResponse(data: unknown): data is ProviderResponse {
  if (!data || typeof data !== 'object') return false
  const obj = data as Record<string, unknown>
  if (!obj.hourly || typeof obj.hourly !== 'object') return false
  const hourly = obj.hourly as Record<string, unknown>
  if (!Array.isArray(hourly.time) || !Array.isArray(hourly.weather_code)) return false
  const time = hourly.time as unknown[]
  const weatherCodes = hourly.weather_code as unknown[]
  if (weatherCodes.length !== time.length) return false
  // Open-Meteo bazı yardımcı saatlik alanları yanıt dışında bırakabilir. WMO
  // weather_code mevcutsa condition yine anlamlıdır; eksik yardımcı alanlar
  // saat uzunluğuna göre null ile doldurulur.
  const optionalArrays = [
    hourly.temperature_2m,
    hourly.precipitation_probability,
    hourly.precipitation,
  ]
  if (optionalArrays.some((value) => value !== undefined && !Array.isArray(value))) return false
  const normalizedOptionalArrays = optionalArrays.map((value) =>
    value === undefined ? Array.from({ length: time.length }, () => null) : value as unknown[],
  )
  if (normalizedOptionalArrays.some((values) => values.length !== time.length)) return false
  if (!time.every(isValidLocalHour)) return false
  const numericArrays = [weatherCodes, ...normalizedOptionalArrays]
  if (!numericArrays.every((values) => values.every((value) => value === null || (typeof value === 'number' && Number.isFinite(value))))) return false

  hourly.temperature_2m = normalizedOptionalArrays[0] as (number | null)[]
  hourly.precipitation_probability = normalizedOptionalArrays[1] as (number | null)[]
  hourly.precipitation = normalizedOptionalArrays[2] as (number | null)[]
  return true
}

async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    return await fetch(url, { signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

async function attemptFetch(url: string): Promise<AdapterResult> {
  let response: Response
  try {
    response = await fetchWithTimeout(url)
  } catch {
    return { ok: false, error: 'timeout' }
  }

  if (response.status === 429) return { ok: false, error: 'rate_limited' }
  if (response.status >= 500) return { ok: false, error: 'server_error' }
  if (!response.ok) return { ok: false, error: 'invalid_response' }

  let body: unknown
  try {
    body = await response.json()
  } catch {
    return { ok: false, error: 'invalid_response' }
  }

  if (!isValidProviderResponse(body)) {
    return { ok: false, error: 'invalid_response' }
  }

  return { ok: true, data: body }
}

export async function fetchWeather(input: AdapterInput): Promise<AdapterResult> {
  const url = buildUrl(input)
  const first = await attemptFetch(url)
  if (first.ok) return first
  if (first.error === 'rate_limited') return first
  // Single controlled retry
  return attemptFetch(url)
}
