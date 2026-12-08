import { describe, expect, it } from 'vitest'
import { CITY_CATALOG } from '../../data/city-catalog.ts'
import { isValidCoordinate, buildPrimaryAlert, wmoToCondition, temperatureAlert, precipitationAlert, conditionAlert, buildDisplayText } from './rules.ts'
import { normalizeLocationDays, unknownDay, unknownLocationDays } from './normalizer.ts'
import type { ProviderResponse } from './types.ts'

// --- Şehir koordinat testleri ---

describe('tüm katalog şehirlerinde geçerli koordinat var', () => {
  it('tüm 14 şehirde latitude ve longitude tanımlı', () => {
    expect(CITY_CATALOG).toHaveLength(14)
    for (const city of CITY_CATALOG) {
      expect(typeof city.latitude, `${city.slug} latitude`).toBe('number')
      expect(typeof city.longitude, `${city.slug} longitude`).toBe('number')
      expect(isValidCoordinate(city.latitude, city.longitude), `${city.slug} koordinat aralığı`).toBe(true)
    }
  })

  it('tüm 14 şehirde IANA timezone tanımlı', () => {
    for (const city of CITY_CATALOG) {
      expect(typeof city.timezone, `${city.slug} timezone`).toBe('string')
      expect(city.timezone, `${city.slug} timezone`).toMatch(/^[A-Za-z]+\/[A-Za-z_-]+$/)
    }
  })
})

describe('koordinat doğrulama', () => {
  it('geçerli koordinatları kabul eder', () => {
    expect(isValidCoordinate(41.0082, 28.9784)).toBe(true)
    expect(isValidCoordinate(0, 0)).toBe(true)
    expect(isValidCoordinate(-90, -180)).toBe(true)
    expect(isValidCoordinate(90, 180)).toBe(true)
  })

  it('geçersiz latitude reddeder', () => {
    expect(isValidCoordinate(91, 0)).toBe(false)
    expect(isValidCoordinate(-91, 0)).toBe(false)
  })

  it('geçersiz longitude reddeder', () => {
    expect(isValidCoordinate(0, 181)).toBe(false)
    expect(isValidCoordinate(0, -181)).toBe(false)
  })
})

// --- WMO kodu normalizasyon testleri ---

describe('wmoToCondition', () => {
  it('0-1 → clear', () => {
    expect(wmoToCondition(0)).toBe('clear')
    expect(wmoToCondition(1)).toBe('clear')
  })

  it('2-3 → cloudy', () => {
    expect(wmoToCondition(2)).toBe('cloudy')
    expect(wmoToCondition(3)).toBe('cloudy')
  })

  it('45-48 → cloudy', () => {
    expect(wmoToCondition(45)).toBe('cloudy')
    expect(wmoToCondition(48)).toBe('cloudy')
  })

  it('51-67 → rain', () => {
    expect(wmoToCondition(51)).toBe('rain')
    expect(wmoToCondition(61)).toBe('rain')
    expect(wmoToCondition(67)).toBe('rain')
  })

  it('71-77 → snow', () => {
    expect(wmoToCondition(71)).toBe('snow')
    expect(wmoToCondition(77)).toBe('snow')
  })

  it('80-82 → rain', () => {
    expect(wmoToCondition(80)).toBe('rain')
    expect(wmoToCondition(82)).toBe('rain')
  })

  it('85-86 → snow', () => {
    expect(wmoToCondition(85)).toBe('snow')
    expect(wmoToCondition(86)).toBe('snow')
  })

  it('95-99 → storm', () => {
    expect(wmoToCondition(95)).toBe('storm')
    expect(wmoToCondition(99)).toBe('storm')
  })

  it('null → unknown', () => {
    expect(wmoToCondition(null)).toBe('unknown')
  })

  it('bilinmeyen kod → unknown', () => {
    expect(wmoToCondition(50)).toBe('unknown')
    expect(wmoToCondition(100)).toBe('unknown')
  })
})

// --- Sıcaklık eşik testleri ---

