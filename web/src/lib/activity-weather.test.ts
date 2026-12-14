import { describe, expect, it } from 'vitest'
import {
  activityRiskWarningText,
  activityWeatherText,
  activityWeatherView,
  weatherTimeContext,
} from './activity-weather'
import type { AlertType, WeatherDay, WeatherHour } from '../api'

function makeDay(overrides: Partial<WeatherDay> = {}): WeatherDay {
  return {
    date: '2026-12-06',
    status: 'available',
    hours: [
      { start: '09:00', end: '10:00', condition: 'cloudy', temperature: 2, precipitationProbability: 10, rainWarning: false, primaryAlert: null, displayText: '☁ Bulutlu · 2°C' },
      { start: '10:00', end: '11:00', condition: 'cloudy', temperature: 1, precipitationProbability: 10, rainWarning: false, primaryAlert: null, displayText: '☁ Bulutlu · 1°C' },
      { start: '11:00', end: '12:00', condition: 'rain', temperature: 1, precipitationProbability: 80, rainWarning: true, primaryAlert: null, displayText: '🌧 Yağmurlu · 1°C' },
    ],
    ...overrides,
  }
}

describe('activityWeatherText', () => {
  it('aktivite aralığındaki saatleri seçip sıcaklık aralığını gösterir', () => {
    expect(activityWeatherText(makeDay(), '09:00', '11:00')).toBe('☁ Bulutlu 1–2°C')
  })

  it('yağış saatleri baskınsa hava durumunu yağmurlu gösterir', () => {
    const day = makeDay({
      hours: [
        { start: '09:00', end: '10:00', condition: 'rain', temperature: 2, precipitationProbability: 80, rainWarning: true, primaryAlert: null, displayText: '🌧 Yağmurlu · 2°C' },
        { start: '10:00', end: '11:00', condition: 'rain', temperature: 1, precipitationProbability: 80, rainWarning: true, primaryAlert: null, displayText: '🌧 Yağmurlu · 1°C' },
        { start: '11:00', end: '12:00', condition: 'cloudy', temperature: 1, precipitationProbability: 10, rainWarning: false, primaryAlert: null, displayText: '☁ Bulutlu · 1°C' },
      ],
    })
    expect(activityWeatherText(day, '09:00', '11:00')).toBe('🌧 Yağmurlu 1–2°C')
  })

  it('saat bilgisi yoksa hava metni üretmez', () => {
    expect(activityWeatherText(makeDay(), null, '11:00')).toBeNull()
  })
})

describe('weatherTimeContext', () => {
  it('Europe/Istanbul için yerel gün ve dakikayı üretir', () => {
    const ctx = weatherTimeContext('Europe/Istanbul', new Date('2026-12-06T07:59:00Z'))
    expect(ctx.localDate).toBe('2026-12-06')
    expect(ctx.localNowMinutes).toBe(10 * 60 + 59)
  })

  it('gün sınırını timezone göre çevirir', () => {
    const before = weatherTimeContext('Europe/Istanbul', new Date('2026-12-06T20:59:00Z'))
    expect(before.localDate).toBe('2026-12-06')
    expect(before.localNowMinutes).toBe(23 * 60 + 59)

    const after = weatherTimeContext('Europe/Istanbul', new Date('2026-12-06T21:00:00Z'))
    expect(after.localDate).toBe('2026-12-07')
    expect(after.localNowMinutes).toBe(0)
  })
})

