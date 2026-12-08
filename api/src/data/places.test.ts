import { describe, expect, it } from 'vitest'
import { findCandidates } from './places.ts'

describe('findCandidates', () => {
  it('koordinatı CatalogExperience.lat/lng dışındaki katalog kaynağında olan deneyime gerçek koordinat verir', () => {
    const paris = findCandidates('Paris')
    const louvre = paris.find((place) => place.googlePlaceId === 'catalog:paris:louvre')
    expect(louvre).toBeDefined()
    expect(louvre?.lat).toBeCloseTo(48.8606)
    expect(louvre?.lng).toBeCloseTo(2.3376)
  })

  it('koordinatı CatalogExperience.lat/lng içinde olan deneyimi de doğru döndürür', () => {
    const istanbul = findCandidates('İstanbul')
    const ayasofya = istanbul.find((place) => place.googlePlaceId === 'catalog:istanbul:ayasofya')
    expect(ayasofya).toBeDefined()
    expect(ayasofya?.lat).toBeCloseTo(41.0086)
    expect(ayasofya?.lng).toBeCloseTo(28.9802)
  })
})
