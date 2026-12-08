import type { Db } from '../lib/prisma.ts'
import { catalogCoordinateForPlace } from './city-catalog.ts'
import { isValidPlaceCoordinate } from './weather/rules.ts'

export type RepairResult = {
  checked: number
  repaired: number
}

/**
 * Katalog kaynaklı `Place` satırlarında eksik/geçersiz koordinatları güvenli biçimde
 * katalog koordinatıyla doldurur. Yalnızca `catalog:` önekli googlePlaceId'ler dikkate
 * alınır; katalogda koordinatı bilinmeyen yerler için koordinat uydurulmaz. İşlem
 * tekrar çalıştırılabilir: geçerli koordinatı olan satırlar değiştirilmez.
 */
export async function repairCatalogPlaceCoordinates(db: Db): Promise<RepairResult> {
  const places = await db.place.findMany()
  let checked = 0
  let repaired = 0

  for (const place of places) {
    if (!place.googlePlaceId.startsWith('catalog:')) continue
    checked += 1

    if (isValidPlaceCoordinate(place.lat, place.lng)) continue

    const coord = catalogCoordinateForPlace(place.googlePlaceId)
    if (!coord) continue

    await db.place.update({
      where: { googlePlaceId: place.googlePlaceId },
      data: { lat: coord.lat, lng: coord.lng },
    })
    repaired += 1
  }

  return { checked, repaired }
}
