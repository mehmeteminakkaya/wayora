import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../app.ts'
import { loadConfig } from '../config.ts'
import { signSession } from '../lib/jwt.ts'
import { clearWeatherCache } from '../services/weather/cache.ts'
import * as itineraryModule from '../services/itinerary.ts'
import * as adapterModule from '../services/weather/open-meteo-adapter.ts'
import type { Db } from '../lib/prisma.ts'

const config = loadConfig({ DATABASE_URL: 'postgresql://x', NODE_ENV: 'test' })
const corsOrigin = 'http://localhost:5180'
const OWNER_ID = 'owner-1'
const TRIP_ID = 'trip-gen-1'
const LOUVRE_ID = 'catalog:paris:louvre'

function sessionCookie(userId: string): string {
  const token = signSession(userId, config.JWT_SECRET, config.JWT_EXPIRES_IN)
  return `${config.COOKIE_NAME}=${token}`
}

type PlaceRow = {
  id: string
  googlePlaceId: string
  name: string
  lat: number
  lng: number
  address: string | null
  rating: number | null
  types: string[]
}

type ActivityRow = {
  id: string
  tripDayId: string
  order: number
  title: string
  category: string
  startTime: string | null
  endTime: string | null
  estimatedCost: number | null
  placeId: string | null
  notes: string | null
}

type DayRow = {
  id: string
  tripId: string
  dayIndex: number
  date: Date
}

type TripRow = {
  id: string
  userId: string
  title: string
  destination: string
  startDate: Date
  endDate: Date
  budget: number | null
  currency: string
  status: string
  tips: string[]
  notes: string | null
  createdAt: Date
  updatedAt: Date
}