describe('temperatureAlert', () => {
  it('0°C ve altı → freezing/critical', () => {
    const alert = temperatureAlert(0)
    expect(alert?.type).toBe('freezing')
    expect(alert?.severity).toBe('critical')
  })

  it('-5°C → freezing/critical', () => {
    const alert = temperatureAlert(-5)
    expect(alert?.type).toBe('freezing')
    expect(alert?.severity).toBe('critical')
  })

  it('5°C → cold/warning', () => {
    const alert = temperatureAlert(5)
    expect(alert?.type).toBe('cold')
    expect(alert?.severity).toBe('warning')
  })

  it('1°C → cold/warning', () => {
    const alert = temperatureAlert(1)
    expect(alert?.type).toBe('cold')
    expect(alert?.severity).toBe('warning')
  })

  it('8°C → cool/info', () => {
    const alert = temperatureAlert(8)
    expect(alert?.type).toBe('cool')
    expect(alert?.severity).toBe('info')
  })

  it('11°C-34°C → uyarı yok', () => {
    expect(temperatureAlert(11)).toBeNull()
    expect(temperatureAlert(20)).toBeNull()
    expect(temperatureAlert(34)).toBeNull()
  })

  it('35°C → hot/warning', () => {
    const alert = temperatureAlert(35)
    expect(alert?.type).toBe('hot')
    expect(alert?.severity).toBe('warning')
  })

  it('40°C → extreme_heat/critical', () => {
    const alert = temperatureAlert(40)
    expect(alert?.type).toBe('extreme_heat')
    expect(alert?.severity).toBe('critical')
  })

  it('null → null', () => {
    expect(temperatureAlert(null)).toBeNull()
  })
})

// --- Yağış eşik testleri ---

describe('precipitationAlert', () => {
  it('%50-79 → Yağış ihtimali yüksek', () => {
    const alert = precipitationAlert(50)
    expect(alert?.type).toBe('precipitation_probability')
    expect(alert?.text).toContain('Yağış ihtimali yüksek')
  })

  it('%80+ → Yağış ihtimali çok yüksek', () => {
    const alert = precipitationAlert(80)
    expect(alert?.text).toContain('Yağış ihtimali çok yüksek')
  })

  it('%49 → uyarı yok', () => {
    expect(precipitationAlert(49)).toBeNull()
  })

  it('null → null', () => {
    expect(precipitationAlert(null)).toBeNull()
  })
})

// --- Durum uyarı testleri ---

describe('conditionAlert', () => {
  it('storm → critical', () => {
    const a = conditionAlert('storm')
    expect(a?.severity).toBe('critical')
    expect(a?.type).toBe('storm')
  })

  it('rain → warning', () => {
    const a = conditionAlert('rain')
    expect(a?.type).toBe('rain')
    expect(a?.severity).toBe('warning')
  })

  it('snow → warning', () => {
    const a = conditionAlert('snow')
    expect(a?.type).toBe('snow')
  })

  it('clear/cloudy/unknown → null', () => {
    expect(conditionAlert('clear')).toBeNull()
    expect(conditionAlert('cloudy')).toBeNull()
    expect(conditionAlert('unknown')).toBeNull()
  })
})

// --- primaryAlert öncelik testleri ---

describe('buildPrimaryAlert tek displayText üretir', () => {
  it('fırtına + soğuk → fırtına önce gelir', () => {
    const alert = buildPrimaryAlert('storm', 2, 80)
    expect(alert?.type).toBe('storm')
    expect(alert?.severity).toBe('critical')
  })

  it('yağmur + yüksek olasılık → yağmur önce gelir', () => {
    const alert = buildPrimaryAlert('rain', 15, 80)
    expect(alert?.type).toBe('rain')
  })

  it('açık hava + yüksek olasılık → yağış ihtimali', () => {
    const alert = buildPrimaryAlert('clear', 15, 70)
    expect(alert?.type).toBe('precipitation_probability')
  })

  it('açık hava, normal sıcaklık, düşük olasılık → uyarı yok', () => {
    expect(buildPrimaryAlert('clear', 20, 10)).toBeNull()
    expect(buildPrimaryAlert('cloudy', 15, null)).toBeNull()
  })

  it('don riski → critical/freezing önce gelir', () => {
    const alert = buildPrimaryAlert('rain', 0, 80)
    // rain priority=70, freezing priority=80 → freezing wins
    expect(alert?.type).toBe('freezing')
    expect(alert?.severity).toBe('critical')
  })

  it('don riski tek başına → critical/freezing', () => {
    const alert = buildPrimaryAlert('clear', 0, 10)
    expect(alert?.type).toBe('freezing')
    expect(alert?.severity).toBe('critical')
  })
})

