import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import App from './App'
import { fileNameFromDisposition } from './api'
import { AuthProvider } from './auth/AuthContext'
import { LanguageProvider } from './i18n.tsx'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function mockApi(handler: (url: string) => Response | Promise<Response>) {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) => Promise.resolve(handler(String(input)))),
  )
}

function renderAt(route: string) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <LanguageProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </LanguageProvider>
    </MemoryRouter>,
  )
}

const unauthorized = () =>
  jsonResponse({ error: { code: 'UNAUTHORIZED', message: 'Oturum yok' } }, 401)

afterEach(() => vi.unstubAllGlobals())

describe('App', () => {
  it('landing sayfasını gösterir', async () => {
    mockApi(unauthorized)
    renderAt('/')
    expect(await screen.findByRole('heading', { name: /bir şehir/i })).toBeInTheDocument()
  })

  it('giriş sayfasını gösterir', async () => {
    mockApi(unauthorized)
    renderAt('/login')
    expect(await screen.findByRole('heading', { name: /giriş yap/i })).toBeInTheDocument()
  })

  it('giriş yapmamış kullanıcıyı korumalı sayfadan girişe yönlendirir', async () => {
    mockApi(unauthorized)
    renderAt('/trips')
    expect(await screen.findByRole('heading', { name: /giriş yap/i })).toBeInTheDocument()
  })

  it('giriş yapmış kullanıcıya boş gezi durumunu gösterir', async () => {
    mockApi((url) => {
      if (url.endsWith('/api/auth/me')) {
        return jsonResponse({ user: { id: 'u1', email: 'ada@example.com', name: 'Ada' } })
      }
      if (url.endsWith('/api/trips')) return jsonResponse({ trips: [] })
      return jsonResponse({ error: { code: 'NOT_FOUND', message: 'yok' } }, 404)
    })

    renderAt('/trips')
    expect(await screen.findByRole('heading', { name: 'Henüz rota yok.' })).toBeInTheDocument()
  })

  it('profili olmayan kullanıcıya güvenli profil başlangıcını gösterir', async () => {
    mockApi((url) => {
      if (url.endsWith('/api/auth/me')) {
        return jsonResponse({ user: { id: 'u1', email: 'ada@example.com', name: 'Ada' } })
      }
      if (url.endsWith('/api/social/profile')) {
        return jsonResponse({ profile: null, preferences: null })
      }
      if (url.endsWith('/api/social/connections')) {
        return jsonResponse({ incoming: [], outgoing: [], accepted: [] })
      }
      return jsonResponse({ error: { code: 'NOT_FOUND', message: 'yok' } }, 404)
    })

    renderAt('/yol-arkadaslari')
    expect(await screen.findByRole('heading', { name: 'Aynı yöne gidenler.' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Profilini aç, yol arkadaşını bul.' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Yol arkadaşı profili oluştur' })).toBeInTheDocument()
  })

  it('yol arkadaşı eşleşmesini ve güvenli bağlantı eylemini gösterir', async () => {
    mockApi((url) => {
      if (url.endsWith('/api/auth/me')) {
        return jsonResponse({ user: { id: 'u1', email: 'ada@example.com', name: 'Ada' } })
      }
      if (url.endsWith('/api/social/profile')) {
        return jsonResponse({
          profile: {
            displayName: 'Ada',
            bio: 'Müzeleri ve yerel mutfağı seven sakin bir gezgin.',
            languages: ['Türkçe'],
            hostingAvailable: false,
            hostingNote: null,
            visible: true,
            safetyAccepted: true,
          },
          preferences: {
            interests: ['Müze', 'Yemek'],
            pace: 'moderate',
            budgetLevel: 'mid',
            travelStyle: 'balanced',
          },
        })
      }
      if (url.endsWith('/api/social/connections')) {
        return jsonResponse({ incoming: [], outgoing: [], accepted: [] })
      }
      if (url.includes('/api/social/matches')) {
        return jsonResponse({
          total: 24,
          matches: [
            {
              userId: 'u2',
              displayName: 'Deniz',
              bio: 'Berlin’i yürüyerek keşfeden bir gezgin.',
              languages: ['Türkçe'],
              interests: ['Müze'],
              pace: 'moderate',
              travelStyle: 'balanced',
              hostingAvailable: true,
              hostingNote: 'Kısa bir çay sohbeti.',
              destination: 'Berlin',
              startDate: '2026-11-06',
              endDate: '2026-11-10',
              overlapDays: 3,
              score: 86,
              sharedInterests: ['museum'],
              reasons: ['3 gün aynı şehirde', 'Ortak ilgi: Müze'],
            },
          ],
        })
      }
      return jsonResponse({ error: { code: 'NOT_FOUND', message: 'yok' } }, 404)
    })

    renderAt('/yol-arkadaslari')
    expect(await screen.findByRole('heading', { name: 'Aynı yöne gidenler.' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Deniz' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Bağlantı iste/ })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Ev sahipliği/ }))
    expect(screen.getByRole('heading', { name: 'Deniz' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Tümü/ }))
    expect(screen.getByRole('button', { name: /Ortak ilgi/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Daha fazla eşleşme/ })).toBeInTheDocument()
  })

  it('durağı olmayan hazır rotayı "Plan boş" olarak işaretler', async () => {
    mockApi((url) => {
      if (url.endsWith('/api/auth/me')) {
        return jsonResponse({ user: { id: 'u1', email: 'ada@example.com', name: 'Ada' } })
      }
      if (url.endsWith('/api/trips')) {
        return jsonResponse({
          trips: [
            {
              id: 't1',
              title: 'Ada · Berlin',
              destination: 'Berlin',
              startDate: '2026-12-05',
              endDate: '2026-12-07',
              budget: 500,
              currency: 'EUR',
              status: 'planned',
              tips: [],
              notes: null,
              createdAt: '2026-11-01T00:00:00.000Z',
              updatedAt: '2026-11-01T00:00:00.000Z',
              days: [
                {
                  id: 'd1',
                  dayIndex: 1,
                  date: '2026-12-05',
                  notes: null,
                  activities: [],
                },
              ],
            },
          ],
        })
      }
      return jsonResponse({ error: { code: 'NOT_FOUND', message: 'yok' } }, 404)
    })

    renderAt('/trips')
    expect(await screen.findByText('Plan boş')).toBeInTheDocument()
    expect(screen.queryByText('Plan hazır')).not.toBeInTheDocument()
  })

  it('planlı rotayı takvim dosyası olarak indirir', async () => {
    const plannedTrip = {
      id: 't1',
      title: 'Ada · Berlin',
      destination: 'Berlin',
      startDate: '2026-12-05',
      endDate: '2026-12-05',
      budget: null,
      currency: 'EUR',
      status: 'planned',
      tips: [],
      notes: null,
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-01T00:00:00.000Z',
      days: [
        {
          id: 'd1',
          dayIndex: 1,
          date: '2026-12-05',
          notes: null,
          activities: [
            {
              id: 'a1',
              order: 0,
              title: 'Pergamon Müzesi',
              category: 'museum',
              startTime: '09:00',
              endTime: '11:00',
              estimatedCost: 12,
              notes: null,
              place: null,
            },
          ],
        },
      ],
    }
    const requested: string[] = []
    mockApi((url) => {
      requested.push(url)
      if (url.endsWith('/api/auth/me')) {
        return jsonResponse({ user: { id: 'u1', email: 'ada@example.com', name: 'Ada' } })
      }
      if (url.endsWith('/api/trips/t1/calendar.ics')) {
        return new Response('BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n', {
          status: 200,
          headers: {
            'content-type': 'text/calendar; charset=utf-8',
            'content-disposition': 'attachment; filename="wayora-berlin-2026-12-05.ics"',
          },
        })
      }
      if (url.endsWith('/api/trips/t1')) return jsonResponse({ trip: plannedTrip })
      return jsonResponse({ error: { code: 'NOT_FOUND', message: 'yok' } }, 404)
    })
    const createObjectURL = vi.fn(() => 'blob:wayora')
    // jsdom URL.createObjectURL sağlamaz; test sonunda geri alınır.
    const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL }
    URL.createObjectURL = createObjectURL
    URL.revokeObjectURL = vi.fn()
    onTestFinished(() => {
      URL.createObjectURL = original.create
      URL.revokeObjectURL = original.revoke
    })
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const originalScroll = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = vi.fn()
    onTestFinished(() => {
      Element.prototype.scrollIntoView = originalScroll
    })

    renderAt('/trips/t1')
    fireEvent.click(await screen.findByRole('button', { name: 'Takvime aktar (.ics)' }))

    expect(await screen.findByText(/Takvim dosyası indirildi/)).toBeInTheDocument()
    expect(requested.some((url) => url.endsWith('/api/trips/t1/calendar.ics'))).toBe(true)
    expect(createObjectURL).toHaveBeenCalledTimes(1)
    const link = clickSpy.mock.instances[0] as unknown as HTMLAnchorElement
    expect(link.download).toBe('wayora-berlin-2026-12-05.ics')
    clickSpy.mockRestore()
  })
})

describe('fileNameFromDisposition', () => {
  it('başlıktaki dosya adını okur, yoksa varsayılanı döner', () => {
    expect(
      fileNameFromDisposition('attachment; filename="wayora-paris-2026-11-10.ics"', 'x.ics'),
    ).toBe('wayora-paris-2026-11-10.ics')
    expect(fileNameFromDisposition(null, 'wayora-rota.ics')).toBe('wayora-rota.ics')
    expect(fileNameFromDisposition('attachment', 'wayora-rota.ics')).toBe('wayora-rota.ics')
  })
})
