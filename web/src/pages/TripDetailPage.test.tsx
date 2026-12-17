import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TripDetailPage } from './TripDetailPage'

Element.prototype.scrollIntoView = vi.fn()

vi.mock('../components/InteractiveMap', () => ({
  InteractiveMap: () => <div data-testid="interactive-map" />,
}))

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function isoDaysAgo(days: number): string {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() - days)
  return date.toISOString().slice(0, 10)
}

function isoDaysAhead(days: number): string {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

const PAST_DATE = isoDaysAgo(3)
const FUTURE_DATE = isoDaysAhead(3)
const FUTURE_DATE_2 = isoDaysAhead(4)

function mockApi(handler: (url: string) => Response | Promise<Response>) {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) => Promise.resolve(handler(String(input)))),
  )
}

function makeTrip() {
  return {
    trip: {
      id: 'trip-1',
      title: 'Geçmiş Berlin Turu',
      destination: 'Berlin',
      startDate: PAST_DATE,
      endDate: PAST_DATE,
      budget: 100,
      currency: 'EUR',
      status: 'planned',
      tips: [],
      notes: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      days: [
        {
          id: 'day-1',
          dayIndex: 1,
          date: PAST_DATE,
          notes: null,
          activities: [
            {
              id: 'activity-1',
              order: 0,
              title: 'Tempelhofer Feld',
              category: 'nature',
              startTime: '10:00',
              endTime: '11:00',
              estimatedCost: 0,
              notes: null,
              place: {
                id: 'place-1',
                googlePlaceId: 'catalog:berlin:tempelhofer-feld',
                name: 'Tempelhofer Feld',
                lat: 52.4731,
                lng: 13.4015,
                address: null,
                rating: null,
              },
            },
          ],
        },
      ],
    },
  }
}

function makeWeather() {
  return {
    source: 'open-meteo',
    attribution: 'Weather data by Open-Meteo.com',
    city: { slug: 'berlin', name: 'Berlin', timezone: 'Europe/Berlin' },
    locations: [
      {
        placeIds: ['place-1'],
        days: [
          {
            date: PAST_DATE,
            status: 'unknown',
            hours: [],
          },
        ],
      },
    ],
  }
}

function place(id: string, lat = 52.4731, lng = 13.4015) {
  return {
    id,
    googlePlaceId: `catalog:berlin:${id}`,
    name: id,
    lat,
    lng,
    address: null,
    rating: null,
  }
}

function activity(
  id: string,
  title: string,
  activityPlace: ReturnType<typeof place> | null,
  times: { startTime?: string; endTime?: string } = {},
) {
  return {
    id,
    order: 0,
    title,
    category: 'nature',
    startTime: times.startTime ?? '10:00',
    endTime: times.endTime ?? '11:00',
    estimatedCost: 0,
    notes: null,
    place: activityPlace,
  }
}

function tripWith(days: Array<{ id: string; dayIndex: number; date: string; activities: unknown[] }>) {
  return {
    trip: {
      id: 'trip-1',
      title: 'Berlin Turu',
      destination: 'Berlin',
      startDate: days[0]?.date ?? FUTURE_DATE,
      endDate: days.at(-1)?.date ?? FUTURE_DATE,
      budget: 100,
      currency: 'EUR',
      status: 'planned',
      tips: [],
      notes: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      days,
    },
  }
}

function weatherWith(locations: unknown[]) {
  return {
    source: 'open-meteo',
    attribution: 'Weather data by Open-Meteo.com',
    city: { slug: 'berlin', name: 'Berlin', timezone: 'Europe/Berlin' },
    locations,
  }
}

function clearHour(temp = 20, start = '10:00', end = '11:00') {
  return {
    start,
    end,
    condition: 'clear',
    temperature: temp,
    precipitationProbability: 10,
    rainWarning: false,
    primaryAlert: null,
    displayText: `☀ Açık · ${temp}°C`,
  }
}

function rainRiskHour(start = '11:00', end = '12:00') {
  return {
    start,
    end,
    condition: 'rain',
    temperature: 18,
    precipitationProbability: 80,
    rainWarning: true,
    primaryAlert: { severity: 'warning', type: 'rain', displayText: 'Yağış/sağanak' },
    displayText: '🌧 Yağmurlu · 18°C',
  }
}