function makeFakeDb(options: { places?: PlaceRow[] } = {}) {
  const places = new Map<string, PlaceRow>()
  const placesByGoogle = new Map<string, PlaceRow>()
  for (const place of options.places ?? []) {
    places.set(place.id, place)
    placesByGoogle.set(place.googlePlaceId, place)
  }

  const activities = new Map<string, ActivityRow>()
  let activitySeq = 0
  let placeSeq = places.size

  const trip: TripRow = {
    id: TRIP_ID,
    userId: OWNER_ID,
    title: 'Paris Planı',
    destination: 'Paris',
    startDate: new Date('2026-12-06T00:00:00.000Z'),
    endDate: new Date('2026-12-07T00:00:00.000Z'),
    budget: 500,
    currency: 'EUR',
    status: 'draft',
    tips: [],
    notes: null,
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    updatedAt: new Date('2026-12-01T00:00:00.000Z'),
  }

  const days: DayRow[] = [
    { id: 'day-1', tripId: TRIP_ID, dayIndex: 1, date: new Date('2026-12-06T00:00:00.000Z') },
  ]

  function tripResponse() {
    return {
      ...trip,
      days: days
        .slice()
        .sort((a, b) => a.dayIndex - b.dayIndex)
        .map((day) => ({
          ...day,
          activities: [...activities.values()]
            .filter((activity) => activity.tripDayId === day.id)
            .sort((a, b) => a.order - b.order)
            .map((activity) => ({
              ...activity,
              place: activity.placeId ? (places.get(activity.placeId) ?? null) : null,
            })),
        })),
    }
  }

  const db = {
    trip: {
      async findFirst(args: { where: { id: string; userId: string } }) {
        if (args.where.id !== trip.id || args.where.userId !== trip.userId) return null
        return tripResponse()
      },
      async update(args: { where: { id: string }; data: Record<string, unknown> }) {
        if (args.where.id !== trip.id) throw new Error('Gezi bulunamadı')
        Object.assign(trip, args.data)
        trip.updatedAt = new Date()
        return tripResponse()
      },
    },
    preference: {
      async findUnique() {
        return null
      },
    },
    place: {
      async update(args: { where: { id: string }; data: Partial<PlaceRow> }) {
        const place = places.get(args.where.id)
        if (!place) throw new Error('Yer bulunamadı')
        Object.assign(place, args.data)
        return place
      },
      async upsert(args: {
        where: { googlePlaceId: string }
        create: Omit<PlaceRow, 'id'>
        update: Partial<PlaceRow>
      }) {
        const existing = placesByGoogle.get(args.where.googlePlaceId)
        if (existing) {
          Object.assign(existing, args.update)
          return existing
        }
        placeSeq += 1
        const place: PlaceRow = { id: `place-${placeSeq}`, ...args.create }
        places.set(place.id, place)
        placesByGoogle.set(place.googlePlaceId, place)
        return place
      },
    },
    tripDay: {
      async upsert(args: {
        where: { tripId_dayIndex: { tripId: string; dayIndex: number } }
        create: { tripId: string; dayIndex: number; date: Date }
        update: { date: Date }
      }) {
        const existing = days.find(
          (day) =>
            day.tripId === args.where.tripId_dayIndex.tripId &&
            day.dayIndex === args.where.tripId_dayIndex.dayIndex,
        )
        if (existing) {
          existing.date = args.update.date
          return existing
        }
        const day: DayRow = { id: `day-${args.where.tripId_dayIndex.dayIndex}`, ...args.create }
        days.push(day)
        return day
      },
      async deleteMany(args: { where: { tripId: string; dayIndex: { gt: number } } }) {
        const before = days.length
        for (let i = days.length - 1; i >= 0; i -= 1) {
          const day = days[i]!
          if (day.tripId === args.where.tripId && day.dayIndex > args.where.dayIndex.gt) {
            days.splice(i, 1)
          }
        }
        return { count: before - days.length }
      },
    },
    activity: {
      async deleteMany(args: { where: { tripDay: { tripId: string } } }) {
        const dayIds = new Set(days.filter((day) => day.tripId === args.where.tripDay.tripId).map((day) => day.id))
        let count = 0
        for (const [id, activity] of [...activities.entries()]) {
          if (dayIds.has(activity.tripDayId)) {
            activities.delete(id)
            count += 1
          }
        }
        return { count }
      },
      async createMany(args: { data: Array<Omit<ActivityRow, 'id'>> }) {
        for (const data of args.data) {
          activitySeq += 1
          activities.set(`act-${activitySeq}`, { id: `act-${activitySeq}`, ...data })
        }
        return { count: args.data.length }
      },
    },
    async $transaction<T>(callback: (tx: unknown) => Promise<T>): Promise<T> {
      return callback(db)
    },
  }

  return { db: db as unknown as Db, placesByGoogle, activities, trip }
}

function louvrePlan() {
  return {
    days: [
      {
        dayIndex: 1,
        date: '2026-12-06',
        activities: [
          {
            title: 'Louvre Müzesi',
            category: 'museum' as const,
            startTime: '09:00',
            endTime: '11:00',
            estimatedCost: 22,
            googlePlaceId: LOUVRE_ID,
          },
        ],
      },
    ],
    tips: [],
    totalEstimatedCost: 22,
  }
}

