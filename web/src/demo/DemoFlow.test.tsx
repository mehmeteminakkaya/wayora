import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { AuthProvider } from '../auth/AuthContext'
import { DEMO_AGENT_PROMPT } from './DemoContext'
import { LanguageProvider } from '../i18n.tsx'

vi.mock('../components/InteractiveMap', () => ({
  InteractiveMap: () => <div data-testid="interactive-map" />,
}))

Element.prototype.scrollIntoView = vi.fn()

const DEMO_EMAIL = 'demo@wayora.app'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function isoDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function nextWeekend(): { startDate: string; endDate: string } {
  const now = new Date()
  const untilSaturday = (6 - now.getDay() + 7) % 7
  const saturday = new Date(now)
  saturday.setDate(now.getDate() + untilSaturday)
  const sunday = new Date(saturday)
  sunday.setDate(saturday.getDate() + 1)
  return { startDate: isoDate(saturday), endDate: isoDate(sunday) }
}

const WEEKEND = nextWeekend()

const experiences = [
  {
    id: 'exp-kadikoy',
    slug: 'kadikoy-pazari',
    googlePlaceId: 'catalog:istanbul:kadikoy-pazari',
    name: 'Kadıköy Pazarı',
    category: 'food',
    neighborhood: 'Kadıköy',
    address: 'Caferağa, Kadıköy',
    rating: 4.6,
    durationMinutes: 90,
    estimatedCost: 18,
    currency: 'EUR',
    priceNote: 'kişi başı tahmini',
    description: 'Kadıköy pazarında taze ürünler ve sokak lezzetleri.',
    tags: ['yemek', 'pazar'],
    openingHours: null,
    bookingUrl: null,
    lat: 40.9906,
    lng: 29.027,
  },
  {
    id: 'exp-modern',
    slug: 'istanbul-modern',
    googlePlaceId: 'catalog:istanbul:istanbul-modern',
    name: 'İstanbul Modern',
    category: 'museum',
    neighborhood: 'Karaköy',
    address: 'Kılıçali Paşa, Beyoğlu',
    rating: 4.7,
    durationMinutes: 90,
    estimatedCost: 20,
    currency: 'EUR',
    priceNote: 'kişi başı tahmini',
    description: 'Çağdaş sanat müzesi; Boğaz manzaralı kafe.',
    tags: ['müze', 'sanat'],
    openingHours: null,
    bookingUrl: null,
    lat: 41.0252,
    lng: 28.9832,
  },
  {
    id: 'exp-galata',
    slug: 'galata-kulesi',
    googlePlaceId: 'catalog:istanbul:galata-kulesi',
    name: 'Galata Kulesi',
    category: 'landmark',
    neighborhood: 'Beyoğlu',
    address: 'Bereketzade, Beyoğlu',
    rating: 4.8,
    durationMinutes: 60,
    estimatedCost: 12,
    currency: 'EUR',
    priceNote: 'kişi başı tahmini',
    description: 'Ortaçağ kulesi ve panoramik İstanbul manzarası.',
    tags: ['tarih', 'manzara'],
    openingHours: null,
    bookingUrl: null,
    lat: 41.0256,
    lng: 28.9741,
  },
]

const city = {
  slug: 'istanbul',
  name: 'İstanbul',
  country: 'Türkiye',
  summary: 'İki kıta, üç imparatorluk ve sayısız mahalle.',
  bestSeason: 'Nisan-Haziran ve Eylül-Kasım',
  currency: 'EUR',
  experienceCount: 3,
  averageCost: 16.7,
  averageDailyCost: 40,
  minCost: 12,
  tags: ['tarih', 'yemek', 'müze'],
  experiences,
}

function placeFor(id: string, name: string) {
  return {
    id: `place-${id}`,
    googlePlaceId: `catalog:istanbul:${id}`,
    name,
    lat: 41,
    lng: 29,
    address: null,
    rating: null,
  }
}

function activityFor(id: string, title: string, order: number, startTime: string, endTime: string) {
  return {
    id,
    order,
    title,
    category: id === 'act-modern' ? 'museum' : 'food',
    startTime,
    endTime,
    estimatedCost: 18,
    notes: null,
    place: placeFor(id, title),
  }
}

function makeTrip(imported: boolean) {
  return {
    id: 'trip-demo',
    title: 'İstanbul rotası',
    destination: 'İstanbul',
    startDate: WEEKEND.startDate,
    endDate: WEEKEND.endDate,
    budget: 200,
    currency: 'EUR',
    status: imported ? 'planned' : 'draft',
    tips: [],
    notes: 'Tempo tercihi: Dengeli',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    days: [
      {
        id: 'day-1',
        dayIndex: 1,
        date: WEEKEND.startDate,
        notes: null,
        activities: imported
          ? [
              activityFor('act-kadikoy', 'Kadıköy Pazarı', 0, '09:30', '11:00'),
              activityFor('act-galata', 'Galata Kulesi', 1, '11:30', '13:00'),
            ]
          : [],
      },
      {
        id: 'day-2',
        dayIndex: 2,
        date: WEEKEND.endDate,
        notes: null,
        activities: imported
          ? [activityFor('act-modern', 'İstanbul Modern', 0, '09:30', '11:00')]
          : [],
      },
    ],
  }
}

