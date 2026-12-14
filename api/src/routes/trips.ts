import { Router } from 'express'
import type { RequestHandler } from 'express'
import { z } from 'zod'
import type { Config } from '../config.ts'
import { findCandidates } from '../data/places.ts'
import { catalogCoordinateForPlace } from '../services/city-catalog.ts'
import { isValidPlaceCoordinate } from '../services/weather/rules.ts'
import { ACTIVITY_CATEGORIES } from '../domain.ts'
import { buildTripCalendar, icsFileName } from '../lib/ics.ts'
import { toNumber } from '../lib/serialize.ts'
import type { Db } from '../lib/prisma.ts'
import { serializeTrip } from '../lib/trip-serializer.ts'
import { requireAuth } from '../middleware/auth.ts'
import { HttpError, parseOrThrow } from '../middleware/error.ts'
import { dayCount, generateItinerary, type ItineraryPreferences } from '../services/itinerary.ts'

const tripInclude = {
  days: {
    orderBy: { dayIndex: 'asc' },
    include: {
      activities: {
        orderBy: { order: 'asc' },
        include: { place: true },
      },
    },
  },
} as const

const dateOnly = z.coerce.date()
const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/

const createTripSchema = z
  .object({
    title: z.string().trim().min(1, 'Başlık gerekli').max(120),
    destination: z.string().trim().min(2, 'Destinasyon gerekli').max(120),
    startDate: dateOnly,
    endDate: dateOnly,
    budget: z.coerce.number().nonnegative().max(1_000_000).nullable().optional(),
    currency: z.string().trim().length(3).toUpperCase().default('EUR'),
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.endDate < value.startDate) {
      ctx.addIssue({ code: 'custom', path: ['endDate'], message: 'Bitiş tarihi başlangıçtan önce olamaz' })
      return
    }
    if (dayCount(value.startDate, value.endDate) > 21) {
      ctx.addIssue({ code: 'custom', path: ['endDate'], message: 'Bir gezi en fazla 21 gün olabilir' })
    }
  })

const updateTripSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    budget: z.coerce.number().nonnegative().max(1_000_000).nullable().optional(),
    currency: z.string().trim().length(3).toUpperCase().optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'Güncellenecek en az bir alan gerekli')

const createActivitySchema = z.object({
  title: z.string().trim().min(1, 'Aktivite başlığı gerekli').max(200),
  category: z.enum(ACTIVITY_CATEGORIES).default('other'),
  startTime: z.string().regex(timePattern, 'Saat SS:DD biçiminde olmalı').nullable().optional(),
  endTime: z.string().regex(timePattern, 'Saat SS:DD biçiminde olmalı').nullable().optional(),
  estimatedCost: z.coerce.number().min(0).max(100_000).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
  placeId: z.string().uuid().nullable().optional(),
})

const updateActivitySchema = createActivitySchema
  .partial()
  .extend({
    // Sürükle-bırak sıralama; yalnızca aynı gün içindeki sıra değişir.
    order: z.number().int('Sıra tam sayı olmalı').nonnegative('Sıra negatif olamaz').optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'Güncellenecek en az bir alan gerekli')

const importExperiencesSchema = z.object({
  experienceIds: z
    .array(z.string().trim().min(1, 'Deneyim kimliği gerekli').max(200))
    .min(1, 'En az bir deneyim seçmelisiniz')
    .max(20, 'En fazla 20 deneyim seçebilirsiniz'),
})

const IMPORT_TIME_SLOTS: ReadonlyArray<readonly [string, string]> = [
  ['09:30', '11:00'],
  ['11:30', '13:00'],
  ['14:00', '15:30'],
  ['16:00', '17:30'],
  ['18:30', '20:00'],
]

function importTimeSlot(order: number): readonly [string, string] {
  return IMPORT_TIME_SLOTS[order % IMPORT_TIME_SLOTS.length]!
}

function utcDay(value: Date): Date {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()))
}

function buildDays(startDate: Date, endDate: Date) {
  const total = Math.min(21, dayCount(startDate, endDate))
  return Array.from({ length: total }, (_, index) => {
    const date = new Date(startDate)
    date.setUTCDate(date.getUTCDate() + index)
    return { dayIndex: index + 1, date }
  })
}

function serializeActivity(activity: {
  id: string
  tripDayId: string
  order: number
  title: string
  category: string
  startTime: string | null
  endTime: string | null
  estimatedCost: unknown
  placeId: string | null
  notes: string | null
}) {
  return {
    id: activity.id,
    tripDayId: activity.tripDayId,
    order: activity.order,
    title: activity.title,
    category: activity.category,
    startTime: activity.startTime,
    endTime: activity.endTime,
    estimatedCost: toNumber(activity.estimatedCost),
    placeId: activity.placeId,
    notes: activity.notes,
  }
}

