import { describe, expect, it } from 'vitest'
import { repairCatalogPlaceCoordinates } from './place-coordinates.ts'
import type { Db } from '../lib/prisma.ts'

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

function makeDb(rows: PlaceRow[]) {
  const places = rows.map((row) => ({ ...row }))
  const updates: Array<{ googlePlaceId: string; lat: number; lng: number }> = []
  const db = {
    place: {
      async findMany() {
        return places
      },
      async update(args: { where: { googlePlaceId: string }; data: { lat: number; lng: number } }) {
        updates.push({ googlePlaceId: args.where.googlePlaceId, ...args.data })
        const row = places.find((item) => item.googlePlaceId === args.where.googlePlaceId)
        if (row) {
          row.lat = args.data.lat
          row.lng = args.data.lng
        }
        return row
      },
    },
  }
  return { db: db as unknown as Db, places, updates }
}

function place(overrides: Partial<PlaceRow> = {}): PlaceRow {
  return {
    id: 'place-1',
    googlePlaceId: 'catalog:paris:louvre',
    name: 'Louvre Müzesi',
    lat: 0,
    lng: 0,
    address: null,
    rating: null,
    types: [],
    ...overrides,
  }
}

describe('repairCatalogPlaceCoordinates', () => {
  it('(0, 0) katalog yerini güvenilir katalog koordinatıyla doldurur', async () => {
    const { db, places } = makeDb([
      place({ id: '1', googlePlaceId: 'catalog:paris:louvre' }),
      place({ id: '2', googlePlaceId: 'catalog:paris:eyfel' }),
    ])

    const result = await repairCatalogPlaceCoordinates(db)

    expect(result).toEqual({ checked: 2, repaired: 2 })
    expect(places.find((item) => item.googlePlaceId === 'catalog:paris:louvre')?.lat).toBeCloseTo(48.8606)
    expect(places.find((item) => item.googlePlaceId === 'catalog:paris:eyfel')?.lat).toBeCloseTo(48.8584)
  })

  it('geçerli koordinatı olan katalog yerini değiştirmez ve tekrar çalıştırılabilir', async () => {
    const { db, places } = makeDb([
      place({ id: '1', googlePlaceId: 'catalog:paris:louvre', lat: 48.86, lng: 2.34 }),
    ])

    const first = await repairCatalogPlaceCoordinates(db)
    const second = await repairCatalogPlaceCoordinates(db)

    expect(first).toEqual({ checked: 1, repaired: 0 })
    expect(second).toEqual({ checked: 1, repaired: 0 })
    expect(places[0]?.lat).toBeCloseTo(48.86)
  })

  it('katalogda olmayan yer için koordinat uydurmaz', async () => {
    const { db, places } = makeDb([
      place({ id: '1', googlePlaceId: 'catalog:unknown:foo' }),
    ])

    const result = await repairCatalogPlaceCoordinates(db)

    expect(result).toEqual({ checked: 1, repaired: 0 })
    expect(places[0]?.lat).toBe(0)
    expect(places[0]?.lng).toBe(0)
  })

  it('katalog kaynaklı olmayan yerleri yok sayar', async () => {
    const { db, places } = makeDb([
      place({ id: '1', googlePlaceId: 'google-place-123' }),
    ])

    const result = await repairCatalogPlaceCoordinates(db)

    expect(result).toEqual({ checked: 0, repaired: 0 })
    expect(places[0]?.lat).toBe(0)
  })
})