function renderTrip() {
  render(
    <MemoryRouter initialEntries={['/trips/trip-1']}>
      <Routes>
        <Route path="/trips/:id" element={<TripDetailPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

function mockTripApi(tripBody: unknown, weatherBody: unknown, onWeather?: () => void) {
  mockApi((url) => {
    if (url.endsWith('/api/trips/trip-1')) return jsonResponse(tripBody)
    if (url.endsWith('/api/trips/trip-1/weather')) {
      onWeather?.()
      return jsonResponse(weatherBody)
    }
    if (url.endsWith('/api/discovery/status')) {
      return jsonResponse({ providers: { ticketmaster: 'missing', duffel: 'missing' } })
    }
    return jsonResponse({ error: { code: 'NOT_FOUND', message: 'yok' } }, 404)
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('TripDetailPage geçmiş saat görünümü', () => {
  it('geçmiş günde siyah çizgi gösterir; başlık, saat ve fiyatı korur', async () => {
    mockApi((url) => {
      if (url.endsWith('/api/trips/trip-1')) return jsonResponse(makeTrip())
      if (url.endsWith('/api/trips/trip-1/weather')) return jsonResponse(makeWeather())
      if (url.endsWith('/api/discovery/status')) {
        return jsonResponse({ providers: { ticketmaster: 'missing', duffel: 'missing' } })
      }
      return jsonResponse({ error: { code: 'NOT_FOUND', message: 'yok' } }, 404)
    })

    render(
      <MemoryRouter initialEntries={['/trips/trip-1']}>
        <Routes>
          <Route path="/trips/:id" element={<TripDetailPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByText('Tempelhofer Feld')).toBeInTheDocument()
    const time = document.querySelector('.timeline-time')
    expect(time?.textContent).toContain('10:00')
    expect(time?.textContent).toContain('11:00')
    expect(screen.getByText('Ücretsiz')).toBeInTheDocument()
    await waitFor(() => {
      expect(document.querySelector('.activity-weather--line')).toBeInTheDocument()
    })
    expect(screen.getByText('Weather data by Open-Meteo.com')).toBeInTheDocument()
  })

  it('farklı konumdaki aktiviteler kendi gruplarından farklı hava metni gösterir', async () => {
    const futureTrip = {
      trip: {
        id: 'trip-1',
        title: 'Gelecek Berlin Turu',
        destination: 'Berlin',
        startDate: FUTURE_DATE,
        endDate: FUTURE_DATE,
        budget: 100,
        currency: 'EUR',
        status: 'planned',
        tips: [],
        notes: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        days: [
          {
            id: 'day-1',
            dayIndex: 1,
            date: FUTURE_DATE,
            notes: null,
            activities: [
              {
                id: 'activity-1',
                order: 0,
                title: 'Açık Hava Durağı',
                category: 'nature',
                startTime: '10:00',
                endTime: '11:00',
                estimatedCost: 0,
                notes: null,
                place: {
                  id: 'place-1',
                  googlePlaceId: 'catalog:berlin:tempelhofer-feld',
                  name: 'Tempelhofer Feld',
                  lat: 52.4731,
                  lng: 13.4015,
                  address: null,
                  rating: null,
                },
              },
              {
                id: 'activity-2',
                order: 1,
                title: 'Yağmurlu Durak',
                category: 'landmark',
                startTime: '10:00',
                endTime: '11:00',
                estimatedCost: 0,
                notes: null,
                place: {
                  id: 'place-2',
                  googlePlaceId: 'catalog:berlin:berlin-duvari',
                  name: 'Berlin Duvarı Anıtı',
                  lat: 52.5352,
                  lng: 13.39,
                  address: null,
                  rating: null,
                },
              },
            ],
          },
        ],
      },
    }

    const futureWeather = {
      source: 'open-meteo',
      attribution: 'Weather data by Open-Meteo.com',
      city: { slug: 'berlin', name: 'Berlin', timezone: 'Europe/Berlin' },
      locations: [
        {
          placeIds: ['place-1'],
          days: [
            {
              date: FUTURE_DATE,
              status: 'available',
              hours: [
                {
                  start: '10:00',
                  end: '11:00',
                  condition: 'clear',
                  temperature: 20,
                  precipitationProbability: 10,
                  rainWarning: false,
                  primaryAlert: null,
                  displayText: '☀ Açık · 20°C',
                },
              ],
            },
          ],
        },
        {
          placeIds: ['place-2'],
          days: [
            {
              date: FUTURE_DATE,
              status: 'available',
              hours: [
                {
                  start: '10:00',
                  end: '11:00',
                  condition: 'rain',
                  temperature: 8,
                  precipitationProbability: 80,
                  rainWarning: true,
                  primaryAlert: { severity: 'warning', type: 'rain', displayText: 'Yağış/sağanak' },
                  displayText: '🌧 Yağmurlu · 8°C',
                },
              ],
            },
          ],
        },
      ],
    }

    mockApi((url) => {
      if (url.endsWith('/api/trips/trip-1')) return jsonResponse(futureTrip)
      if (url.endsWith('/api/trips/trip-1/weather')) return jsonResponse(futureWeather)
      if (url.endsWith('/api/discovery/status')) {
        return jsonResponse({ providers: { ticketmaster: 'missing', duffel: 'missing' } })
      }
      return jsonResponse({ error: { code: 'NOT_FOUND', message: 'yok' } }, 404)
    })

    render(
      <MemoryRouter initialEntries={['/trips/trip-1']}>
        <Routes>
          <Route path="/trips/:id" element={<TripDetailPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByText('Açık Hava Durağı')).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getByText('☀ Açık 20°C')).toBeInTheDocument()
      expect(screen.getByText('🌧 Yağmurlu 8°C')).toBeInTheDocument()
    })
  })
})

describe('TripDetailPage konumlu hava görünümü', () => {
  it('konumsuz etkinlikte hava alanı yoktur; unknown tahminli etkinlikte çizgi görünür', async () => {
    const trip = tripWith([
      {
        id: 'day-1',
        dayIndex: 1,
        date: FUTURE_DATE,
        activities: [
          activity('a1', 'Konumsuz Durak', null),
          activity('a2', 'Unknown Durak', place('p2')),
        ],
      },
    ])
    const weather = weatherWith([
      { placeIds: ['p2'], days: [{ date: FUTURE_DATE, status: 'unknown', hours: [] }] },
    ])
    mockTripApi(trip, weather)

    renderTrip()

    expect(await screen.findByText('Konumsuz Durak')).toBeInTheDocument()
    expect(screen.getByText('Unknown Durak')).toBeInTheDocument()
    // Hava yanıtı işlenip attribution render olana kadar bekle; sonra hava metninin
    // gerçekten görünmediğini doğrula (erken kontrol yanlış negatif üretmemeli).
    await screen.findByText('Weather data by Open-Meteo.com')
    expect(document.querySelectorAll('.activity-weather--line')).toHaveLength(1)
    expect(document.querySelector('.activity-weather-warning')).toBeNull()
  })

  it('boş locations yanıtında Trip ve aktiviteler görünmeye devam eder', async () => {
    const trip = tripWith([
      {
        id: 'day-1',
        dayIndex: 1,
        date: FUTURE_DATE,
        activities: [activity('a1', 'Durak', place('p1'))],
      },
    ])
    mockTripApi(trip, weatherWith([]))

    renderTrip()

    expect(await screen.findByText('Durak')).toBeInTheDocument()
    await screen.findByText('Weather data by Open-Meteo.com')
    expect(document.querySelector('.activity-weather')).toBeNull()
  })

  it('aynı konum grubunu paylaşan etkinlikler aynı hava metnini gösterir', async () => {
    const trip = tripWith([
      {
        id: 'day-1',
        dayIndex: 1,
        date: FUTURE_DATE,
        activities: [
          activity('a1', 'Durak Bir', place('p1')),
          activity('a2', 'Durak İki', place('p1')),
        ],
      },
    ])
    const weather = weatherWith([
      {
        placeIds: ['p1'],
        days: [{ date: FUTURE_DATE, status: 'available', hours: [clearHour(20)] }],
      },
    ])
    mockTripApi(trip, weather)

    renderTrip()

    expect(await screen.findByText('Durak Bir')).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getAllByText('☀ Açık 20°C')).toHaveLength(2)
    })
  })

  it('gün sekmesi değişiminde ek weather isteği yapılmaz', async () => {
    let weatherCalls = 0
    const trip = tripWith([
      {
        id: 'day-1',
        dayIndex: 1,
        date: FUTURE_DATE,
        activities: [activity('a1', 'Durak 1', place('p1'))],
      },
      {
        id: 'day-2',
        dayIndex: 2,
        date: FUTURE_DATE_2,
        activities: [activity('a2', 'Durak 2', place('p1'))],
      },
    ])
    const weather = weatherWith([
      {
        placeIds: ['p1'],
        days: [
          { date: FUTURE_DATE, status: 'available', hours: [clearHour(20)] },
          { date: FUTURE_DATE_2, status: 'available', hours: [clearHour(21)] },
        ],
      },
    ])
    mockTripApi(trip, weather, () => {
      weatherCalls += 1
    })

    renderTrip()

    expect(await screen.findByText('Durak 1')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('☀ Açık 20°C')).toBeInTheDocument())

    fireEvent.click(screen.getByRole('button', { name: /Gün 2/ }))

    expect(await screen.findByText('Durak 2')).toBeInTheDocument()
    // İkinci günün hava verisi ekrana gelene kadar bekle; ancak bundan sonra
    // weather endpoint'inin yalnızca bir kez çağrıldığını doğrula.
    await screen.findByText('☀ Açık 21°C')
    expect(weatherCalls).toBe(1)
  })
})

describe('TripDetailPage aktivite risk uyarısı', () => {
  it('riskli aktivitede ana hava metni ve ayrı saatli uyarı gösterilir', async () => {
    const trip = tripWith([
      {
        id: 'day-1',
        dayIndex: 1,
        date: FUTURE_DATE,
        activities: [
          activity('a1', 'Yağmurlu Durak', place('p1'), { startTime: '09:00', endTime: '12:00' }),
        ],
      },
    ])
    const weather = weatherWith([
      {
        placeIds: ['p1'],
        days: [
          {
            date: FUTURE_DATE,
            status: 'available',
            hours: [
              clearHour(18, '09:00', '10:00'),
              clearHour(18, '10:00', '11:00'),
              rainRiskHour('11:00', '12:00'),
            ],
          },
        ],
      },
    ])
    mockTripApi(trip, weather)
    renderTrip()

    expect(await screen.findByText('Yağmurlu Durak')).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getByText('☀ Açık 18°C')).toBeInTheDocument()
      expect(screen.getByText('Uyarı 11:00–12:00 Yağış/sağanak')).toBeInTheDocument()
    })
  })

  it('risksiz aktivitede uyarı gösterilmez', async () => {
    const trip = tripWith([
      {
        id: 'day-1',
        dayIndex: 1,
        date: FUTURE_DATE,
        activities: [activity('a1', 'Açık Durak', place('p1'))],
      },
    ])
    const weather = weatherWith([
      {
        placeIds: ['p1'],
        days: [{ date: FUTURE_DATE, status: 'available', hours: [clearHour(20)] }],
      },
    ])
    mockTripApi(trip, weather)
    renderTrip()

    expect(await screen.findByText('Açık Durak')).toBeInTheDocument()
    await screen.findByText('☀ Açık 20°C')
    expect(document.querySelector('.activity-weather-warning')).toBeNull()
  })

  it('geçmiş günde siyah çizgi korunur ve uyarı gösterilmez', async () => {
    const trip = tripWith([
      {
        id: 'day-1',
        dayIndex: 1,
        date: PAST_DATE,
        activities: [activity('a1', 'Geçmiş Durak', place('p1'))],
      },
    ])
    const weather = weatherWith([
      {
        placeIds: ['p1'],
        days: [{ date: PAST_DATE, status: 'available', hours: [rainRiskHour('10:00', '11:00')] }],
      },
    ])
    mockTripApi(trip, weather)
    renderTrip()

    expect(await screen.findByText('Geçmiş Durak')).toBeInTheDocument()
    await waitFor(() => {
      expect(document.querySelector('.activity-weather--line')).toBeInTheDocument()
    })
    expect(document.querySelector('.activity-weather-warning')).toBeNull()
  })

  it('çok konumlu Trip\'te uyarı yalnızca riskli konumun aktivitesinde görünür', async () => {
    const trip = tripWith([
      {
        id: 'day-1',
        dayIndex: 1,
        date: FUTURE_DATE,
        activities: [
          activity('a1', 'Açık Durak', place('p1'), { startTime: '09:00', endTime: '11:00' }),
          activity('a2', 'Yağmurlu Durak', place('p2'), { startTime: '09:00', endTime: '11:00' }),
        ],
      },
    ])
    const weather = weatherWith([
      {
        placeIds: ['p1'],
        days: [
          {
            date: FUTURE_DATE,
            status: 'available',
            hours: [clearHour(18, '09:00', '10:00'), clearHour(18, '10:00', '11:00')],
          },
        ],
      },
      {
        placeIds: ['p2'],
        days: [
          {
            date: FUTURE_DATE,
            status: 'available',
            hours: [clearHour(18, '09:00', '10:00'), rainRiskHour('10:00', '11:00')],
          },
        ],
      },
    ])
    mockTripApi(trip, weather)
    renderTrip()

    expect(await screen.findByText('Açık Durak')).toBeInTheDocument()
    expect(screen.getByText('Yağmurlu Durak')).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getByText('Uyarı 10:00–11:00 Yağış/sağanak')).toBeInTheDocument()
    })
    expect(document.querySelectorAll('.activity-weather-warning')).toHaveLength(1)
  })

  it('condition unknown ama güvenilir risk varsa ana durum uydurmadan uyarı gösterir', async () => {
    const trip = tripWith([
      {
        id: 'day-1',
        dayIndex: 1,
        date: FUTURE_DATE,
        activities: [activity('a1', 'Aşırı Sıcak Durak', place('p1'))],
      },
    ])
    const weather = weatherWith([
      {
        placeIds: ['p1'],
        days: [
          {
            date: FUTURE_DATE,
            status: 'available',
            hours: [
              {
                start: '10:00',
                end: '11:00',
                condition: 'unknown',
                temperature: 40,
                precipitationProbability: null,
                rainWarning: false,
                primaryAlert: { severity: 'critical', type: 'extreme_heat', displayText: 'Aşırı sıcak' },
                displayText: 'Hava durumu alınamadı',
              },
            ],
          },
        ],
      },
    ])
    mockTripApi(trip, weather)
    renderTrip()

    expect(await screen.findByText('Aşırı Sıcak Durak')).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getByText('Önemli uyarı 10:00–11:00 Aşırı sıcak')).toBeInTheDocument()
    })
    // Ana hava metni (açık/yağmurlu gibi) uydurulmamalı.
    expect(document.querySelector('.activity-weather')).toBeNull()
  })

  it('sekme odağa döndüğünde yerel saat eldeki response ile yenilenir; yeni istek yapılmaz ve dinleyiciler temizlenir', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      vi.setSystemTime(new Date('2026-12-06T06:59:00Z')) // Europe/Istanbul 09:59
      let weatherCalls = 0
      const trip = tripWith([
        {
          id: 'day-1',
          dayIndex: 1,
          date: '2026-12-06',
          activities: [
            activity('a1', 'Bugünkü Durak', place('p1'), { startTime: '10:00', endTime: '11:00' }),
          ],
        },
      ])
      const weather = {
        source: 'open-meteo',
        attribution: 'Weather data by Open-Meteo.com',
        city: { slug: 'istanbul', name: 'İstanbul', timezone: 'Europe/Istanbul' },
        locations: [
          {
            placeIds: ['p1'],
            days: [
              { date: '2026-12-06', status: 'available', hours: [clearHour(18, '10:00', '11:00')] },
            ],
          },
        ],
      }

      const windowAddSpy = vi.spyOn(window, 'addEventListener')
      const documentAddSpy = vi.spyOn(document, 'addEventListener')
      const windowRemoveSpy = vi.spyOn(window, 'removeEventListener')
      const documentRemoveSpy = vi.spyOn(document, 'removeEventListener')
      mockTripApi(trip, weather, () => {
        weatherCalls += 1
      })

      const { unmount } = render(
        <MemoryRouter initialEntries={['/trips/trip-1']}>
          <Routes>
            <Route path="/trips/:id" element={<TripDetailPage />} />
          </Routes>
        </MemoryRouter>,
      )

      expect(await screen.findByText('Bugünkü Durak')).toBeInTheDocument()
      await screen.findByText('☀ Açık 18°C')
      expect(weatherCalls).toBe(1)
      // Dinleyiciler weather state'i commit edildikten sonra effect'te eklenir; beklemeden
      // kontrol etmek saat dilimine göre (ör. Europe/Istanbul) testi kırıyordu.
      await waitFor(() => {
        expect(windowAddSpy).toHaveBeenCalledWith('focus', expect.any(Function))
        expect(documentAddSpy).toHaveBeenCalledWith('visibilitychange', expect.any(Function))
      })

      vi.setSystemTime(new Date('2026-12-06T08:01:00Z')) // Europe/Istanbul 11:01
      act(() => {
        window.dispatchEvent(new Event('focus'))
      })

      await waitFor(() => {
        expect(document.querySelector('.activity-weather--line')).toBeInTheDocument()
      })
      expect(weatherCalls).toBe(1)

      unmount()
      expect(windowRemoveSpy).toHaveBeenCalledWith('focus', expect.any(Function))
      expect(documentRemoveSpy).toHaveBeenCalledWith('visibilitychange', expect.any(Function))
    } finally {
      vi.useRealTimers()
    }
  })
})