/**
 * Deneyimi aktiviteye bağlarken Place önbelleğine de yazar. Katalogda koordinat
 * varsa gerçek koordinat kullanılır; yoksa yeni koordinat uydurulmaz. Mevcut
 * geçerli koordinat bozulmaz; yalnızca eksik/geçersiz koordinat katalogdan doldurulur.
 */
async function upsertExperiencePlace(
  db: Db,
  experience: {
    id: string
    googlePlaceId: string
    name: string
    address: string | null
    rating: number | null
    category: string
    tags: string[]
  },
) {
  const coord = catalogCoordinateForPlace(experience.googlePlaceId)
  try {
    let existing = await db.place.findUnique({
      where: { googlePlaceId: experience.googlePlaceId },
    })

    const baseData = {
      name: experience.name,
      address: experience.address,
      rating: experience.rating,
    }

    if (!existing) {
      try {
        return await db.place.create({
          data: {
            googlePlaceId: experience.googlePlaceId,
            ...baseData,
            lat: coord?.lat ?? 0,
            lng: coord?.lng ?? 0,
            types: [experience.category, ...experience.tags],
          },
        })
      } catch (error) {
        // Başka bir istek aynı Place'i oluşturduysa onun kaydını kullan.
        if (typeof error !== 'object' || error === null || !('code' in error) || error.code !== 'P2002') {
          throw error
        }
        existing = await db.place.findUnique({
          where: { googlePlaceId: experience.googlePlaceId },
        })
        if (!existing) throw error
      }
    }

    if (!isValidPlaceCoordinate(existing.lat, existing.lng) && coord) {
      return await db.place.update({
        where: { googlePlaceId: experience.googlePlaceId },
        data: { ...baseData, lat: coord.lat, lng: coord.lng },
      })
    }

    return await db.place.update({
      where: { googlePlaceId: experience.googlePlaceId },
      data: baseData,
    })
  } catch (error) {
    console.warn('[trips] deneyim yeri bağlanamadı:', experience.id, error)
    return null
  }
}