describe('activityWeatherView', () => {
  const day = makeDay()

  it('geçmiş gün için siyah çizgi durumuna geçer', () => {
    const view = activityWeatherView(day, '2026-12-06', '09:00', '11:00', {
      localDate: '2026-12-07',
      localNowMinutes: 600,
    })
    expect(view).toEqual({ kind: 'line' })
  })

  it('gelecek gün için hava metnini normal gösterir', () => {
    const view = activityWeatherView(day, '2026-12-06', '09:00', '11:00', {
      localDate: '2026-12-05',
      localNowMinutes: 600,
    })
    expect(view).toEqual({ kind: 'text', text: '☁ Bulutlu 1–2°C', warning: null })
  })

  it('bugün 10:59\'da 09:00–11:00 aktivitesinin hava metni normal kalır', () => {
    const view = activityWeatherView(day, '2026-12-06', '09:00', '11:00', {
      localDate: '2026-12-06',
      localNowMinutes: 10 * 60 + 59,
    })
    expect(view).toEqual({ kind: 'text', text: '☁ Bulutlu 1–2°C', warning: null })
  })

  it('bugün 11:00\'da aynı aktivite siyah çizgiye döner', () => {
    const view = activityWeatherView(day, '2026-12-06', '09:00', '11:00', {
      localDate: '2026-12-06',
      localNowMinutes: 11 * 60,
    })
    expect(view).toEqual({ kind: 'line' })
  })

  it('bugün 11:01\'de aynı aktivite siyah çizgi kalır', () => {
    const view = activityWeatherView(day, '2026-12-06', '09:00', '11:00', {
      localDate: '2026-12-06',
      localNowMinutes: 11 * 60 + 1,
    })
    expect(view).toEqual({ kind: 'line' })
  })

  it('endTime olmayan aktiviteyi başlangıçtan sonraki bir saatle gösterir', () => {
    const view = activityWeatherView(day, '2026-12-06', '09:00', null, {
      localDate: '2026-12-06',
      localNowMinutes: 9 * 60 + 59,
    })
    expect(view).toEqual({ kind: 'text', text: '☁ Bulutlu 2°C', warning: null })
  })

  it('23:00 başlangıçlı aktiviteyi gece yarısına kadar gösterir', () => {
    const lateDay = makeDay({
      hours: [{
        start: '23:00', end: '00:00', condition: 'storm', temperature: 12,
        precipitationProbability: 80, rainWarning: true,
        primaryAlert: { severity: 'critical', type: 'storm', displayText: 'Fırtına' },
        displayText: '⛈ Fırtına · 12°C',
      }],
    })

    expect(activityWeatherView(lateDay, '2026-12-06', '23:00', null, {
      localDate: '2026-12-06', localNowMinutes: 23 * 60 + 30,
    })).toEqual({
      kind: 'text', text: '⛈ Fırtına 12°C',
      warning: { severity: 'critical', label: 'Fırtına', start: '23:00', end: '00:00' },
    })
    expect(activityWeatherView(lateDay, '2026-12-06', '23:00', '00:00', {
      localDate: '2026-12-06', localNowMinutes: 23 * 60 + 59,
    })).toMatchObject({ kind: 'text', warning: { start: '23:00', end: '00:00' } })
    expect(activityWeatherView(lateDay, '2026-12-06', '23:00', null, {
      localDate: '2026-12-07', localNowMinutes: 0,
    })).toEqual({ kind: 'line' })
  })

  it('endTime olmayan aktivite başlangıçtan bir saat sonra çizgiye döner', () => {
    const view = activityWeatherView(day, '2026-12-06', '09:00', null, {
      localDate: '2026-12-06',
      localNowMinutes: 10 * 60,
    })
    expect(view).toEqual({ kind: 'line' })
  })

  it('zaman bağlamı yoksa hava metni gizlenir', () => {
    const view = activityWeatherView(day, '2026-12-06', '09:00', '11:00', null)
    expect(view).toEqual({ kind: 'none' })
  })

  it('konumsuz aktivite gelecek günde hava metni üretmez', () => {
    const view = activityWeatherView(null, '2026-12-06', '09:00', '11:00', {
      localDate: '2026-12-05',
      localNowMinutes: 600,
    })
    expect(view).toEqual({ kind: 'none' })
  })

  it('unknown tahminli saatli aktivite gelecek günde çizgi gösterir', () => {
    const view = activityWeatherView(makeDay({ status: 'unknown', hours: [] }), '2026-12-06', '09:00', '11:00', {
      localDate: '2026-12-05',
      localNowMinutes: 600,
    })
    expect(view).toEqual({ kind: 'line' })
  })

  it('konumsuz aktivite geçmiş günde siyah çizgi gösterir', () => {
    const view = activityWeatherView(null, '2026-12-06', '09:00', '11:00', {
      localDate: '2026-12-07',
      localNowMinutes: 600,
    })
    expect(view).toEqual({ kind: 'line' })
  })

  it('başlangıç saati olmayan aktivite geçmiş günde siyah çizgi gösterir', () => {
    const view = activityWeatherView(null, '2026-12-06', null, null, {
      localDate: '2026-12-07',
      localNowMinutes: 600,
    })
    expect(view).toEqual({ kind: 'line' })
  })

  it('unknown tahminli aktivite geçmiş günde siyah çizgi gösterir', () => {
    const view = activityWeatherView(makeDay({ status: 'unknown', hours: [] }), '2026-12-06', '09:00', '11:00', {
      localDate: '2026-12-07',
      localNowMinutes: 600,
    })
    expect(view).toEqual({ kind: 'line' })
  })
})

