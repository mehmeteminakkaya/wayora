import { ArrowRight, Play, X } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export type DemoStep =
  | 'pick'
  | 'create'
  | 'dates'
  | 'budget'
  | 'reorder'
  | 'map'
  | 'agent'
  | 'done'

type DemoHandler = () => Promise<void> | void

export type DemoContextValue = {
  active: boolean
  step: DemoStep | null
  busy: boolean
  error: string | null
  canNext: boolean
  start: () => void
  next: () => void
  close: () => void
  register: (step: DemoStep, handler: DemoHandler | null) => () => void
}

const DEMO_EMAIL = 'demo@wayora.app'

/** Agent adımında otomatik gönderilen örnek soru. */
export const DEMO_AGENT_PROMPT = 'İstanbul’da akşam ne yapılır?'

/** Kullanıcı tarafından Next'e basılarak ilerlenecek adımlar (done hariç). */
const STEP_ORDER: DemoStep[] = ['pick', 'create', 'dates', 'budget', 'reorder', 'map', 'agent', 'done']
const TOTAL_STEPS = STEP_ORDER.length - 1

const STEP_CONTENT: Record<DemoStep, { label: string; line: string; hint: string }> = {
  pick: {
    label: 'Durakları seç',
    line: "Thanks, Berfin. Let's plan a weekend in Istanbul. I'll pick Kadıköy Market, Istanbul Modern and Galata Tower.",
    hint: 'Kadıköy Pazarı, İstanbul Modern ve Galata Kulesi otomatik seçiliyor.',
  },
  create: {
    label: 'Rotanı oluştur',
    line: "I'll choose two days, set a budget of two hundred euros and pick a balanced pace. Let's create the trip.",
    hint: '“Rotanı oluştur”a basılıp rota sihirbazı açılıyor.',
  },
  dates: {
    label: 'Tarih: Bu hafta sonu (2 gün)',
    line: "I'll choose two days, set a budget of two hundred euros and pick a balanced pace. Let's create the trip.",
    hint: '“Bu hafta sonu” seçilip “Devam”a basılıyor.',
  },
  budget: {
    label: 'Bütçe 200 € + Dengeli',
    line: "I'll choose two days, set a budget of two hundred euros and pick a balanced pace. Let's create the trip.",
    hint: '200 € ve Dengeli seçilip “Planı oluştur”a basılıyor.',
  },
  reorder: {
    label: 'Durağı yukarı taşı',
    line: "Here's day one. We have two stops. If I want to visit this one first, I can move it up. See how the order changes?",
    hint: 'İlk günün 2. durağı yukarı taşınıyor.',
  },
  map: {
    label: 'Harita + 2. gün',
    line: "Let's look at the map and switch to day two.",
    hint: 'Harita görünümüne geçilip 2. gün açılıyor.',
  },
  agent: {
    label: 'Wayora Agent',
    line: 'I can also open our travel assistant here.',
    hint: 'Agent sohbeti açılıp örnek soru gönderiliyor.',
  },
  done: {
    label: 'Demo tamam',
    line: "That's our weekend plan. Let's go back to the slides.",
    hint: 'Sunuma dönebilirsin. Paneli kapatmak için “Kapat”a bas.',
  },
}

const noop = () => {}
const fallbackValue: DemoContextValue = {
  active: false,
  step: null,
  busy: false,
  error: null,
  canNext: false,
  start: noop,
  next: noop,
  close: noop,
  register: () => noop,
}

const DemoContext = createContext<DemoContextValue>(fallbackValue)

