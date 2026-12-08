import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../app.ts'
import { loadConfig } from '../config.ts'
import { signSession } from '../lib/jwt.ts'
import { clearWeatherCache } from '../services/weather/cache.ts'
import * as adapterModule from '../services/weather/open-meteo-adapter.ts'

const config = loadConfig({ DATABASE_URL: 'postgresql://x', NODE_ENV: 'test' })
const corsOrigin = 'http://localhost:5180'

const OWNER_ID = 'owner-1'
const OTHER_ID = 'other-99'
const TRIP_ID = 'trip-weather-1'

function sessionCookie(userId: string): string {
  const token = signSession(userId, config.JWT_SECRET, config.JWT_EXPIRES_IN)
  return `${config.COOKIE_NAME}=${token}`
}

type PlaceRecord = {
  id: string
  googlePlaceId: string
  name: string
  lat: number
  lng: number
  address: string | null
  rating: number | null
}

type ActivityRecord = {
  id: string
  order: number
  title: string
  category: string
  startTime: string | null
  endTime: string | null
  estimatedCost: number | null
  placeId: string | null
  notes: string | null
  place: PlaceRecord | null
}

function makePlace(overrides: Partial<PlaceRecord> = {}): PlaceRecord {
  return {
    id: 'place-1',
    googlePlaceId: 'catalog:istanbul:ayasofya',
    name: 'Ayasofya',
    lat: 41.0086,
    lng: 28.9802,
    address: 'Sultanahmet',
    rating: 4.8,
    ...overrides,
  }
}

function makeActivity(overrides: Partial<ActivityRecord> = {}): ActivityRecord {
  return {
    id: 'activity-1',
    order: 0,
    title: 'Ayasofya',
    category: 'landmark',
    startTime: '09:00',
    endTime: '11:00',
    estimatedCost: 25,
    placeId: 'place-1',
    notes: null,
    place: makePlace(),
    ...overrides,
  }
}

function makeTrip(overrides: Record<string, unknown> = {}) {
  return {
    id: TRIP_ID,
    userId: OWNER_ID,
    title: 'İstanbul Turu',
    destination: 'İstanbul',
    startDate: new Date('2026-12-06T00:00:00.000Z'),
    endDate: new Date('2026-12-08T00:00:00.000Z'),
    days: [
      {
        id: 'day-1',
        dayIndex: 1,
        date: new Date('2026-12-06T00:00:00.000Z'),
        activities: [makeActivity()],
      },
    ],
    ...overrides,
  }
}

function makeDb(trips: Record<string, ReturnType<typeof makeTrip>>) {
  return {
    trip: {
      findFirst: vi.fn(async (args: { where: { id: string; userId: string } }) => {
        const trip = trips[args.where.id]
        if (!trip || args.where.userId !== trip.userId) return null
        return trip
      }),
    },
  }
}

function providerResponseFor(dates: string[]) {
  const times: string[] = []
  const codes: number[] = []
  const temps: number[] = []
  const probs: number[] = []
  for (const date of dates) {
    for (let h = 0; h < 24; h++) {
      times.push(`${date}T${String(h).padStart(2, '0')}:00`)
      codes.push(1)
      temps.push(15)
      probs.push(10)
    }
  }
  return {
    ok: true as const,
    data: {
      hourly: {
        time: times,
        weather_code: codes,
        temperature_2m: temps,
        precipitation_probability: probs,
        precipitation: probs.map(() => 0),
      },
    },
  }
}

const DATES = ['2026-12-06', '2026-12-07', '2026-12-08']