function clearHour(start: string, end: string): WeatherHour {
  return {
    start,
    end,
    condition: 'clear',
    temperature: 18,
    precipitationProbability: 10,
    rainWarning: false,
    primaryAlert: null,
    displayText: '☀ Açık · 18°C',
  }
}

function riskHour(
  start: string,
  end: string,
  severity: 'warning' | 'critical',
  type: AlertType,
  label: string,
): WeatherHour {
  return {
    start,
    end,
    condition: type === 'storm' ? 'storm' : type === 'snow' ? 'snow' : type === 'rain' ? 'rain' : 'clear',
    temperature: 18,
    precipitationProbability: 10,
    rainWarning: false,
    primaryAlert: { severity, type, displayText: label },
    displayText: '',
  }
}

describe('activityRiskWarning', () => {
  const futureContext = { localDate: '2026-12-05', localNowMinutes: 600 }

  it('dört saat açık, bir saat yağışlıysa ana metin Açık kalır ve yağış ayrı uyarıda görünür', () => {
    const day = makeDay({
      hours: [
        clearHour('09:00', '10:00'),
        clearHour('10:00', '11:00'),
        clearHour('11:00', '12:00'),
        clearHour('12:00', '13:00'),
        riskHour('13:00', '14:00', 'warning', 'rain', 'Yağış/sağanak'),
      ],
    })

    const view = activityWeatherView(day, '2026-12-06', '09:00', '14:00', futureContext)

    expect(view.kind).toBe('text')
    if (view.kind !== 'text') return
    expect(view.text).toContain('Açık')
    expect(view.warning).toEqual({
      severity: 'warning',
      label: 'Yağış/sağanak',
      start: '13:00',
      end: '14:00',
    })
  })

  it('critical risk warning risklerden önce seçilir', () => {
    const day = makeDay({
      hours: [
        riskHour('10:00', '11:00', 'warning', 'rain', 'Yağış/sağanak'),
        riskHour('11:00', '12:00', 'critical', 'storm', 'Fırtına'),
      ],
    })

    const view = activityWeatherView(day, '2026-12-06', '10:00', '12:00', futureContext)

    expect(view).toMatchObject({
      kind: 'text',
      warning: { severity: 'critical', label: 'Fırtına', start: '11:00', end: '12:00' },
    })
  })

  it('aynı severityde tür önceliği uygulanır (rain > snow)', () => {
    const day = makeDay({
      hours: [
        riskHour('10:00', '11:00', 'warning', 'snow', 'Kar/kar sağanağı'),
        riskHour('11:00', '12:00', 'warning', 'rain', 'Yağış/sağanak'),
      ],
    })

    const view = activityWeatherView(day, '2026-12-06', '10:00', '12:00', futureContext)

    expect(view).toMatchObject({
      kind: 'text',
      warning: { severity: 'warning', label: 'Yağış/sağanak' },
    })
  })

  it('aynı türden ayrı saatlerde en erken blok seçilir', () => {
    const day = makeDay({
      hours: [
        riskHour('10:00', '11:00', 'warning', 'rain', 'Yağış/sağanak'),
        clearHour('11:00', '12:00'),
        riskHour('13:00', '14:00', 'warning', 'rain', 'Yağış/sağanak'),
      ],
    })

    const view = activityWeatherView(day, '2026-12-06', '10:00', '14:00', futureContext)

    expect(view).toMatchObject({
      kind: 'text',
      warning: { start: '10:00', end: '11:00' },
    })
  })

  it('bitişik aynı tür saatler tek aralıkta birleştirilir', () => {
    const day = makeDay({
      hours: [
        clearHour('11:00', '12:00'),
        riskHour('12:00', '13:00', 'warning', 'rain', 'Yağış/sağanak'),
        riskHour('13:00', '14:00', 'warning', 'rain', 'Yağış/sağanak'),
      ],
    })

    const view = activityWeatherView(day, '2026-12-06', '12:00', '14:00', futureContext)

    expect(view).toMatchObject({
      kind: 'text',
      warning: { start: '12:00', end: '14:00' },
    })
  })

  it('bugün geçmiş risk saati elenir', () => {
    const day = makeDay({
      hours: [
        riskHour('10:00', '11:00', 'warning', 'rain', 'Yağış/sağanak'),
        riskHour('14:00', '15:00', 'critical', 'storm', 'Fırtına'),
      ],
    })

    const view = activityWeatherView(day, '2026-12-06', '10:00', '15:00', {
      localDate: '2026-12-06',
      localNowMinutes: 12 * 60 + 30,
    })

    expect(view).toMatchObject({
      kind: 'text',
      warning: { severity: 'critical', label: 'Fırtına', start: '14:00', end: '15:00' },
    })
  })

  it('12:30\'da 12:00–13:00 dilimi geçerli kalır ve etiketi değişmez', () => {
    const day = makeDay({
      hours: [
        clearHour('11:00', '12:00'),
        riskHour('12:00', '13:00', 'warning', 'rain', 'Yağış/sağanak'),
      ],
    })

    const view = activityWeatherView(day, '2026-12-06', '11:00', '13:00', {
      localDate: '2026-12-06',
      localNowMinutes: 12 * 60 + 30,
    })

    expect(view).toMatchObject({
      kind: 'text',
      warning: { start: '12:00', end: '13:00' },
    })
    if (view.kind !== 'text' || !view.warning) throw new Error('uyarı bekleniyordu')
    expect(activityRiskWarningText(view.warning)).toBe('Uyarı 12:00–13:00 Yağış/sağanak')
  })

  it('endTime yoksa başlangıçtan sonraki bir saat varsayımı kullanılır', () => {
    const day = makeDay({
      hours: [riskHour('10:00', '11:00', 'warning', 'rain', 'Yağış/sağanak')],
    })

    const view = activityWeatherView(day, '2026-12-06', '10:00', null, futureContext)

    expect(view).toMatchObject({
      kind: 'text',
      warning: { start: '10:00', end: '11:00' },
    })
  })

  it('yalnızca info düzeyi uyarı üretmez', () => {
    const day = makeDay({
      hours: [
        {
          start: '10:00',
          end: '11:00',
          condition: 'clear',
          temperature: 8,
          precipitationProbability: 10,
          rainWarning: false,
          primaryAlert: { severity: 'info', type: 'cool', displayText: 'Serin hava' },
          displayText: '☀ Açık · 8°C',
        },
      ],
    })

    const view = activityWeatherView(day, '2026-12-06', '10:00', '11:00', futureContext)

    expect(view).toMatchObject({ kind: 'text', warning: null })
  })

  it('uyarı metni Türkçe, saatli ve okunabilir biçimde üretilir', () => {
    expect(
      activityRiskWarningText({ severity: 'warning', label: 'Yağış/sağanak', start: '12:00', end: '13:00' }),
    ).toBe('Uyarı 12:00–13:00 Yağış/sağanak')

    expect(
      activityRiskWarningText({ severity: 'critical', label: 'Fırtına', start: '14:00', end: '15:00' }),
    ).toBe('Önemli uyarı 14:00–15:00 Fırtına')
  })

  it('available günde condition unknown olsa da güvenilir critical risk uyarı üretir', () => {
    const day = makeDay({
      hours: [
        {
          start: '10:00',
          end: '11:00',
          condition: 'unknown',
          temperature: 40,
          precipitationProbability: null,
          rainWarning: false,
          primaryAlert: { severity: 'critical', type: 'extreme_heat', displayText: 'Aşırı sıcak' },
          displayText: 'Hava durumu alınamadı',
        },
      ],
    })

    const view = activityWeatherView(day, '2026-12-06', '10:00', '11:00', {
      localDate: '2026-12-05',
      localNowMinutes: 600,
    })

    expect(view).toEqual({
      kind: 'warning',
      warning: { severity: 'critical', label: 'Aşırı sıcak', start: '10:00', end: '11:00' },
    })
  })

  it('available günde condition unknown olsa da güvenilir warning risk uyarı üretir', () => {
    const day = makeDay({
      hours: [
        {
          start: '10:00',
          end: '11:00',
          condition: 'unknown',
          temperature: 4,
          precipitationProbability: null,
          rainWarning: false,
          primaryAlert: { severity: 'warning', type: 'cold', displayText: 'Çok soğuk' },
          displayText: 'Hava durumu alınamadı',
        },
      ],
    })

    const view = activityWeatherView(day, '2026-12-06', '10:00', '11:00', {
      localDate: '2026-12-05',
      localNowMinutes: 600,
    })

    expect(view).toEqual({
      kind: 'warning',
      warning: { severity: 'warning', label: 'Çok soğuk', start: '10:00', end: '11:00' },
    })
  })
})