type ApiCall = { method: string; url: string; body: Record<string, unknown> | null }

function installMock(options: { email?: string } = {}) {
  const calls: ApiCall[] = []
  let imported = false

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    const method = (init?.method ?? 'GET').toUpperCase()
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null
    calls.push({ method, url, body })

    if (url.endsWith('/api/auth/me')) {
      const email = options.email ?? DEMO_EMAIL
      return jsonResponse({ user: { id: 'u-demo', email, name: email === DEMO_EMAIL ? 'Elif Yılmaz' : 'Ada' } })
    }
    if (url.includes('/api/cities/istanbul/experiences')) return jsonResponse({ slug: 'istanbul', experiences })
    if (url.endsWith('/api/cities/istanbul')) return jsonResponse({ city })
    if (url.includes('/api/discovery/status')) {
      return jsonResponse({ providers: { ticketmaster: 'missing', duffel: 'missing' } })
    }
    if (url.includes('/api/discovery/events')) return jsonResponse({ events: [], provider: 'ticketmaster' })
    if (url.endsWith('/api/trips') && method === 'POST') {
      return jsonResponse({ trip: makeTrip(false) }, 201)
    }
    if (url.endsWith('/api/trips/trip-demo/experiences') && method === 'POST') {
      imported = true
      return jsonResponse({ trip: makeTrip(true) }, 201)
    }
    if (url.endsWith('/api/trips/trip-demo/weather')) {
      return jsonResponse({
        source: 'open-meteo',
        attribution: 'Weather data by Open-Meteo.com',
        city: { slug: 'istanbul', name: 'İstanbul', timezone: 'Europe/Istanbul' },
        locations: [],
      })
    }
    if (url.endsWith('/api/trips/trip-demo') && method === 'GET') {
      return jsonResponse({ trip: makeTrip(imported) })
    }
    if (url.includes('/api/activities/') && method === 'PATCH') {
      const id = url.split('/').at(-1)
      return jsonResponse({ activity: { id, order: body?.order ?? 0 } })
    }
    if (url.endsWith('/api/agent/chat') && method === 'POST') {
      return jsonResponse({ reply: 'Akşam için Kadıköy sahilinde yürüyüş iyi olur.', actions: [] })
    }
    return jsonResponse({ error: { code: 'NOT_FOUND', message: 'yok' } }, 404)
  })

  vi.stubGlobal('fetch', fetchMock)
  return { calls }
}

function renderApp() {
  return render(
    <MemoryRouter initialEntries={['/kesfet/istanbul']}>
      <LanguageProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </LanguageProvider>
    </MemoryRouter>,
  )
}

async function waitNextEnabled(region: HTMLElement) {
  const button = await within(region).findByRole('button', { name: 'Next' })
  await waitFor(() => expect(button).toBeEnabled(), { timeout: 4000 })
  return button
}

afterEach(() => vi.unstubAllGlobals())

