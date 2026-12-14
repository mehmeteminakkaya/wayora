import type { AlertType, WeatherCondition, WeatherDay, WeatherHour } from '../api'

const CONDITION_PRIORITY: Record<WeatherCondition, number> = {
  storm: 5,
  rain: 4,
  snow: 3,
  cloudy: 2,
  clear: 1,
  unknown: 0,
}

const CONDITION_LABEL: Record<WeatherCondition, string> = {
  clear: 'Açık',
  cloudy: 'Bulutlu',
  rain: 'Yağmurlu',
  snow: 'Karlı',
  storm: 'Fırtına',
  unknown: 'Hava durumu alınamadı',
}

const CONDITION_ICON: Record<WeatherCondition, string> = {
  clear: '☀',
  cloudy: '☁',
  rain: '🌧',
  snow: '❄',
  storm: '⛈',
  unknown: '',
}

// ADR-004 ile aynı tür önceliği; yalnızca aynı severity içindeki eşitliği çözer.
const ALERT_TYPE_PRIORITY: Record<AlertType, number> = {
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

function toMinutes(value: string): number | null {
  const [hours, minutes] = value.split(':').map(Number)
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null
  return hours * 60 + minutes
}

function addHour(value: string): string | null {
  const minutes = toMinutes(value)
  if (minutes === null) return null

  const next = minutes + 60
  return `${String(Math.floor(next / 60)).padStart(2, '0')}:${String(next % 60).padStart(2, '0')}`
}

function intervalEndMinutes(startTime: string, endTime: string): number | null {
  const start = toMinutes(startTime)
  const end = toMinutes(endTime)
  if (start === null || end === null) return null
  return end === 0 && start > 0 ? 24 * 60 : end
}

function overlappingHours(hours: WeatherHour[], startTime: string, endTime: string): WeatherHour[] {
  const start = toMinutes(startTime)
  const end = intervalEndMinutes(startTime, endTime)
  if (start === null || end === null || end <= start) return []

  return hours.filter((hour) => {
    const hourStart = toMinutes(hour.start)
    const hourEnd = intervalEndMinutes(hour.start, hour.end)
    return hourStart !== null && hourEnd !== null && hourStart < end && hourEnd > start
  })
}

function dominantCondition(hours: WeatherHour[]): WeatherCondition {
  const counts = new Map<WeatherCondition, number>()
  for (const hour of hours) counts.set(hour.condition, (counts.get(hour.condition) ?? 0) + 1)
  return [...counts.entries()].sort(
    ([conditionA, countA], [conditionB, countB]) =>
      countB - countA || CONDITION_PRIORITY[conditionB] - CONDITION_PRIORITY[conditionA],
  )[0]?.[0] ?? 'unknown'
}

export function activityWeatherText(
  day: WeatherDay | null,
  startTime: string | null,
  endTime: string | null,
): string | null {
  if (!day || day.status === 'unknown' || !startTime) return null
  const effectiveEndTime = endTime ?? addHour(startTime)
  if (!effectiveEndTime) return null
  const hours = overlappingHours(day.hours, startTime, effectiveEndTime)
  if (hours.length === 0) return null

  const condition = dominantCondition(hours)
  if (condition === 'unknown') return null

  const temperatures = hours
    .map((hour) => hour.temperature)
    .filter((temperature): temperature is number => temperature !== null)
  const temperatureText = temperatures.length === 0
    ? ''
    : ` ${Math.min(...temperatures) === Math.max(...temperatures)
      ? `${Math.round(temperatures[0]!)}°C`
      : `${Math.round(Math.min(...temperatures))}–${Math.round(Math.max(...temperatures))}°C`}`

  return `${CONDITION_ICON[condition]} ${CONDITION_LABEL[condition]}${temperatureText}`
}

export type WeatherTimeContext = {
  localDate: string
  localNowMinutes: number
}

export type ActivityRiskWarning = {
  severity: 'warning' | 'critical'
  label: string
  start: string
  end: string
}

export type ActivityWeatherView =
  | { kind: 'none' }
  | { kind: 'text'; text: string; warning: ActivityRiskWarning | null }
  | { kind: 'warning'; warning: ActivityRiskWarning }
  | { kind: 'line' }

export function activityRiskWarningText(warning: ActivityRiskWarning): string {
  const prefix = warning.severity === 'critical' ? 'Önemli uyarı' : 'Uyarı'
  return `${prefix} ${warning.start}–${warning.end} ${warning.label}`
}

export function weatherTimeContext(timezone: string, now: Date): WeatherTimeContext {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now)

  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? ''

  const year = value('year')
  const month = value('month')
  const day = value('day')
  let hour = value('hour')
  const minute = value('minute')

  // Bazı ICU sürümleri gece yarısını "24" olarak verir; 00'a normalize et.
  if (hour === '24') hour = '00'

  return {
    localDate: `${year}-${month}-${day}`,
    localNowMinutes: Number(hour) * 60 + Number(minute),
  }
}