export function DemoProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [active, setActive] = useState(false)
  const [step, setStep] = useState<DemoStep | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [registeredSteps, setRegisteredSteps] = useState<DemoStep[]>([])

  const activeRef = useRef(false)
  const stepRef = useRef<DemoStep | null>(null)
  const busyRef = useRef(false)
  const handlersRef = useRef<Partial<Record<DemoStep, DemoHandler>>>({})

  const goToStep = useCallback((nextStep: DemoStep | null) => {
    stepRef.current = nextStep
    setStep(nextStep)
  }, [])

  const register = useCallback((target: DemoStep, handler: DemoHandler | null) => {
    if (handler) handlersRef.current[target] = handler
    else delete handlersRef.current[target]
    setRegisteredSteps(Object.keys(handlersRef.current) as DemoStep[])

    return () => {
      if (handler && handlersRef.current[target] === handler) {
        delete handlersRef.current[target]
        setRegisteredSteps(Object.keys(handlersRef.current) as DemoStep[])
      }
    }
  }, [])

  const start = useCallback(() => {
    activeRef.current = true
    setActive(true)
    setError(null)
    goToStep('pick')
    navigate('/kesfet/istanbul')
  }, [goToStep, navigate])

  const close = useCallback(() => {
    if (busyRef.current) return
    activeRef.current = false
    setActive(false)
    setError(null)
    goToStep(null)
  }, [goToStep])

  const next = useCallback(() => {
    const currentStep = stepRef.current
    if (!activeRef.current || !currentStep || busyRef.current) return

    if (currentStep === 'done') {
      activeRef.current = false
      setActive(false)
      setError(null)
      goToStep(null)
      return
    }

    const handler = handlersRef.current[currentStep]
    if (!handler) {
      setError('Bu adım için sayfa henüz hazır değil. Kısa bir an sonra tekrar dene.')
      return
    }

    setError(null)
    busyRef.current = true
    setBusy(true)

    Promise.resolve()
      .then(() => handler())
      .then(() => {
        if (!activeRef.current) return
        const index = STEP_ORDER.indexOf(currentStep)
        goToStep(STEP_ORDER[index + 1] ?? 'done')
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Demo adımı çalıştırılamadı.')
      })
      .finally(() => {
        busyRef.current = false
        setBusy(false)
      })
  }, [goToStep])

  const canNext = active && step !== null && (step === 'done' || registeredSteps.includes(step))

  const value = useMemo<DemoContextValue>(
    () => ({ active, step, busy, error, canNext, start, next, close, register }),
    [active, step, busy, error, canNext, start, next, close, register],
  )

  return (
    <DemoContext.Provider value={value}>
      {children}
      {user?.email === DEMO_EMAIL && <DemoChrome />}
    </DemoContext.Provider>
  )
}

// oxlint-disable-next-line react/only-export-components
export function useDemo(): DemoContextValue {
  return useContext(DemoContext)
}

/**
 * Sayfa/eylem bileşenlerinin demo adımına bir işleyici kaydetmesini sağlar.
 * DemoProvider yoksa (ör. izole sayfa testleri) no-op bağlam kullanılır.
 */
// oxlint-disable-next-line react/only-export-components
export function useDemoHandler(step: DemoStep, handler: DemoHandler, enabled = true): void {
  const { register } = useDemo()
  const handlerRef = useRef(handler)

  useEffect(() => {
    handlerRef.current = handler
  })

  useEffect(() => {
    if (!enabled) return
    return register(step, () => handlerRef.current())
  }, [enabled, register, step])
}

function DemoChrome() {
  const demo = useDemo()

  if (!demo.active) {
    return (
      <button
        type="button"
        className="demo-launch"
        onClick={demo.start}
        aria-label="Canlı demoyu başlat"
      >
        <Play size={14} strokeWidth={2.25} aria-hidden="true" />
        <span>Demo</span>
      </button>
    )
  }

  const current = demo.step
  if (!current) return null
  const content = STEP_CONTENT[current]
  const index = STEP_ORDER.indexOf(current)
  const isDone = current === 'done'

  return (
    <aside className="demo-guide" role="region" aria-label="Wayora canlı demo">
      <div className="demo-guide-head">
        <span className="demo-badge">DEMO</span>
        <span className="demo-step">{isDone ? 'Bitti' : `${index + 1}/${TOTAL_STEPS}`}</span>
        <strong>{content.label}</strong>
        <button
          type="button"
          className="demo-close"
          onClick={demo.close}
          disabled={demo.busy}
          aria-label="Demoyu kapat"
        >
          <X size={16} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
      <p className="demo-line" aria-live="polite">
        {content.line}
      </p>
      <p className="demo-hint">{demo.busy ? 'Çalışıyor…' : content.hint}</p>
      {demo.error && (
        <p className="demo-error" role="alert">
          {demo.error}
        </p>
      )}
      <button
        type="button"
        className="btn btn-primary demo-next"
        onClick={demo.next}
        disabled={!demo.canNext || demo.busy}
        aria-busy={demo.busy}
      >
        {demo.busy ? 'Çalışıyor…' : isDone ? 'Kapat' : 'Next'}
        {!demo.busy && !isDone && <ArrowRight size={16} strokeWidth={2.25} aria-hidden="true" />}
      </button>
    </aside>
  )
}
