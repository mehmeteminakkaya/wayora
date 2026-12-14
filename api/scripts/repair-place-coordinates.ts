import { existsSync } from 'node:fs'
import { createPrisma } from '../src/lib/prisma.ts'
import { repairCatalogPlaceCoordinates } from '../src/services/place-coordinates.ts'

if (existsSync('.env')) process.loadEnvFile('.env')
const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) throw new Error('DATABASE_URL gerekli')

const db = createPrisma(databaseUrl)
try {
  const result = await repairCatalogPlaceCoordinates(db)
  console.log(JSON.stringify(result, null, 2))
} finally {
  await db.$disconnect()
}