function severityRank(severity: string): number {
  if (severity === 'critical') return 2
  if (severity === 'warning') return 1
  return 0
}

function byHourStart(a: WeatherHour, b: WeatherHour): number {
  return (toMinutes(a.start) ?? 0) - (toMinutes(b.start) ?? 0)
}

/**
 * Aktivite aralığıyla kesişen saatlerden tek bir görünür risk uyarısı seçer.
 * Mevcut saatlik `primaryAlert` sözleşmesini kullanır; yeni API alanı açılmaz.
 */
export function activityRiskWarning(
  day: WeatherDay | null,
  dayDate: string,
  startTime: string | null,
  endTime: string | null,
  context: WeatherTimeContext | null,
): ActivityRiskWarning | null {
  if (!day || day.status === 'unknown' || !context || !startTime) return null

  const effectiveEndTime = endTime ?? addHour(startTime)
  if (!effectiveEndTime) return null

  const hours = overlappingHours(day.hours, startTime, effectiveEndTime)
  if (hours.length === 0) return null

  // Geçmiş gün siyah çizgi görünümündedir; uyarı üretilmez.
  if (dayDate < context.localDate) return null

  const isToday = dayDate === context.localDate

  const candidates = hours.filter((hour) => {
    const alert = hour.primaryAlert
    if (!alert) return false
    if (alert.severity !== 'warning' && alert.severity !== 'critical') return false
    if (isToday) {
      const hourEnd = intervalEndMinutes(hour.start, hour.end)
      if (hourEnd === null || hourEnd <= context.localNowMinutes) return false
    }
    return true
  })

  if (candidates.length === 0) return null

  const best = [...candidates].sort((a, b) => {
    const severityDelta =
      severityRank(b.primaryAlert!.severity) - severityRank(a.primaryAlert!.severity)
    if (severityDelta !== 0) return severityDelta
    const typeDelta =
      ALERT_TYPE_PRIORITY[b.primaryAlert!.type] - ALERT_TYPE_PRIORITY[a.primaryAlert!.type]
    if (typeDelta !== 0) return typeDelta
    return byHourStart(a, b)
  })[0]!

  const selectedType = best.primaryAlert!.type
  const sameType = candidates
    .filter((hour) => hour.primaryAlert!.type === selectedType)
    .sort(byHourStart)

  const start = sameType[0]!.start
  let end = sameType[0]!.end
  for (let i = 1; i < sameType.length; i += 1) {
    if (sameType[i]!.start === end) {
      end = sameType[i]!.end
    } else {
      break
    }
  }

  return {
    severity: best.primaryAlert!.severity as 'warning' | 'critical',
    label: best.primaryAlert!.displayText,
    start,
    end,
  }
}

export function activityWeatherView(
  day: WeatherDay | null,
  dayDate: string,
  startTime: string | null,
  endTime: string | null,
  context: WeatherTimeContext | null,
): ActivityWeatherView {
  if (!context) return { kind: 'none' }

  const text = activityWeatherText(day, startTime, endTime)

  // Geçmiş gün: hava görünüm süresi bittiği için yer tutucu çizgi göster.
  if (dayDate < context.localDate) {
    return { kind: 'line' }
  }

  // Tahmin alınamayan saatli aktivitelerde hava metni yerine aynı yer tutucuyu göster.
  if (day?.status === 'unknown' && startTime) {
    return { kind: 'line' }
  }

  // Gelecek gün: hava metni normal kalır.
  if (dayDate > context.localDate) {
    const warning = activityRiskWarning(day, dayDate, startTime, endTime, context)
    if (text !== null) return { kind: 'text', text, warning }
    if (warning !== null) return { kind: 'warning', warning }
    return { kind: 'none' }
  }

  const effectiveEndTime = endTime ?? (startTime ? addHour(startTime) : null)
  const endMinutes = effectiveEndTime && startTime
    ? intervalEndMinutes(startTime, effectiveEndTime)
    : null
  if (endMinutes !== null && endMinutes <= context.localNowMinutes) {
    return { kind: 'line' }
  }

  const warning = activityRiskWarning(day, dayDate, startTime, endTime, context)
  if (text !== null) return { kind: 'text', text, warning }
  if (warning !== null) return { kind: 'warning', warning }
  return { kind: 'none' }
}
