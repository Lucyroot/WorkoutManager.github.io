import { dueMeals } from './habits'
import { useState, useRef, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import {
  House,
  Dumbbell,
  Utensils,
  ChartNoAxesColumn,
  UserRound,
  Moon,
  Sun,
  AlertTriangle,
} from 'lucide-react'
import { Capacitor } from '@capacitor/core'
import '@fontsource-variable/manrope'
import './styles.css'
import { load, save, download, MigrationError, type Snapshot } from './storage'
import { translator, iso, id, type DB } from './model'
import { Context, type Page, type Run, type Task } from './ui'
import { soundOn } from './timer'
import { Home } from './Home'
import { Sport } from './Sport'
import { Progress } from './Progress'
import { Profile } from './Profile'
import { Nutrition } from './Nutrition'
import { Player } from './Player'

function App({ first }: { first: Snapshot }) {
  const [db, set] = useState(first.data)
  const latest = useRef(first),
    queue = useRef(Promise.resolve())
  const [pending, waiting] = useState(0)
  const [failed, fail] = useState(false)
  const [toast, say] = useState('')
  const clear = useRef<number>(0)
  const [page, show] = useState<Page>('home'),
    [task, request] = useState<Task>(null)
  const [player, play] = useState<Run>()
  const [today, date] = useState(iso()),
    [day, setDay] = useState(today)
  const p = db.profile,
    t = translator(p.lang)
  const dark = p.theme === 'dark'
  useEffect(() => {
    document.documentElement.dataset.theme = p.theme
    document.documentElement.lang = p.lang
    document
      .querySelector('meta[name=theme-color]')
      ?.setAttribute('content', dark ? '#101113' : '#f3f5f2')
  }, [p.theme, p.lang])
  useEffect(() => {
    const timer = setInterval(() => {
      const now = iso()
      if (today !== now) {
        date(now)
        if (day === today) setDay(now)
      }
    }, 15000)
    return () => clearInterval(timer)
  }, [today, day])
  function notify(s: string) {
    say(s)
    window.clearTimeout(clear.current)
    clear.current = window.setTimeout(() => say(''), 4200)
  }
  useEffect(() => {
    if (!pending && !failed) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [pending, failed])
  function update(data: Partial<DB>) {
    const previous = latest.current
    const next = { rev: id(), data: { ...previous.data, ...data } }
    latest.current = next
    set(next.data)
    waiting((x) => x + 1)
    queue.current = queue.current
      .then(() => save(next, previous.rev))
      .catch(() => fail(true))
      .finally(() => waiting((x) => x - 1))
  }
  useEffect(() => {
    function refreshHabits() {
      if (document.hidden) return
      const snapshot = latest.current.data
      const now = new Date()
      const due = dueMeals(snapshot, iso(now), now.getHours())
      if (due.length) update({ mealMarks: [...snapshot.mealMarks, ...due] })
    }
    refreshHabits()
    document.addEventListener('visibilitychange', refreshHabits)
    const timer = setInterval(refreshHabits, 30000)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refreshHabits)
    }
  }, [db.mealHabits, db.mealMarks, db.logs, today])
  function go(next: Page, intent: Task = null) {
    show(next)
    request(intent)
    window.scrollTo(0, 0)
  }
  const pages = [
    ['home', House, 'Home', Home],
    ['sport', Dumbbell, 'Sport', Sport],
    ['nutrition', Utensils, t('Alimentazione', 'Nutrition'), Nutrition],
    ['progress', ChartNoAxesColumn, t('Progressi', 'Progress'), Progress],
    ['profile', UserRound, t('Profilo', 'Profile'), Profile],
  ] as const
  const Body = pages.find(([name]) => name === page)![3]
  return (
    <Context.Provider
      value={{
        db,
        update,
        t,
        day,
        setDay,
        today,
        go,
        task,
        notify,
        run: (r) => {
          soundOn()
          play(r)
        },
      }}
    >
      <header>
        <div className="shell">
          <button className="plain brand" onClick={() => go('home')}>
            <svg viewBox="0 0 42 32">
              <path fill="currentColor" d="M0 4h9l5 14L19 4h8L17 29H9zm21 25L31 4h10L30 29z" />
            </svg>
            Workout Manager
          </button>
          <nav>
            {pages.map(([name, Icon, label]) => (
              <button
                aria-current={page === name ? 'page' : undefined}
                key={name}
                onClick={() => go(name)}
              >
                <Icon />
                <span>{label}</span>
              </button>
            ))}
          </nav>
          <button
            className="icon theme"
            aria-label={t('Cambia tema', 'Toggle theme')}
            onClick={() => update({ profile: { ...p, theme: dark ? 'light' : 'dark' } })}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
        </div>
      </header>
      <main aria-busy={pending > 0} className="shell stack">
        {failed && (
          <div role="alert" className="failure">
            <AlertTriangle />
            {t(
              'Salvataggio bloccato. Controlla lo spazio o altre schede aperte. Esporta i dati e ricarica.',
              'Saving blocked. Check storage or other tabs. Export your data and reload.',
            )}{' '}
            <button onClick={() => download(db)}>Backup</button>
          </div>
        )}
        <Body />
      </main>
      {player && <Player run={player} close={() => play(undefined)} />}
      {toast && <Notice message={toast} />}
    </Context.Provider>
  )
}
function Notice({ message }: { message: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.showPopover?.()
  }, [message])
  return (
    <div ref={ref} popover="manual" className="toast" role="status">
      {message}
    </div>
  )
}
const root = createRoot(document.getElementById('root')!)
function error(issue: unknown) {
  const t = translator(navigator.language.slice(0, 2))
  const backup = () => {
    try {
      const raw = localStorage.getItem('workouts')
      if (raw) download(new Blob([raw], { type: 'application/json' }), 'original.json')
    } catch {}
  }
  root.render(
    <main className="shell stack">
      <h1>Workout Manager</h1>
      {issue instanceof MigrationError ? (
        <>
          <p>
            {t(
              'Alcune schede precedenti contengono valori non validi. Puoi importare le sole schede valide. I dati originali restano nel browser.',
              'Some previous workouts have invalid values. You can import just the valid workouts. The originals will stay in this browser.',
            )}
          </p>
          <button onClick={backup}>{t('Scarica originali', 'Download originals')}</button>
          <button
            className="primary"
            onClick={() => {
              backup()
              start(true)
            }}
          >
            {t('Continua con le schede valide', 'Continue with valid workouts')}
          </button>
        </>
      ) : (
        <p>
          {t(
            'Archivio non disponibile. Abilita la memoria del sito e riprova.',
            'Storage unavailable. Enable site storage and try again.',
          )}
        </p>
      )}
      <button onClick={() => location.reload()}>{t('Riprova', 'Retry')}</button>
    </main>,
  )
}
function start(recover = false) {
  load(recover)
    .then((first) => root.render(<App first={first} />))
    .catch(error)
}
start()
if (import.meta.env.PROD && !Capacitor.isNativePlatform() && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js').catch(() => {})
