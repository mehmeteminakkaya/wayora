import { describe, expect, it } from 'vitest'
import {
  addCost,
  addUsage,
  estimateCostUsd,
  extractUsage,
  modelChain,
  routeModel,
  type RoutingConfig,
} from './llm-gateway.ts'

const gemini: RoutingConfig = {
  LLM_PROVIDER: 'gemini',
  LLM_MODEL_FAST: 'gemini-2.0-flash',
  LLM_MODEL_SMART: 'gemini-2.5-pro',
}

describe('routeModel', () => {
  it('zor görevi güçlü, kolay görevi hızlı modele yönlendirir', () => {
    expect(routeModel('itinerary', gemini)).toBe('gemini-2.5-pro')
    expect(routeModel('agent_chat', gemini)).toBe('gemini-2.0-flash')
  })

  it('DeepSeek için görev bazlı modelleri kullanır', () => {
    const config: RoutingConfig = {
      LLM_PROVIDER: 'deepseek',
      DEEPSEEK_MODEL: 'deepseek-chat',
      DEEPSEEK_MODEL_SMART: 'deepseek-reasoner',
      DEEPSEEK_MODEL_FAST: 'deepseek-chat',
    }
    expect(routeModel('itinerary', config)).toBe('deepseek-reasoner')
    expect(routeModel('agent_chat', config)).toBe('deepseek-chat')
  })

  it('DeepSeek görev modelleri yoksa DEEPSEEK_MODEL ile geriye uyumludur', () => {
    const config: RoutingConfig = { LLM_PROVIDER: 'deepseek', DEEPSEEK_MODEL: 'deepseek-chat' }
    expect(routeModel('itinerary', config)).toBe('deepseek-chat')
    expect(routeModel('agent_chat', config)).toBe('deepseek-chat')
  })
})

describe('modelChain', () => {
  it('zor görevde güçlü modelden sonra hızlı modele düşer', () => {
    expect(modelChain('itinerary', gemini)).toEqual(['gemini-2.5-pro', 'gemini-2.0-flash'])
  })

  it('aynı modeli iki kez denemez (döngü koruması)', () => {
    expect(
      modelChain('itinerary', { LLM_PROVIDER: 'deepseek', DEEPSEEK_MODEL: 'deepseek-chat' }),
    ).toEqual(['deepseek-chat'])
  })

  it('kolay görevde yedek model yoktur', () => {
    expect(modelChain('agent_chat', gemini)).toEqual(['gemini-2.0-flash'])
  })
})

describe('kullanım ve maliyet', () => {
  it('OpenAI uyumlu ve Gemini yanıtlarından token sayısını okur', () => {
    expect(extractUsage('deepseek', { usage: { prompt_tokens: 1200, completion_tokens: 300 } })).toEqual(
      { inputTokens: 1200, outputTokens: 300 },
    )
    expect(
      extractUsage('gemini', { usageMetadata: { promptTokenCount: 50, candidatesTokenCount: 20 } }),
    ).toEqual({ inputTokens: 50, outputTokens: 20 })
    expect(extractUsage('openai', { choices: [] })).toBeNull()
    expect(extractUsage('openai', { usage: { prompt_tokens: -5, completion_tokens: 'x' } })).toEqual({
      inputTokens: 0,
      outputTokens: 0,
    })
  })

  it('1M token fiyatından istek maliyetini hesaplar', () => {
    // 1M giriş × 1.25 + 100k çıkış × 10 / 1M = 1.25 + 1.00
    expect(
      estimateCostUsd('gemini-2.5-pro', { inputTokens: 1_000_000, outputTokens: 100_000 }),
    ).toBe(2.25)
    expect(estimateCostUsd('deepseek-chat', { inputTokens: 3000, outputTokens: 1500 })).toBe(
      0.00147,
    )
  })

  it('fiyatı bilinmeyen modelde veya kullanım yoksa null döner', () => {
    expect(estimateCostUsd('bilinmeyen-model', { inputTokens: 10, outputTokens: 10 })).toBeNull()
    expect(estimateCostUsd('deepseek-chat', null)).toBeNull()
  })

  it('kullanım ve maliyeti null güvenli biçimde toplar', () => {
    expect(addUsage(null, { inputTokens: 1, outputTokens: 2 })).toEqual({
      inputTokens: 1,
      outputTokens: 2,
    })
    expect(
      addUsage({ inputTokens: 1, outputTokens: 2 }, { inputTokens: 3, outputTokens: 4 }),
    ).toEqual({ inputTokens: 4, outputTokens: 6 })
    expect(addCost(null, null)).toBeNull()
    expect(addCost(0.1, 0.2)).toBe(0.3)
  })
})
