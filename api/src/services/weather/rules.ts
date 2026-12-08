import type { AlertSeverity, AlertType, PrimaryAlert, WeatherCondition } from './types.ts'

export const ATTRIBUTION = 'Weather data by Open-Meteo.com'

function inRange(value: number, min: number, max: number): boolean {
  return value >= min && value <= max
}

export function wmoToCondition(code: number | null): WeatherCondition {
  if (code === null || code === undefined) return 'unknown'
  if (inRange(code, 0, 1)) return 'clear'
  if (inRange(code, 2, 3)) return 'cloudy'
  if (inRange(code, 45, 48)) return 'cloudy'
  if (inRange(code, 51, 67)) return 'rain'
  if (inRange(code, 71, 77)) return 'snow'
  if (inRange(code, 80, 82)) return 'rain'
  if (inRange(code, 85, 86)) return 'snow'
  if (inRange(code, 95, 99)) return 'storm'
  return 'unknown'
}

export function conditionLabel(condition: WeatherCondition): string {
  switch (condition) {
    case 'clear': return 'Açık'
    case 'cloudy': return 'Bulutlu'
    case 'rain': return 'Yağmurlu'
    case 'snow': return 'Karlı'
    case 'storm': return 'Fırtına'
    default: return 'Hava durumu alınamadı'
  }
}

export function conditionIcon(condition: WeatherCondition): string {
  switch (condition) {
    case 'clear': return '☀'
    case 'cloudy': return '☁'
    case 'rain': return '🌧'
    case 'snow': return '❄'
    case 'storm': return '⛈'
    default: return ''
  }
}

type AlertCandidate = { severity: AlertSeverity; type: AlertType; text: string; priority: number }

const PRIORITY: Record<AlertType, number> = {
  storm: 100,
  extreme_heat: 90,
  freezing: 80,
  rain: 70,
  snow: 60,
  precipitation_probability: 50,
  cold: 40,
  hot: 30,
  cool: 10,
}

export function temperatureAlert(temp: number | null): AlertCandidate | null {
  if (temp === null) return null
  if (temp <= 0) return { severity: 'critical', type: 'freezing', text: 'Don riski', priority: PRIORITY.freezing }
  if (temp <= 5) return { severity: 'warning', type: 'cold', text: 'Çok soğuk', priority: PRIORITY.cold }
  if (temp <= 10) return { severity: 'info', type: 'cool', text: 'Serin hava', priority: PRIORITY.cool }
  if (temp >= 40) return { severity: 'critical', type: 'extreme_heat', text: 'Aşırı sıcak', priority: PRIORITY.extreme_heat }
  if (temp >= 35) return { severity: 'warning', type: 'hot', text: 'Çok sıcak', priority: PRIORITY.hot }
  return null
}

export function precipitationAlert(prob: number | null): AlertCandidate | null {
  if (prob === null) return null
  if (prob >= 80) return { severity: 'warning', type: 'precipitation_probability', text: 'Yağış ihtimali çok yüksek', priority: PRIORITY.precipitation_probability }
  if (prob >= 50) return { severity: 'warning', type: 'precipitation_probability', text: 'Yağış ihtimali yüksek', priority: PRIORITY.precipitation_probability }
  return null
}

export function conditionAlert(condition: WeatherCondition): AlertCandidate | null {
  if (condition === 'storm') return { severity: 'critical', type: 'storm', text: 'Fırtına', priority: PRIORITY.storm }
  if (condition === 'rain') return { severity: 'warning', type: 'rain', text: 'Yağış/sağanak', priority: PRIORITY.rain }
  if (condition === 'snow') return { severity: 'warning', type: 'snow', text: 'Kar/kar sağanağı', priority: PRIORITY.snow }
  return null
}

export function buildPrimaryAlert(
  condition: WeatherCondition,
  temperature: number | null,
  precipProb: number | null,
): PrimaryAlert | null {
  const candidates: AlertCandidate[] = []

  const ca = conditionAlert(condition)
  if (ca) candidates.push(ca)

  const pa = precipitationAlert(precipProb)
  if (pa) candidates.push(pa)

  const ta = temperatureAlert(temperature)
  if (ta) candidates.push(ta)

  if (candidates.length === 0) return null

  candidates.sort((a, b) => b.priority - a.priority)
  const best = candidates[0]!
  return { severity: best.severity, type: best.type, displayText: best.text }
}

export function buildDisplayText(
  condition: WeatherCondition,
  tempMin: number | null,
  tempMax: number | null,
  hourly = false,
): string {
  if (condition === 'unknown') return 'Hava durumu alınamadı'

  const icon = conditionIcon(condition)
  const label = conditionLabel(condition)
  const prefix = icon ? `${icon} ${label}` : label

  let tempPart = ''
  if (!hourly) {
    if (tempMin !== null && tempMax !== null) {
      tempPart = ` · ${Math.round(tempMin)}–${Math.round(tempMax)}°C`
    } else if (tempMax !== null) {
      tempPart = ` · ${Math.round(tempMax)}°C`
    } else if (tempMin !== null) {
      tempPart = ` · ${Math.round(tempMin)}°C`
    }
  } else {
    const temp = tempMax ?? tempMin
    if (temp !== null) tempPart = ` · ${Math.round(temp)}°C`
  }

  return `${prefix}${tempPart}`
}

export function isValidCoordinate(lat: number, lng: number): boolean {
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
}

/**
 * Etkinlik havası için geçerli konum koordinatı: sonlu, enlem/boylam
 * aralığında ve `(0, 0)` (koordinat yok) olmamalı.
 */
export function isValidPlaceCoordinate(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false
  if (lat === 0 && lng === 0) return false
  return isValidCoordinate(lat, lng)
}