describe('GET /api/trips/:tripId/weather', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-06T12:00:00.000Z'))
    clearWeatherCache()
    vi.restoreAllMocks()
  })

  afterEach(() => {
    clearWeatherCache()
    vi.useRealTimers()
  })

  it('oturum yokken 401 döner', async () => {
    const app = createApp({ corsOrigin, checkDb: async () => {}, db: makeDb({}) as never, config })
    const res = await request(app).get(`/api/trips/${TRIP_ID}/weather`)
    expect(res.status).toBe(401)
    expect(res.body.error.code).toBe('UNAUTHORIZED')
  })

  it('başka kullanıcının Trip\'i için 404 döner ve provider çağrısı yapılmaz', async () => {
    const fetchSpy = vi.spyOn(adapterModule, 'fetchWeather')
    const app = createApp({ corsOrigin, checkDb: async () => {}, db: makeDb({}) as never, config })
    const res = await request(app)
      .get(`/api/trips/${TRIP_ID}/weather`)
      .set('Cookie', sessionCookie(OTHER_ID))
    expect(res.status).toBe(404)
    expect(res.body.error.code).toBe('TRIP_NOT_FOUND')
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('bilinmeyen destinasyon için WEATHER_LOCATION_MISSING döner', async () => {
    const trip = makeTrip({ destination: 'Bilinmeyen Şehir 999' })
    const app = createApp({ corsOrigin, checkDb: async () => {}, db: makeDb({ [TRIP_ID]: trip }) as never, config })
    const res = await request(app)
      .get(`/api/trips/${TRIP_ID}/weather`)
      .set('Cookie', sessionCookie(OWNER_ID))
    expect(res.status).toBe(422)
    expect(res.body.error.code).toBe('WEATHER_LOCATION_MISSING')
  })

  it('geçerli konumu olmayan aktivitede provider çağrılmaz ve locations boş döner', async () => {
    const fetchSpy = vi.spyOn(adapterModule, 'fetchWeather')
    const trip = makeTrip({
      days: [
        {
          id: 'day-1',
          dayIndex: 1,
          date: new Date('2026-12-06T00:00:00.000Z'),
          activities: [
            makeActivity({ id: 'a1', place: null }),
            makeActivity({ id: 'a2', place: makePlace({ id: 'p2', lat: 0, lng: 0 }) }),
            makeActivity({ id: 'a3', place: makePlace({ id: 'p3', lat: 91, lng: 28 }) }),
          ],
        },
      ],
    })
    const app = createApp({ corsOrigin, checkDb: async () => {}, db: makeDb({ [TRIP_ID]: trip }) as never, config })
    const res = await request(app)
      .get(`/api/trips/${TRIP_ID}/weather`)
      .set('Cookie', sessionCookie(OWNER_ID))
    expect(res.status).toBe(200)
    expect(res.body.locations).toEqual([])
    expect(res.body.city.timezone).toBe('Europe/Istanbul')
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('farklı koordinatlı aktiviteler ayrı tahmin alır', async () => {
    const fetchSpy = vi.spyOn(adapterModule, 'fetchWeather').mockResolvedValue(providerResponseFor(DATES))
    const trip = makeTrip({
      days: [
        {
          id: 'day-1',
          dayIndex: 1,
          date: new Date('2026-12-06T00:00:00.000Z'),
          activities: [
            makeActivity({ id: 'a1', place: makePlace({ id: 'p1', lat: 41.0086, lng: 28.9802 }) }),
            makeActivity({ id: 'a2', place: makePlace({ id: 'p2', lat: 41.0115, lng: 28.9833 }) }),
          ],
        },
      ],
    })
    const app = createApp({ corsOrigin, checkDb: async () => {}, db: makeDb({ [TRIP_ID]: trip }) as never, config })
    const res = await request(app)
      .get(`/api/trips/${TRIP_ID}/weather`)
      .set('Cookie', sessionCookie(OWNER_ID))

    expect(res.status).toBe(200)
    expect(res.body.locations).toHaveLength(2)
    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })

  it('birebir aynı koordinatlı farklı Place kayıtları tek tahmini paylaşır', async () => {
    const fetchSpy = vi.spyOn(adapterModule, 'fetchWeather').mockResolvedValue(providerResponseFor(DATES))
    const trip = makeTrip({
      days: [
        {
          id: 'day-1',
          dayIndex: 1,
          date: new Date('2026-12-06T00:00:00.000Z'),
          activities: [
            makeActivity({ id: 'a1', place: makePlace({ id: 'p1', lat: 41.0, lng: 28.0 }) }),
            makeActivity({ id: 'a2', place: makePlace({ id: 'p2', lat: 41.0, lng: 28.0 }) }),
          ],
        },
      ],
    })
    const app = createApp({ corsOrigin, checkDb: async () => {}, db: makeDb({ [TRIP_ID]: trip }) as never, config })
    const res = await request(app)
      .get(`/api/trips/${TRIP_ID}/weather`)
      .set('Cookie', sessionCookie(OWNER_ID))

    expect(res.status).toBe(200)
    expect(res.body.locations).toHaveLength(1)
    expect(res.body.locations[0].placeIds.sort()).toEqual(['p1', 'p2'])
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('birbirine çok yakın ama farklı koordinatlar ayrı tahmin alır', async () => {
    const fetchSpy = vi.spyOn(adapterModule, 'fetchWeather').mockResolvedValue(providerResponseFor(DATES))
    const trip = makeTrip({
      days: [
        {
          id: 'day-1',
          dayIndex: 1,
          date: new Date('2026-12-06T00:00:00.000Z'),
          activities: [
            makeActivity({ id: 'a1', place: makePlace({ id: 'p1', lat: 41.0000001, lng: 28.0000001 }) }),
            makeActivity({ id: 'a2', place: makePlace({ id: 'p2', lat: 41.0000002, lng: 28.0000002 }) }),
          ],
        },
      ],
    })
    const app = createApp({ corsOrigin, checkDb: async () => {}, db: makeDb({ [TRIP_ID]: trip }) as never, config })
    const res = await request(app)
      .get(`/api/trips/${TRIP_ID}/weather`)
      .set('Cookie', sessionCookie(OWNER_ID))

    expect(res.status).toBe(200)
    expect(res.body.locations).toHaveLength(2)
    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })

  it('bir konumun provider hatası yalnızca o konumu unknown yapar', async () => {
    vi.spyOn(adapterModule, 'fetchWeather').mockImplementation(async (input) => {
      if (input.latitude === 41.0086) return providerResponseFor(DATES)
      return { ok: false as const, error: 'timeout' as const }
    })
    const trip = makeTrip({
      days: [
        {
          id: 'day-1',
          dayIndex: 1,
          date: new Date('2026-12-06T00:00:00.000Z'),
          activities: [
            makeActivity({ id: 'a1', place: makePlace({ id: 'p1', lat: 41.0086, lng: 28.9802 }) }),
            makeActivity({ id: 'a2', place: makePlace({ id: 'p2', lat: 41.0115, lng: 28.9833 }) }),
          ],
        },
      ],
    })
    const app = createApp({ corsOrigin, checkDb: async () => {}, db: makeDb({ [TRIP_ID]: trip }) as never, config })
    const res = await request(app)
      .get(`/api/trips/${TRIP_ID}/weather`)
      .set('Cookie', sessionCookie(OWNER_ID))

    expect(res.status).toBe(200)
    const locations = res.body.locations as Array<{ placeIds: string[]; days: Array<{ status: string }> }>
    expect(locations).toHaveLength(2)
    const ok = locations.find((loc) => loc.placeIds.includes('p1'))
    const failed = locations.find((loc) => loc.placeIds.includes('p2'))
    expect(ok?.days.every((day) => day.status === 'available')).toBe(true)
    expect(failed?.days.every((day) => day.status === 'unknown')).toBe(true)
  })

  it('response locations sözleşmesini taşır; eski days ve günlük özet alanları yoktur', async () => {
    vi.spyOn(adapterModule, 'fetchWeather').mockResolvedValue(providerResponseFor(DATES))
    const app = createApp({ corsOrigin, checkDb: async () => {}, db: makeDb({ [TRIP_ID]: makeTrip() }) as never, config })
    const res = await request(app)
      .get(`/api/trips/${TRIP_ID}/weather`)
      .set('Cookie', sessionCookie(OWNER_ID))

    expect(res.status).toBe(200)
    expect(res.body.source).toBe('open-meteo')
    expect(res.body.attribution).toBeTruthy()
    expect(res.body.city.timezone).toBe('Europe/Istanbul')
    expect(res.body.locations).toHaveLength(1)
    expect(res.body.days).toBeUndefined()

    const location = res.body.locations[0]
    expect(location).toHaveProperty('placeIds')
    expect(location).toHaveProperty('days')
    for (const day of location.days) {
      expect(day).toHaveProperty('date')
      expect(day).toHaveProperty('status')
      expect(day).toHaveProperty('hours')
      expect(day).not.toHaveProperty('temperatureMin')
      expect(day).not.toHaveProperty('temperatureMax')
      expect(day).not.toHaveProperty('primaryAlert')
      expect(day).not.toHaveProperty('condition')
    }
  })

  it('cache hit: aynı trip için provider fetch tek kez yapılır', async () => {
    const fetchSpy = vi.spyOn(adapterModule, 'fetchWeather').mockResolvedValue(providerResponseFor(DATES))
    const app = createApp({ corsOrigin, checkDb: async () => {}, db: makeDb({ [TRIP_ID]: makeTrip() }) as never, config })
    const cookie = sessionCookie(OWNER_ID)

    await request(app).get(`/api/trips/${TRIP_ID}/weather`).set('Cookie', cookie)
    await request(app).get(`/api/trips/${TRIP_ID}/weather`).set('Cookie', cookie)

    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('aynı koordinat ve tarih aralığı farklı Triplerde cache paylaşır; placeIds güncel Trip\'ten gelir', async () => {
    const fetchSpy = vi.spyOn(adapterModule, 'fetchWeather').mockResolvedValue(providerResponseFor(DATES))
    const tripA = makeTrip({
      id: 'trip-a',
      days: [
        {
          id: 'day-1',
          dayIndex: 1,
          date: new Date('2026-12-06T00:00:00.000Z'),
          activities: [makeActivity({ id: 'a1', place: makePlace({ id: 'place-a', lat: 41.0, lng: 28.0 }) })],
        },
      ],
    })
    const tripB = makeTrip({
      id: 'trip-b',
      days: [
        {
          id: 'day-1',
          dayIndex: 1,
          date: new Date('2026-12-06T00:00:00.000Z'),
          activities: [makeActivity({ id: 'b1', place: makePlace({ id: 'place-b', lat: 41.0, lng: 28.0 }) })],
        },
      ],
    })
    const app = createApp({ corsOrigin, checkDb: async () => {}, db: makeDb({ 'trip-a': tripA, 'trip-b': tripB }) as never, config })

    const first = await request(app).get('/api/trips/trip-a/weather').set('Cookie', sessionCookie(OWNER_ID))
    const second = await request(app).get('/api/trips/trip-b/weather').set('Cookie', sessionCookie(OWNER_ID))

    expect(first.body.locations[0].placeIds).toEqual(['place-a'])
    expect(second.body.locations[0].placeIds).toEqual(['place-b'])
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('çok günlü Trip için her konum tüm günleri döndürür', async () => {
    const dates = Array.from({ length: 9 }, (_, i) => {
      const d = new Date('2026-12-01')
      d.setUTCDate(d.getUTCDate() + i)
      return d.toISOString().slice(0, 10)
    })
    vi.spyOn(adapterModule, 'fetchWeather').mockResolvedValue(providerResponseFor(dates))
    const trip = makeTrip({
      destination: 'İstanbul',
      startDate: new Date('2026-12-01T00:00:00.000Z'),
      endDate: new Date('2026-12-09T00:00:00.000Z'),
    })
    const app = createApp({ corsOrigin, checkDb: async () => {}, db: makeDb({ [TRIP_ID]: trip }) as never, config })
    const res = await request(app)
      .get(`/api/trips/${TRIP_ID}/weather`)
      .set('Cookie', sessionCookie(OWNER_ID))
    expect(res.status).toBe(200)
    expect(res.body.locations[0].days).toHaveLength(9)
  })

  it('21 günlük gezide yalnızca tahmin ufkunu ister ve sonraki günleri unknown döndürür', async () => {
    const dates = Array.from({ length: 21 }, (_, i) => {
      const day = new Date('2026-12-06T00:00:00.000Z')
      day.setUTCDate(day.getUTCDate() + i)
      return day.toISOString().slice(0, 10)
    })
    const fetchSpy = vi.spyOn(adapterModule, 'fetchWeather')
      .mockResolvedValue(providerResponseFor(dates.slice(0, 16)))
    const trip = makeTrip({
      endDate: new Date('2026-12-26T00:00:00.000Z'),
    })
    const app = createApp({ corsOrigin, checkDb: async () => {}, db: makeDb({ [TRIP_ID]: trip }) as never, config })

    const res = await request(app)
      .get(`/api/trips/${TRIP_ID}/weather`)
      .set('Cookie', sessionCookie(OWNER_ID))

    expect(res.status).toBe(200)
    expect(fetchSpy).toHaveBeenCalledWith(expect.objectContaining({
      startDate: '2026-12-06',
      endDate: '2026-12-21',
    }))
    const days = res.body.locations[0].days as Array<{ date: string; status: string; hours: unknown[] }>
    expect(days).toHaveLength(21)
    expect(days[15]).toMatchObject({ date: '2026-12-21', status: 'available' })
    expect(days.slice(16)).toEqual(dates.slice(16).map((date) => ({ date, status: 'unknown', hours: [] })))
  })

  it('tamamı tahmin ufku dışındaki gezi için provider çağırmaz', async () => {
    const fetchSpy = vi.spyOn(adapterModule, 'fetchWeather')
    const trip = makeTrip({
      startDate: new Date('2027-01-01T00:00:00.000Z'),
      endDate: new Date('2027-01-03T00:00:00.000Z'),
    })
    const app = createApp({ corsOrigin, checkDb: async () => {}, db: makeDb({ [TRIP_ID]: trip }) as never, config })

    const res = await request(app)
      .get(`/api/trips/${TRIP_ID}/weather`)
      .set('Cookie', sessionCookie(OWNER_ID))

    expect(res.status).toBe(200)
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(res.body.locations[0].days).toEqual([
      { date: '2027-01-01', status: 'unknown', hours: [] },
      { date: '2027-01-02', status: 'unknown', hours: [] },
      { date: '2027-01-03', status: 'unknown', hours: [] },
    ])
  })

  it('ufkun ortasında başlayan gezide yalnızca kalan tahmin günlerini ister', async () => {
    const dates = Array.from({ length: 21 }, (_, i) => {
      const day = new Date('2026-12-16T00:00:00.000Z')
      day.setUTCDate(day.getUTCDate() + i)
      return day.toISOString().slice(0, 10)
    })
    const fetchSpy = vi.spyOn(adapterModule, 'fetchWeather')
      .mockResolvedValue(providerResponseFor(dates.slice(0, 6)))
    const trip = makeTrip({
      startDate: new Date('2026-12-16T00:00:00.000Z'),
      endDate: new Date('2027-01-05T00:00:00.000Z'),
    })
    const app = createApp({ corsOrigin, checkDb: async () => {}, db: makeDb({ [TRIP_ID]: trip }) as never, config })

    const res = await request(app)
      .get(`/api/trips/${TRIP_ID}/weather`)
      .set('Cookie', sessionCookie(OWNER_ID))

    expect(res.status).toBe(200)
    expect(fetchSpy).toHaveBeenCalledWith(expect.objectContaining({
      startDate: '2026-12-16', endDate: '2026-12-21',
    }))
    const days = res.body.locations[0].days as Array<{ status: string }>
    expect(days).toHaveLength(21)
    expect(days.slice(0, 6).every((day) => day.status === 'available')).toBe(true)
    expect(days.slice(6).every((day) => day.status === 'unknown')).toBe(true)
  })
})