export function tripRouter({
  db,
  config,
  generateLimiter,
}: {
  db: Db
  config: Config
  generateLimiter?: RequestHandler
}) {
  const router = Router()
  router.use(requireAuth({ secret: config.JWT_SECRET, cookieName: config.COOKIE_NAME }))

  router.get('/', async (req, res) => {
    const trips = await db.trip.findMany({
      where: { userId: req.userId! },
      include: tripInclude,
      orderBy: { startDate: 'asc' },
    })
    res.json({ trips: trips.map(serializeTrip) })
  })

  router.post('/', async (req, res) => {
    const input = parseOrThrow(createTripSchema, req.body)
    const startDate = utcDay(input.startDate)
    const endDate = utcDay(input.endDate)

    const trip = await db.trip.create({
      data: {
        userId: req.userId!,
        title: input.title,
        destination: input.destination,
        startDate,
        endDate,
        budget: input.budget ?? null,
        currency: input.currency,
        notes: input.notes ?? null,
        days: { create: buildDays(startDate, endDate) },
      },
      include: tripInclude,
    })

    res.status(201).json({ trip: serializeTrip(trip) })
  })

  router.get('/:id', async (req, res) => {
    const trip = await db.trip.findFirst({
      where: { id: String(req.params.id), userId: req.userId! },
      include: tripInclude,
    })
    if (!trip) throw new HttpError(404, 'NOT_FOUND', 'Gezi bulunamadı')
    res.json({ trip: serializeTrip(trip) })
  })

  router.get('/:id/calendar.ics', async (req, res) => {
    const trip = await db.trip.findFirst({
      where: { id: String(req.params.id), userId: req.userId! },
      include: tripInclude,
    })
    if (!trip) throw new HttpError(404, 'NOT_FOUND', 'Gezi bulunamadı')
    res
      .status(200)
      .set('Content-Type', 'text/calendar; charset=utf-8')
      .set('Content-Disposition', `attachment; filename="${icsFileName(trip)}"`)
      .send(buildTripCalendar(trip))
  })

  router.patch('/:id', async (req, res) => {
    const input = parseOrThrow(updateTripSchema, req.body)
    const result = await db.trip.updateMany({
      where: { id: String(req.params.id), userId: req.userId! },
      data: input,
    })
    if (result.count === 0) throw new HttpError(404, 'NOT_FOUND', 'Gezi bulunamadı')

    const trip = await db.trip.findFirst({
      where: { id: String(req.params.id), userId: req.userId! },
      include: tripInclude,
    })
    res.json({ trip: serializeTrip(trip!) })
  })

  router.delete('/:id', async (req, res) => {
    const result = await db.trip.deleteMany({
      where: { id: String(req.params.id), userId: req.userId! },
    })
    if (result.count === 0) throw new HttpError(404, 'NOT_FOUND', 'Gezi bulunamadı')
    res.status(204).end()
  })

  router.post('/:id/generate', ...(generateLimiter ? [generateLimiter] : []), async (req, res) => {
    const trip = await db.trip.findFirst({
      where: { id: String(req.params.id), userId: req.userId! },
      include: { days: true },
    })
    if (!trip) throw new HttpError(404, 'NOT_FOUND', 'Gezi bulunamadı')

    const preference = await db.preference.findUnique({ where: { userId: req.userId! } })
    const preferences: ItineraryPreferences = {
      interests: preference?.interests ?? [],
      budgetLevel: preference?.budgetLevel ?? 'mid',
      travelStyle: preference?.travelStyle ?? 'balanced',
      pace: preference?.pace ?? 'moderate',
    }

    const candidates = findCandidates(trip.destination)
    await db.trip.update({ where: { id: trip.id }, data: { status: 'generating' } })

    try {
      const { plan, meta } = await generateItinerary(
        {
          destination: trip.destination,
          startDate: trip.startDate,
          endDate: trip.endDate,
          budget: toNumber(trip.budget),
          notes: trip.notes,
          preferences,
        },
        candidates,
        config,
      )

      const placeIds = new Set(
        plan.days
          .flatMap((day) => day.activities)
          .map((activity) => activity.googlePlaceId)
          .filter((value): value is string => value !== null),
      )

      const updated = await db.$transaction(async (tx) => {
        await tx.activity.deleteMany({ where: { tripDay: { tripId: trip.id } } })
        await tx.tripDay.deleteMany({
          where: { tripId: trip.id, dayIndex: { gt: plan.days.length } },
        })

        const placeIdByGoogleId = new Map<string, string>()
        for (const candidate of candidates) {
          if (!placeIds.has(candidate.googlePlaceId)) continue
          const place = await tx.place.upsert({
            where: { googlePlaceId: candidate.googlePlaceId },
            create: {
              googlePlaceId: candidate.googlePlaceId,
              name: candidate.name,
              lat: candidate.lat,
              lng: candidate.lng,
              address: candidate.address,
              rating: candidate.rating,
              types: candidate.types,
            },
            update: {
              name: candidate.name,
              address: candidate.address,
              rating: candidate.rating,
              types: candidate.types,
            },
          })
          if (!isValidPlaceCoordinate(place.lat, place.lng) &&
              isValidPlaceCoordinate(candidate.lat, candidate.lng)) {
            await tx.place.update({
              where: { id: place.id },
              data: { lat: candidate.lat, lng: candidate.lng },
            })
          }
          placeIdByGoogleId.set(candidate.googlePlaceId, place.id)
        }

        for (const day of plan.days) {
          const dayRecord = await tx.tripDay.upsert({
            where: { tripId_dayIndex: { tripId: trip.id, dayIndex: day.dayIndex } },
            create: { tripId: trip.id, dayIndex: day.dayIndex, date: new Date(day.date) },
            update: { date: new Date(day.date) },
          })

          await tx.activity.createMany({
            data: day.activities.map((activity, index) => ({
              tripDayId: dayRecord.id,
              order: index,
              title: activity.title,
              category: activity.category,
              startTime: activity.startTime,
              endTime: activity.endTime,
              estimatedCost: activity.estimatedCost,
              placeId: activity.googlePlaceId
                ? (placeIdByGoogleId.get(activity.googlePlaceId) ?? null)
                : null,
            })),
          })
        }

        return tx.trip.update({
          where: { id: trip.id },
          data: { status: 'planned', tips: plan.tips },
          include: tripInclude,
        })
      })

      res.json({ trip: serializeTrip(updated), meta })
    } catch (error) {
      await db.trip.update({ where: { id: trip.id }, data: { status: 'failed' } })
      console.error('[generate] plan oluşturulamadı:', error)
      throw new HttpError(502, 'AI_FAILED', 'Gezi planı oluşturulamadı, lütfen tekrar deneyin')
    }
  })

  // Seçilen katalog deneyimlerini günlere sırayla (round-robin) dağıtır.
  router.post('/:id/experiences', async (req, res) => {
    const input = parseOrThrow(importExperiencesSchema, req.body)
    const experienceIds = [...new Set(input.experienceIds)]

    const trip = await db.trip.findFirst({
      where: { id: String(req.params.id), userId: req.userId! },
      include: {
        days: {
          orderBy: { dayIndex: 'asc' },
          include: { activities: { select: { order: true } } },
        },
      },
    })
    if (!trip) throw new HttpError(404, 'NOT_FOUND', 'Gezi bulunamadı')
    if (trip.days.length === 0) {
      throw new HttpError(409, 'TRIP_HAS_NO_DAYS', 'Gezide planlanmış gün bulunmuyor')
    }

    const experiences = await db.cityExperience.findMany({
      where: { id: { in: experienceIds } },
    })
    if (experiences.length !== experienceIds.length) {
      throw new HttpError(404, 'EXPERIENCE_NOT_FOUND', 'Seçilen deneyimlerden biri bulunamadı')
    }
    const experienceById = new Map(experiences.map((experience) => [experience.id, experience]))
    const orderedExperiences = experienceIds.map((id) => experienceById.get(id)!)

    const placeIdByExperience = new Map<string, string>()
    for (const experience of orderedExperiences) {
      const place = await upsertExperiencePlace(db, experience)
      if (place) placeIdByExperience.set(experience.id, place.id)
    }

    // Her günün mevcut en yüksek sırasından sonrasına ekle; gün içi sıra korunur.
    const nextOrderByDay = new Map<string, number>()
    for (const day of trip.days) {
      const highestOrder = day.activities.reduce(
        (highest, activity) => Math.max(highest, activity.order),
        -1,
      )
      nextOrderByDay.set(day.id, highestOrder + 1)
    }

    const existingActivityCount = trip.days.reduce((sum, day) => sum + day.activities.length, 0)
    const status = existingActivityCount > 0 || orderedExperiences.length > 0 ? 'planned' : 'draft'

    const updated = await db.$transaction(async (tx) => {
      const activities = orderedExperiences.map((experience, index) => {
        const day = trip.days[index % trip.days.length]
        const order = nextOrderByDay.get(day.id)!
        const [startTime, endTime] = importTimeSlot(order)
        nextOrderByDay.set(day.id, order + 1)
        return {
          tripDayId: day.id,
          order,
          title: experience.name,
          category: experience.category,
          startTime,
          endTime,
          estimatedCost: experience.estimatedCost,
          placeId: placeIdByExperience.get(experience.id) ?? null,
        }
      })

      await tx.activity.createMany({ data: activities })

      return tx.trip.update({
        where: { id: trip.id },
        data: { status },
        include: tripInclude,
      })
    })

    res.status(201).json({ trip: serializeTrip(updated) })
  })

  router.post('/:tripId/days/:dayId/activities', async (req, res) => {
    const input = parseOrThrow(createActivitySchema, req.body)
    const day = await db.tripDay.findFirst({
      where: {
        id: String(req.params.dayId),
        tripId: String(req.params.tripId),
        trip: { userId: req.userId! },
      },
    })
    if (!day) throw new HttpError(404, 'NOT_FOUND', 'Gün bulunamadı')

    const count = await db.activity.count({ where: { tripDayId: day.id } })
    const activity = await db.activity.create({
      data: {
        tripDayId: day.id,
        order: count,
        title: input.title,
        category: input.category,
        startTime: input.startTime ?? null,
        endTime: input.endTime ?? null,
        estimatedCost: input.estimatedCost ?? null,
        notes: input.notes ?? null,
        placeId: input.placeId ?? null,
      },
    })

    res.status(201).json({ activity: serializeActivity(activity) })
  })

  return router
}

export function activityRouter({ db, config }: { db: Db; config: Config }) {
  const router = Router()
  router.use(requireAuth({ secret: config.JWT_SECRET, cookieName: config.COOKIE_NAME }))

  router.patch('/:id', async (req, res) => {
    const input = parseOrThrow(updateActivitySchema, req.body)
    const existing = await db.activity.findFirst({
      where: { id: String(req.params.id), tripDay: { trip: { userId: req.userId! } } },
    })
    if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Aktivite bulunamadı')

    const activity = await db.activity.update({
      where: { id: existing.id },
      data: input,
    })
    res.json({ activity: serializeActivity(activity) })
  })

  router.delete('/:id', async (req, res) => {
    const result = await db.activity.deleteMany({
      where: { id: String(req.params.id), tripDay: { trip: { userId: req.userId! } } },
    })
    if (result.count === 0) throw new HttpError(404, 'NOT_FOUND', 'Aktivite bulunamadı')
    res.status(204).end()
  })

  return router
}
