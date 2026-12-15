import { ExerciseLibrary } from './Sport'
import { matchSlot } from './planning'
import { useEffect, useRef, useState } from 'react'
import { Pause, Play, Check, X } from 'lucide-react'
import { next, beep, stages, type Cursor } from './timer'
import { id, iso } from './model'
import { type Run, useApp, Modal } from './ui'
export function Player({ run, close }: { run: Run; close: () => void }) {
  const { db, t, update, notify, setDay } = useApp()
  const [items, change] = useState(run.workout.exercises)
  const [adding, browse] = useState(false)
  const [position, setPosition] = useState(() => next(items)!)
  const { stage, index, set } = position
  const e = items[index]
  const seconds = e[stages[stage]]
  const [left, display] = useState(seconds)
  const [paused, pause] = useState(false)
  const [confirmingExit, setConfirmingExit] = useState(false)
  const stopped = paused || confirmingExit || adding
  const state = useRef({ elapsed: 0, mark: performance.now(), spent: 0, last: seconds, finished: false })
  const s = state.current
  function advance(cursor: Cursor) {
    const dest = next(items, cursor)
    if (!dest) {
      s.finished = true
      update({
        sessions: [
          ...db.sessions,
          {
            id: id(),
            day: iso(),
            slot: run.slot ?? matchSlot(db, iso(), 'w:' + run.workout.id),
            workoutId: run.workout.id,
            name: run.workout.name,
            seconds: Math.max(1, Math.round(s.elapsed / 1000)),
            exercises: items,
            notes: '',
            km: 0,
          },
        ],
      })
      close()
      setDay(iso())
      notify(
        t(
          'Completato! Puoi aggiornare serie e sensazioni nell’agenda.',
          'Done! Review sets and feedback in your agenda.',
        ),
      )
      return
    }
    s.last = items[dest.index][stages[dest.stage]]
    setPosition(dest)
    display(s.last)
    return dest
  }
  function tick() {
    if (s.finished || stopped) return
    const now = performance.now()
    s.spent += now - s.mark
    s.elapsed += now - s.mark
    s.mark = now
    let cursor: Cursor | undefined = position
    let length = seconds
    let changed = false
    while (cursor && length && s.spent >= length * 1000) {
      s.spent -= length * 1000
      cursor = advance(cursor)
      changed = true
      if (cursor) length = items[cursor.index][stages[cursor.stage]]
    }
    const remaining = Math.ceil(length - s.spent / 1000)
    if (changed) beep(3)
    if (length && cursor) {
      if (!changed && s.last !== remaining && remaining <= 3) beep(1)
      display(remaining)
      s.last = remaining
    }
  }
  useEffect(() => {
    if (stopped || !seconds) return
    const interval = setInterval(tick, 120)
    return () => clearInterval(interval)
  })
  useEffect(() => {
    let lock: WakeLockSentinel | undefined,
      alive = true
    const wake = async () => {
      if (!navigator.wakeLock || document.hidden) return
      try {
        const l = await navigator.wakeLock.request('screen')
        if (alive) lock = l
        else void l.release()
      } catch {}
    }
    void wake()
    document.addEventListener('visibilitychange', wake)
    return () => {
      alive = false
      void lock?.release()
      document.removeEventListener('visibilitychange', wake)
    }
  }, [])
  function requestExit() {
    tick()
    if (!s.finished) setConfirmingExit(true)
  }
  function cancelExit() {
    s.mark = performance.now()
    setConfirmingExit(false)
  }
  if (adding) {
    const resume = () => {
      s.mark = performance.now()
      browse(false)
    }
    return (
      <ExerciseLibrary
        close={resume}
        select={(exercise) => {
          change([...items, exercise])
          resume()
        }}
      />
    )
  }
  if (confirmingExit) {
    return (
      <Modal key="exit" title={t('Uscire dall’allenamento?', 'Exit workout?')} close={cancelExit}>
        <p>
          {t(
            'Se esci, questa sessione non verrà registrata nei progressi.',
            'If you exit, this session won’t be logged in your progress.',
          )}
        </p>
        <div className="two">
          <button onClick={cancelExit}>{t('Annulla', 'Cancel')}</button>
          <button className="danger" onClick={close}>
            {t('Esci', 'Exit')}
          </button>
        </div>
      </Modal>
    )
  }
  const phase = [t('Preparazione', 'Preparation'), t('Esercizio', 'Exercise'), t('Recupero', 'Rest')][
    stage
  ]
  return (
    <Modal title={run.workout.name} close={requestExit}>
      <div className="player stack">
        <small>
          {index + 1} / {items.length} · {t('Serie', 'Set')} {set} / {e.cycles}
        </small>
        <h2>{e.name}</h2>
        {seconds ? (
          <>
            <strong className="accent">{paused ? t('Pausa', 'Paused') : phase}</strong>
            <b className="clock">{left}</b>
          </>
        ) : (
          <strong className="accent">
            {e.reps ? e.reps + ' ' + t('ripetizioni', 'reps') : t('Libero', 'Freeform')}
          </strong>
        )}
        {Boolean(e.kg || (seconds && e.reps) || e.notes) && (
          <p>
            {[
              seconds && e.reps ? e.reps + ' ' + t('ripetizioni', 'reps') : '',
              e.kg ? e.kg + ' kg' : '',
              e.notes,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        )}
        {!seconds && (
          <button
            className="primary"
            disabled={paused}
            onClick={() => {
              tick()
              s.spent = 0
              advance(position)
            }}
          >
            <Check />
            {set === e.cycles ? t('Esercizio fatto', 'Exercise done') : t('Serie fatta', 'Set done')}
          </button>
        )}
        <button
          onClick={() => {
            tick()
            if (!s.finished) browse(true)
          }}
        >
          {t('+ Solo per oggi', '+ Just for today')}
        </button>
        <div className={seconds ? 'two' : 'stack'}>
          <button onClick={requestExit}>
            <X />
            {t('Esci', 'Exit')}
          </button>
          {seconds > 0 && (
            <button
              className="primary"
              onClick={() => {
                if (!paused) tick()
                else s.mark = performance.now()
                pause(!paused)
              }}
            >
              {paused ? (
                <>
                  <Play />
                  {t('Riprendi', 'Resume')}
                </>
              ) : (
                <>
                  <Pause />
                  {t('Pausa', 'Pause')}
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}
