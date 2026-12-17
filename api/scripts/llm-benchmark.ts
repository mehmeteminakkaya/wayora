// Week 10 ölçümü: görev başına N istek gönderir, gecikme / token / maliyet tablosu basar.
// Kullanım:  npm run llm:bench -w api            (varsayılan 10 istek / görev)
//            npm run llm:bench -w api -- 3       (görev başına 3 istek)
// Gerçek sağlayıcı çağırır ve ücretlendirilir. Anahtarlar yalnızca api/.env'den okunur.
import { existsSync } from 'node:fs'
import { loadConfig } from '../src/config.ts'
import { findCandidates } from '../src/data/places.ts'
import type { Db } from '../src/lib/prisma.ts'
import { chatWithAgent } from '../src/services/agent.ts'
import { generateItinerary } from '../src/services/itinerary.ts'
import {
  PRICES_PER_MILLION_USD,
  routeModel,
  setLlmCallSink,
  type LlmCallRecord,
  type LlmTask,
} from '../src/services/llm-gateway.ts'

if (existsSync('.env')) process.loadEnvFile('.env')
// Ölçüm veritabanına dokunmaz; config doğrulaması için yer tutucu yeterli.
process.env.DATABASE_URL ??= 'postgresql://benchmark@localhost/unused'

const runs = Math.max(1, Math.min(20, Number(process.argv[2] ?? 10) || 10))
const config = loadConfig()

if (config.LLM_PROVIDER === 'offline') {
  console.error('LLM_PROVIDER=offline: ölçülecek model yok. api/.env içinde sağlayıcı ve anahtar ayarlayın.')
  process.exit(1)
}

const records: LlmCallRecord[] = []
setLlmCallSink((record) => records.push(record))

const DESTINATIONS = ['Paris', 'Roma', 'Berlin', 'İstanbul', 'Barselona']
const PACES = ['slow', 'moderate', 'fast'] as const
const QUESTIONS = [
  'Roma için 3 günlük bir rota önerir misin?',
  'Berlin’de müze gezmek istiyorum, nereden başlamalıyım?',
  'Paris’te bütçe dostu ne yapılır?',
  'İstanbul’da bir gün yemek turu nasıl olur?',
  'Barselona için hangi mahalleleri gezmeliyim?',
]
// Benchmark araç sonuçlarında boş katalog döner; ölçülen şey model çağrısıdır.
const emptyDb = { city: { findMany: async () => [] } } as unknown as Db

console.error(`[bench] ${config.LLM_PROVIDER} · görev başına ${runs} istek`)

for (let i = 0; i < runs; i += 1) {
  const destination = DESTINATIONS[i % DESTINATIONS.length]!
  const start = new Date(Date.UTC(2027, 3, 1 + i))
  const end = new Date(start)
  end.setUTCDate(end.getUTCDate() + 2)
  await generateItinerary(
    {
      destination,
      startDate: start,
      endDate: end,
      budget: 400 + i * 50,
      notes: null,
      preferences: {
        interests: ['museum', 'food'],
        budgetLevel: 'mid',
        travelStyle: 'balanced',
        pace: PACES[i % PACES.length]!,
      },
    },
    findCandidates(destination),
    { ...config, DEEPSEEK_WEB_SEARCH: false },
  )
  console.error(`[bench] itinerary ${i + 1}/${runs}`)
}

if (config.DEEPSEEK_API_KEY) {
  for (let i = 0; i < runs; i += 1) {
    try {
      await chatWithAgent(
        [{ role: 'user', content: QUESTIONS[i % QUESTIONS.length]! }],
        { ...config, TICKETMASTER_API_KEY: undefined, DUFFEL_ACCESS_TOKEN: undefined },
        emptyDb,
      )
    } catch (error) {
      console.error('[bench] agent hatası:', error instanceof Error ? error.message : error)
    }
    console.error(`[bench] agent_chat ${i + 1}/${runs}`)
  }
} else {
  console.error('[bench] DEEPSEEK_API_KEY yok: agent_chat ölçülmedi.')
}

function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] ?? 0
}

const usd = (value: number) => `$${value.toFixed(6)}`
const groups = new Map<string, LlmCallRecord[]>()
for (const record of records) {
  const key = `${record.task}|${record.model}`
  groups.set(key, [...(groups.get(key) ?? []), record])
}

const lines = [
  `| Görev | Model | Çağrı | Başarı | Ort. gecikme | p95 gecikme | Ort. giriş/çıkış token | Ort. maliyet | Toplam maliyet |`,
  `| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |`,
]
for (const [key, group] of groups) {
  const [task, model] = key.split('|')
  const ok = group.filter((r) => r.ok)
  const latencies = group.map((r) => r.latencyMs)
  const withUsage = group.filter((r) => r.usage)
  const avg = (fn: (r: LlmCallRecord) => number, list = withUsage) =>
    list.length ? list.reduce((sum, r) => sum + fn(r), 0) / list.length : 0
  const total = group.reduce((sum, r) => sum + (r.costUsd ?? 0), 0)
  lines.push(
    `| ${task} | ${model} | ${group.length} | ${ok.length}/${group.length} | ` +
      `${Math.round(avg((r) => r.latencyMs, group))} ms | ${percentile(latencies, 95)} ms | ` +
      `${Math.round(avg((r) => r.usage!.inputTokens))} / ${Math.round(avg((r) => r.usage!.outputTokens))} | ` +
      `${usd(group.length ? total / group.length : 0)} | ${usd(total)} |`,
  )
}

// "Her şeyi güçlü modelle yap" senaryosu: aynı token'lar güçlü modelin fiyatıyla.
const smartModel = routeModel('itinerary' satisfies LlmTask, config)
const smartPrice = PRICES_PER_MILLION_USD[smartModel]
const actual = records.reduce((sum, r) => sum + (r.costUsd ?? 0), 0)
const allSmart = smartPrice
  ? records.reduce(
      (sum, r) =>
        sum +
        (r.usage
          ? (r.usage.inputTokens * smartPrice.input + r.usage.outputTokens * smartPrice.output) /
            1_000_000
          : 0),
      0,
    )
  : null

console.log(`\n## LLM benchmark · ${new Date().toISOString().slice(0, 10)} · ${config.LLM_PROVIDER}\n`)
console.log(lines.join('\n'))
console.log(`\n- Gerçek politika toplamı: ${usd(actual)}`)
if (allSmart !== null) {
  const saving = allSmart > 0 ? Math.round((1 - actual / allSmart) * 100) : 0
  console.log(`- Hepsi ${smartModel} olsaydı: ${usd(allSmart)} (tasarruf ≈ %${saving})`)
} else {
  console.log(`- ${smartModel} için fiyat tablosunda kayıt yok; karşılaştırma yapılamadı.`)
}