function providerResponseFor(dates: string[]) {
  const times: string[] = []
  const codes: number[] = []
  const temps: number[] = []
  const probs: number[] = []
  for (const date of dates) {
    for (let h = 0; h < 24; h += 1) {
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

describe('AI plan üretimi katalog koordinatını Place kaydına taşır', () => {
  beforeEach(() => {
    clearWeatherCache()
    vi.restoreAllMocks()
  })

  afterEach(() => {
    clearWeatherCache()
  })

  it('koordinatı CatalogExperience dışında olan yer, üretilen Trip Place kaydında gerçek koordinat taşır', async () => {
    vi.spyOn(itineraryModule, 'generateItinerary').mockResolvedValue({
      plan: louvrePlan(),
      meta: { provider: 'offline', model: 'wayora-offline', fallback: false, latencyMs: 0 },
    })

    const fake = makeFakeDb()
    const app = createApp({ corsOrigin, checkDb: async () => {}, db: fake.db, config })
    const cookie = sessionCookie(OWNER_ID)

    const res = await request(app)
      .post(`/api/trips/${TRIP_ID}/generate`)
      .set('Cookie', cookie)

    expect(res.status).toBe(200)
    const place = res.body.trip.days[0].activities[0].place
    expect(place.googlePlaceId).toBe(LOUVRE_ID)
    expect(place.lat).toBeCloseTo(48.8606)
    expect(place.lng).toBeCloseTo(2.3376)
  })

  it('plan yeniden üretildiğinde mevcut geçerli Place koordinatı aynen korunur', async () => {
    vi.spyOn(itineraryModule, 'generateItinerary').mockResolvedValue({
      plan: louvrePlan(),
      meta: { provider: 'offline', model: 'wayora-offline', fallback: false, latencyMs: 0 },
    })

    const fake = makeFakeDb({
      places: [
        {
          id: 'place-existing',
          googlePlaceId: LOUVRE_ID,
          name: 'Louvre Müzesi',
          lat: 48.86,
          lng: 2.34,
          address: 'Rue de Rivoli',
          rating: 4.8,
          types: ['museum'],
        },
      ],
    })
    const app = createApp({ corsOrigin, checkDb: async () => {}, db: fake.db, config })
    const cookie = sessionCookie(OWNER_ID)

    await request(app).post(`/api/trips/${TRIP_ID}/generate`).set('Cookie', cookie)
    await request(app).post(`/api/trips/${TRIP_ID}/generate`).set('Cookie', cookie)

    const place = fake.placesByGoogle.get(LOUVRE_ID)
    expect(place?.lat).toBe(48.86)
    expect(place?.lng).toBe(2.34)
  })

  it('mevcut eksik koordinatı katalogdaki bilinen koordinatla doldurur', async () => {
    vi.spyOn(itineraryModule, 'generateItinerary').mockResolvedValue({
      plan: louvrePlan(),
      meta: { provider: 'offline', model: 'wayora-offline', fallback: false, latencyMs: 0 },
    })

    const fake = makeFakeDb({
      places: [{
        id: 'place-existing',
        googlePlaceId: LOUVRE_ID,
        name: 'Louvre Müzesi',
        lat: 0,
        lng: 0,
        address: 'Rue de Rivoli',
        rating: 4.8,
        types: ['museum'],
      }],
    })
    const app = createApp({ corsOrigin, checkDb: async () => {}, db: fake.db, config })

    const res = await request(app)
      .post(`/api/trips/${TRIP_ID}/generate`)
      .set('Cookie', sessionCookie(OWNER_ID))

    expect(res.status).toBe(200)
    expect(fake.placesByGoogle.get(LOUVRE_ID)).toMatchObject({
      lat: 48.8606,
      lng: 2.3376,
    })
  })

  it('üretilen etkinlik weather endpointinde kendi konum grubuna dahil edilir', async () => {
    vi.spyOn(itineraryModule, 'generateItinerary').mockResolvedValue({
      plan: louvrePlan(),
      meta: { provider: 'offline', model: 'wayora-offline', fallback: false, latencyMs: 0 },
    })
    vi.spyOn(adapterModule, 'fetchWeather').mockResolvedValue(
      providerResponseFor(['2026-12-06', '2026-12-07']),
    )

    const fake = makeFakeDb()
    const app = createApp({ corsOrigin, checkDb: async () => {}, db: fake.db, config })
    const cookie = sessionCookie(OWNER_ID)

    const generated = await request(app)
      .post(`/api/trips/${TRIP_ID}/generate`)
      .set('Cookie', cookie)
    expect(generated.status).toBe(200)

    const placeId = generated.body.trip.days[0].activities[0].place.id as string

    const weather = await request(app)
      .get(`/api/trips/${TRIP_ID}/weather`)
      .set('Cookie', cookie)

    expect(weather.status).toBe(200)
    const location = weather.body.locations.find((item: { placeIds: string[] }) =>
      item.placeIds.includes(placeId),
    )
    expect(location).toBeDefined()
  })
})
