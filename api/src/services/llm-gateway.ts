// Week 10: LLM gateway katmanı. Tüm model çağrıları için ortak politika noktası:
// görev → model yönlendirmesi, fallback zinciri, token/maliyet hesabı ve çağrı logu.
// Saf fonksiyonlardan oluşur; ağ çağrısı yapmaz, böylece testte stub gerekmez.

export type LlmProvider = 'gemini' | 'openai' | 'deepseek'

/** Görev ve zorluk katmanı. Zor görev güçlü modele, kolay görev ucuz modele gider. */
export type LlmTask = 'itinerary' | 'agent_chat'

export const TASK_TIER: Record<LlmTask, 'hard' | 'easy'> = {
  itinerary: 'hard', // çok günlü, şemaya bağlı JSON plan
  agent_chat: 'easy', // kısa Türkçe yanıt + araç çağrısı
}

export type RoutingConfig = {
  LLM_PROVIDER: 'offline' | LlmProvider
  LLM_MODEL_FAST?: string
  LLM_MODEL_SMART?: string
  DEEPSEEK_MODEL?: string
  DEEPSEEK_MODEL_FAST?: string
  DEEPSEEK_MODEL_SMART?: string
}

const DEEPSEEK_DEFAULT = 'deepseek-chat'

function modelForTier(tier: 'hard' | 'easy', config: RoutingConfig): string {
  if (config.LLM_PROVIDER === 'deepseek') {
    const base = config.DEEPSEEK_MODEL ?? DEEPSEEK_DEFAULT
    return tier === 'hard'
      ? (config.DEEPSEEK_MODEL_SMART ?? base)
      : (config.DEEPSEEK_MODEL_FAST ?? base)
  }
  return tier === 'hard'
    ? (config.LLM_MODEL_SMART ?? 'gemini-2.5-pro')
    : (config.LLM_MODEL_FAST ?? 'gemini-2.0-flash')
}

export function routeModel(task: LlmTask, config: RoutingConfig): string {
  return modelForTier(TASK_TIER[task], config)
}

/**
 * Denenecek modeller, sırayla. Zor görevde güçlü model başarısız olursa bir kez hızlı
 * modele düşülür. Liste en fazla iki elemanlıdır ve tekrar içermez: döngü oluşamaz.
 * Zincir biterse çağıran taraf offline üreticiye düşer.
 */
export function modelChain(task: LlmTask, config: RoutingConfig): string[] {
  const primary = routeModel(task, config)
  if (TASK_TIER[task] === 'easy') return [primary]
  const fallback = modelForTier('easy', config)
  return fallback === primary ? [primary] : [primary, fallback]
}

export type LlmUsage = { inputTokens: number; outputTokens: number }

function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0
}

/** Sağlayıcı yanıt gövdesinden token kullanımını okur; alan yoksa null döner. */
export function extractUsage(provider: LlmProvider, body: unknown): LlmUsage | null {
  if (!body || typeof body !== 'object') return null
  if (provider === 'gemini') {
    const meta = (body as { usageMetadata?: Record<string, unknown> }).usageMetadata
    if (!meta) return null
    return {
      inputTokens: count(meta.promptTokenCount),
      outputTokens: count(meta.candidatesTokenCount),
    }
  }
  const usage = (body as { usage?: Record<string, unknown> }).usage
  if (!usage) return null
  return { inputTokens: count(usage.prompt_tokens), outputTokens: count(usage.completion_tokens) }
}

/**
 * 1M token başına USD liste fiyatı (giriş, çıkış). Kaynak: sağlayıcıların fiyat sayfaları,
 * Eylül 2025. Önbellek indirimleri dahil değil; bu yüzden tahmin üst sınırdır.
 * Fiyatlar değişir: rapor/sunumdan önce sağlayıcı sayfasından doğrulayın.
 */
export const PRICES_PER_MILLION_USD: Record<string, { input: number; output: number }> = {
  'deepseek-chat': { input: 0.28, output: 0.42 },
  'deepseek-reasoner': { input: 0.28, output: 0.42 },
  'gemini-2.0-flash': { input: 0.1, output: 0.4 },
  'gemini-2.5-flash': { input: 0.3, output: 2.5 },
  'gemini-2.5-pro': { input: 1.25, output: 10 },
  'gpt-4o-mini': { input: 0.15, output: 0.6 },
  'gpt-4o': { input: 2.5, output: 10 },
}

/** Tahmini istek maliyeti (USD). Fiyatı bilinmeyen model veya kullanım yoksa null. */
export function estimateCostUsd(model: string, usage: LlmUsage | null): number | null {
  const price = PRICES_PER_MILLION_USD[model]
  if (!price || !usage) return null
  const cost =
    (usage.inputTokens * price.input + usage.outputTokens * price.output) / 1_000_000
  return Math.round(cost * 1_000_000) / 1_000_000
}

export function addUsage(a: LlmUsage | null, b: LlmUsage | null): LlmUsage | null {
  if (!a) return b
  if (!b) return a
  return {
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
  }
}

export function addCost(a: number | null, b: number | null): number | null {
  if (a === null) return b
  if (b === null) return a
  return Math.round((a + b) * 1_000_000) / 1_000_000
}

export type LlmCallRecord = {
  task: LlmTask
  provider: LlmProvider
  model: string
  ok: boolean
  latencyMs: number
  usage: LlmUsage | null
  costUsd: number | null
  error?: string
}

type Sink = (record: LlmCallRecord) => void

// Yapılandırılmış log: her model çağrısı tek satır JSON. Log platformunda
// event=llm_call ile filtrelenip maliyet, hata oranı ve gecikme izlenebilir.
const defaultSink: Sink = (record) => {
  if (process.env.NODE_ENV === 'test') return
  console.info(JSON.stringify({ event: 'llm_call', ...record }))
}

let sink: Sink = defaultSink

/** Testler ve benchmark betiği çağrı kayıtlarını toplamak için sink'i değiştirebilir. */
export function setLlmCallSink(next: Sink | null): void {
  sink = next ?? defaultSink
}

export function recordLlmCall(record: LlmCallRecord): void {
  try {
    sink(record)
  } catch {
    // Log hatası kullanıcı isteğini asla bozmamalı.
  }
}
