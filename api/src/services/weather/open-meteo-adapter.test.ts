import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchWeather } from './open-meteo-adapter.ts'

const input = {
  latitude: 41.0082,
  longitude: 28.9784,
  startDate: '2026-12-06',
  endDate: '2026-12-06',
}

function providerBody() {
  return {
    hourly: {
      time: ['2026-12-06T09:00'],
      weather_code: [0],
      temperature_2m: [12],
      precipitation_probability: [10],
      precipitation: [0],
    },
  }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Open-Meteo adapter', () => {
  it('geçerli yanıtı kabul eder ve provider URL parametrelerini gönderir', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(providerBody()), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await fetchWeather(input)

    expect(result.ok).toBe(true)
    const url = new URL(fetchMock.mock.calls[0]?.[0] as string)
    expect(url.searchParams.get('latitude')).toBe('41.0082')
    expect(url.searchParams.get('timezone')).toBe('auto')
    expect(url.searchParams.get('hourly')).toContain('precipitation_probability')
  })

  it('opsiyonel hourly dizileri eksik olsa da WMO verisini kabul eder', async () => {
    const body = providerBody()
    delete (body.hourly as Partial<typeof body.hourly>).temperature_2m
    delete (body.hourly as Partial<typeof body.hourly>).precipitation_probability
    delete (body.hourly as Partial<typeof body.hourly>).precipitation
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 200 })))

    const result = await fetchWeather(input)

    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data.hourly.weather_code).toEqual([0])
      expect(result.data.hourly.temperature_2m).toEqual([null])
      expect(result.data.hourly.precipitation_probability).toEqual([null])
      expect(result.data.hourly.precipitation).toEqual([null])
    }
  })

  it('diziler farklı uzunluktaysa geçersiz kabul eder', async () => {
    const body = providerBody()
    body.hourly.precipitation_probability = []
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 200 })))

    const result = await fetchWeather(input)

    expect(result).toEqual({ ok: false, error: 'invalid_response' })
  })

  it('zorunlu weather_code dizisi saatlerden kısaysa geçersiz kabul eder', async () => {
    const body = providerBody()
    body.hourly.weather_code = []
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 200 })))

    expect(await fetchWeather(input)).toEqual({ ok: false, error: 'invalid_response' })
  })

  it.each(['2026-12-06T25:00', '2026-02-30T09:00', '2026-12-06T09:61', 'bozuk']) (
    'geçersiz saat %s için yanıtı reddeder',
    async (time) => {
      const body = providerBody()
      body.hourly.time = [time]
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 200 })))

      expect(await fetchWeather(input)).toEqual({ ok: false, error: 'invalid_response' })
    },
  )

  it('429 durumunda retry yapmaz', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('', { status: 429 }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await fetchWeather(input)

    expect(result).toEqual({ ok: false, error: 'rate_limited' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('5xx durumunda bir kez retry yapar', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(providerBody()), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await fetchWeather(input)

    expect(result.ok).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('timeout/abort hatasını normalize eder', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('aborted', 'AbortError')))

    const result = await fetchWeather(input)

    expect(result).toEqual({ ok: false, error: 'timeout' })
  })
})