// --- displayText testleri ---

describe('buildDisplayText', () => {
  it('açık hava, normal sıcaklık → ikon ve label', () => {
    expect(buildDisplayText('clear', 10, 20)).toBe('☀ Açık · 10–20°C')
  })

  it('bulutlu + yağış ihtimali → doğru metin', () => {
    const text = buildDisplayText('cloudy', 10, 15)
    expect(text).toBe('☁ Bulutlu · 10–15°C')
    expect(text).not.toContain('Yağış ihtimali yüksek')
  })

  it('yağmurlu WMO kodu → Yağmurlu label', () => {
    const text = buildDisplayText('rain', 10, 15)
    expect(text).toContain('Yağmurlu')
  })

  it('fırtına → Fırtına label', () => {
    const text = buildDisplayText('storm', 9, 12)
    expect(text).toContain('Fırtına')
  })

  it('unknown → Hava durumu alınamadı', () => {
    expect(buildDisplayText('unknown', null, null)).toBe('Hava durumu alınamadı')
  })

  it('sıcaklık null ise sıcaklık gösterilmez', () => {
    const text = buildDisplayText('rain', null, null)
    expect(text).not.toContain('°C')
    expect(text).toContain('Yağmurlu')
  })
})

// --- Normalize testleri ---

function makeProvider(dates: string[], code: number, temp: number, prob: number): ProviderResponse {
  const times: string[] = []
  const codes: number[] = []
  const temps: number[] = []
  const probs: number[] = []

  for (const date of dates) {
    for (let h = 0; h < 24; h++) {
      times.push(`${date}T${String(h).padStart(2, '0')}:00`)
      codes.push(code)
      temps.push(temp)
      probs.push(prob)
    }
  }

  return {
    hourly: {
      time: times,
      weather_code: codes,
      temperature_2m: temps,
      precipitation_probability: probs,
      precipitation: probs.map(() => 0),
    },
  }
}

describe('normalizeLocationDays', () => {
  it('günleri yalnızca tarih ve saatlik veriler olarak döndürür', () => {
    const provider = makeProvider(['2026-12-06'], 61, 12, 80)
    const days = normalizeLocationDays(provider, ['2026-12-06'])
    const day = days[0]!
    expect(day.status).toBe('available')
    expect(day).toEqual({
      date: '2026-12-06',
      status: 'available',
      hours: expect.any(Array),
    })
    expect(day.hours[0]?.condition).toBe('rain')
    expect(day.hours[0]?.rainWarning).toBe(true)
  })

  it('9 günlük Trip için tüm günleri döndürür', () => {
    const dates = Array.from({ length: 9 }, (_, i) => {
      const d = new Date('2026-12-01')
      d.setUTCDate(d.getUTCDate() + i)
      return d.toISOString().slice(0, 10)
    })
    const provider = makeProvider(dates, 1, 18, 5)
    const days = normalizeLocationDays(provider, dates)
    expect(days).toHaveLength(9)
  })

  it('provider veri içermeyen gün → unknown', () => {
    const provider = makeProvider(['2026-12-06'], 0, 20, 5)
    const days = normalizeLocationDays(provider, ['2026-12-06', '2026-12-07'])
    expect(days[0]?.status).toBe('available')
    expect(days[1]?.status).toBe('unknown')
  })

  it('saatlik veri içinde hours listesi üretilir', () => {
    const provider = makeProvider(['2026-12-06'], 0, 15, 5)
    const days = normalizeLocationDays(provider, ['2026-12-06'])
    const day = days[0]!
    expect(day.hours.length).toBeGreaterThan(0)
    expect(day.hours[0]).toMatchObject({ start: expect.any(String), end: expect.any(String) })
  })
})

describe('unknownLocationDays', () => {
  it('tüm günleri unknown döndürür', () => {
    const days = unknownLocationDays(['2026-12-06', '2026-12-07'])
    expect(days).toHaveLength(2)
    expect(days.every((day) => day.status === 'unknown' && day.hours.length === 0)).toBe(true)
  })
})

describe('unknownDay', () => {
  it('tüm alanlar boş/null', () => {
    const day = unknownDay('2026-12-06')
    expect(day.status).toBe('unknown')
    expect(day.hours).toHaveLength(0)
  })
})
