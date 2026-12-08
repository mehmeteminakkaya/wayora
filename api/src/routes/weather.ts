import { Router } from 'express'
import type { RequestHandler } from 'express'
import type { Config } from '../config.ts'
import type { Db } from '../lib/prisma.ts'
import { requireAuth } from '../middleware/auth.ts'
import { HttpError } from '../middleware/error.ts'
import { findCatalogCity } from '../data/city-catalog.ts'
import { ATTRIBUTION, isValidPlaceCoordinate } from '../services/weather/rules.ts'
import { fetchWeather } from '../services/weather/open-meteo-adapter.ts'
import {
  normalizeLocationDays,
  unknownDay,
  unknownLocationDays,
} from '../services/weather/normalizer.ts'
import {
  getWeatherCache,
  setWeatherCache,
  weatherCacheKey,
} from '../services/weather/cache.ts'
import type { WeatherDay, WeatherLocation } from '../services/weather/types.ts'

const FETCH_CONCURRENCY = 4

type PlaceRecord = { id: string; lat: number; lng: number }
type ActivityRecord = { place: PlaceRecord | null }
type DayRecord = { activities: ActivityRecord[] }
type TripRecord = {
  destination: string
  startDate: Date
  endDate: Date
  days: DayRecord[]
}

function toDateString(value: Date): string {
  return value.toISOString().slice(0, 10)
}

function localDateString(timezone: string, now: Date): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const part = (type: string) => parts.find((value) => value.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

function forecastEndDate(localToday: string): string {
  const end = new Date(`${localToday}T00:00:00.000Z`)
  end.setUTCDate(end.getUTCDate() + 15)
  return toDateString(end)
}

function tripDateRange(startDate: Date, endDate: Date): string[] {
  const dates: string[] = []
  const cursor = new Date(startDate)
  cursor.setUTCHours(0, 0, 0, 0)
  const end = new Date(endDate)
  end.setUTCHours(0, 0, 0, 0)
  while (cursor <= end) {
    dates.push(cursor.toISOString().slice(0, 10))
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return dates
}

function coordinateKey(latitude: number, longitude: number): string {
  // Birebir sayısal eşitlik; yuvarlama yapılmaz.
  return `${latitude}:${longitude}`
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length)
  let cursor = 0
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor
      cursor += 1
      results[index] = await fn(items[index]!)
    }
  })
  await Promise.all(workers)
  return results
}

export function weatherRouter({
  db,
  config,
  limiter,
}: {
  db: Db
  config: Config
  limiter?: RequestHandler
}) {
  const router = Router()
  const auth = requireAuth({ secret: config.JWT_SECRET, cookieName: config.COOKIE_NAME })

  router.get(
    '/:tripId/weather',
    ...(limiter ? [limiter] : []),
    auth,
    async (req, res, next) => {
      const tripId = req.params['tripId'] as string
      const userId = req.userId!

      try {
        const trip = (await db.trip.findFirst({
          where: { id: tripId, userId },
          include: {
            days: {
              orderBy: { dayIndex: 'asc' },
              include: {
                activities: {
                  orderBy: { order: 'asc' },
                  include: { place: true },
                },
              },
            },
          },
        })) as unknown as TripRecord | null

        if (!trip) {
          throw new HttpError(404, 'TRIP_NOT_FOUND', 'Gezi bulunamadı veya size ait değil')
        }

        const catalogCity = findCatalogCity(trip.destination)
        if (!catalogCity) {
          throw new HttpError(422, 'WEATHER_LOCATION_MISSING', 'Bu şehir için hava konumu bulunamadı')
        }

        const tripDates = tripDateRange(trip.startDate, trip.endDate)
        const localToday = localDateString(catalogCity.timezone, new Date())
        const lastForecastDate = forecastEndDate(localToday)
        const forecastDates = tripDates.filter((date) => date >= localToday && date <= lastForecastDate)

        // Benzersiz geçerli koordinat çiftlerini tekilleştir; her Place.id doğru gruba bağlanır.
        const groups = new Map<
          string,
          { latitude: number; longitude: number; placeIds: Set<string> }
        >()
        for (const day of trip.days) {
          for (const activity of day.activities) {
            const place = activity.place
            if (!place) continue
            if (!isValidPlaceCoordinate(place.lat, place.lng)) continue
            const key = coordinateKey(place.lat, place.lng)
            let group = groups.get(key)
            if (!group) {
              group = { latitude: place.lat, longitude: place.lng, placeIds: new Set() }
              groups.set(key, group)
            }
            group.placeIds.add(place.id)
          }
        }

        const entries = [...groups.values()]
        const locations = await mapWithConcurrency(
          entries,
          FETCH_CONCURRENCY,
          async (group): Promise<WeatherLocation> => {
            if (forecastDates.length === 0) {
              return { placeIds: [...group.placeIds], days: unknownLocationDays(tripDates) }
            }
            const requestStartDate = forecastDates[0]!
            const requestEndDate = forecastDates.at(-1)!
            const cacheKey = weatherCacheKey(
              group.latitude,
              group.longitude,
              requestStartDate,
              requestEndDate,
            )
            let forecastDays: WeatherDay[] | null = getWeatherCache(cacheKey)
            if (!forecastDays) {
              const result = await fetchWeather({
                latitude: group.latitude,
                longitude: group.longitude,
                startDate: requestStartDate,
                endDate: requestEndDate,
              })
              forecastDays = result.ok
                ? normalizeLocationDays(result.data, forecastDates)
                : unknownLocationDays(forecastDates)
              if (result.ok) setWeatherCache(cacheKey, forecastDays)
            }
            const byDate = new Map(forecastDays.map((day) => [day.date, day]))
            const days = tripDates.map((date) => byDate.get(date) ?? unknownDay(date))
            return { placeIds: [...group.placeIds], days }
          },
        )

        res.json({
          source: 'open-meteo',
          attribution: ATTRIBUTION,
          city: {
            slug: catalogCity.slug,
            name: catalogCity.name,
            timezone: catalogCity.timezone,
          },
          locations,
        })
      } catch (err) {
        next(err)
      }
    },
  )

  return router
}