describe('canlı demo modu', () => {
  it('demo hesabında Next tıklamalarıyla tüm akışı gerçek API çağrılarıyla yürütür', async () => {
    const { calls } = installMock()
    renderApp()

    const launch = await screen.findByRole('button', { name: 'Canlı demoyu başlat' })
    fireEvent.click(launch)

    const region = await screen.findByRole('region', { name: 'Wayora canlı demo' })
    expect(within(region).getByText(/1\/7/)).toBeInTheDocument()

    // 1) Üç durağı seç
    fireEvent.click(await waitNextEnabled(region))
    await waitFor(() => expect(within(region).getByText('Rotanı oluştur')).toBeInTheDocument(), {
      timeout: 5000,
    })
    expect(await screen.findByText(/3 durak seçili/)).toBeInTheDocument()

    // 2) Rotanı oluştur → sihirbazın Tarih adımı
    fireEvent.click(await waitNextEnabled(region))
    await waitFor(() => expect(within(region).getByText('Tarih: Bu hafta sonu (2 gün)')).toBeInTheDocument(), {
      timeout: 5000,
    })
    expect(await screen.findByText(/Adım 2 \/ 3/)).toBeInTheDocument()

    // 3) Bu hafta sonu (2 gün) → Bütçe ve tempo adımı
    fireEvent.click(await waitNextEnabled(region))
    await waitFor(() => expect(within(region).getByText('Bütçe 200 € + Dengeli')).toBeInTheDocument(), {
      timeout: 5000,
    })
    expect(await screen.findByText(/Adım 3 \/ 3/)).toBeInTheDocument()

    // 4) 200 € + Dengeli → Planı oluştur → rota detayı
    fireEvent.click(await waitNextEnabled(region))
    await waitFor(() => expect(within(region).getByText('Durağı yukarı taşı')).toBeInTheDocument(), {
      timeout: 5000,
    })
    expect(await screen.findByRole('heading', { name: 'İstanbul rotası' })).toBeInTheDocument()

    const createCall = calls.find((call) => call.method === 'POST' && call.url.endsWith('/api/trips'))
    expect(createCall?.body).toMatchObject({
      title: 'İstanbul rotası',
      destination: 'İstanbul',
      startDate: WEEKEND.startDate,
      endDate: WEEKEND.endDate,
      budget: 200,
      currency: 'EUR',
    })
    expect(String(createCall?.body?.notes)).toContain('Tempo tercihi: Dengeli')
    const importCall = calls.find((call) => call.url.endsWith('/api/trips/trip-demo/experiences'))
    expect(importCall?.body).toEqual({
      experienceIds: ['exp-kadikoy', 'exp-modern', 'exp-galata'],
    })

    // 5) İlk günün 2. durağını yukarı taşı (Galata Kulesi ↔ Kadıköy Pazarı)
    fireEvent.click(await waitNextEnabled(region))
    await waitFor(() => expect(within(region).getByText('Harita + 2. gün')).toBeInTheDocument(), {
      timeout: 5000,
    })
    const reorderCalls = calls.filter(
      (call) => call.method === 'PATCH' && call.url.includes('/api/activities/'),
    )
    const galataPatch = reorderCalls.find((call) => call.url.endsWith('/api/activities/act-galata'))
    const kadikoyPatch = reorderCalls.find((call) => call.url.endsWith('/api/activities/act-kadikoy'))
    expect(galataPatch?.body).toMatchObject({ order: 0, startTime: '09:00' })
    expect(kadikoyPatch?.body).toMatchObject({ order: 1 })
    expect(kadikoyPatch?.body?.startTime).not.toBe('09:00')

    // 6) Harita görünümü + 2. gün
    fireEvent.click(await waitNextEnabled(region))
    await waitFor(() => expect(within(region).getByText('Wayora Agent')).toBeInTheDocument(), {
      timeout: 5000,
    })
    expect(screen.getAllByTestId('interactive-map').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /^Gün 2,/ })).toHaveAttribute('aria-pressed', 'true')

    // 7) Wayora Agent açılır ve örnek soru gönderilir
    fireEvent.click(await waitNextEnabled(region))
    await waitFor(() => expect(within(region).getByText('Demo tamam')).toBeInTheDocument(), {
      timeout: 5000,
    })
    expect(await screen.findByRole('dialog', { name: 'Wayora Agent' })).toBeInTheDocument()
    expect(await screen.findByText(DEMO_AGENT_PROMPT)).toBeInTheDocument()
    expect(
      await screen.findByText('Akşam için Kadıköy sahilinde yürüyüş iyi olur.'),
    ).toBeInTheDocument()
    const agentCall = calls.find((call) => call.url.endsWith('/api/agent/chat'))
    expect(agentCall?.body?.messages).toEqual([{ role: 'user', content: DEMO_AGENT_PROMPT }])

    // Kapat → panel kapanır, Agent sohbeti açık kalır
    fireEvent.click(within(region).getByRole('button', { name: 'Kapat' }))
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Wayora canlı demo' })).not.toBeInTheDocument(),
    )
    expect(screen.getByRole('dialog', { name: 'Wayora Agent' })).toBeInTheDocument()
  })

  it('demo hesabı dışında Demo düğmesini göstermez', async () => {
    installMock({ email: 'ada@example.com' })
    renderApp()
    expect(await screen.findByRole('heading', { name: 'Kadıköy Pazarı' })).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Canlı demoyu başlat' }),
    ).not.toBeInTheDocument()
  })

  it('AgentChat wayora:agent-open olayıyla açılıp örnek soruyu gönderir', async () => {
    const { calls } = installMock()
    renderApp()
    await screen.findByRole('heading', { name: 'Kadıköy Pazarı' })
    // AgentChat yalnızca girişli kullanıcıda ve uygun rotalarda mount edilir; İstanbul'dayız.
    await act(async () => {
      window.dispatchEvent(
        new CustomEvent('wayora:agent-open', { detail: { prompt: DEMO_AGENT_PROMPT } }),
      )
    })
    expect(await screen.findByRole('dialog', { name: 'Wayora Agent' })).toBeInTheDocument()
    expect(
      await screen.findByText('Akşam için Kadıköy sahilinde yürüyüş iyi olur.'),
    ).toBeInTheDocument()
    expect(calls.find((call) => call.url.endsWith('/api/agent/chat'))?.body?.messages).toEqual([
      { role: 'user', content: DEMO_AGENT_PROMPT },
    ])
  })
})
