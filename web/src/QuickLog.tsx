import { movements, matchesMovement, template, normalize } from './movements'
import { identify, norm } from './analytics'
import { useMemo, useState } from 'react'
import { CheckCheck, Plus, X, Dumbbell, Check } from 'lucide-react'
import { useApp, Modal, NumberBox } from './ui'
import { id, type Exercise, type Workout } from './model'
import { matchSlot } from './planning'
import { parseQuickExercise, quickLabel, quickExercises } from './quick'

export function QuickLog() {
  const { t } = useApp()
  const [open, show] = useState(false)
  return (
    <>
      <button className="quickLaunch" onClick={() => show(true)}>
        <CheckCheck />
        {t('Già fatto oggi', 'Log today’s workout')}
      </button>
      {open && <LogToday close={() => show(false)} />}
    </>
  )
}

function LogToday({ close }: { close: () => void }) {
  const { db, t, update, today, setDay, notify } = useApp()
  const [sheet, pick] = useState<Workout>()
  const [extras, setExtras] = useState<Exercise[]>([])
  const [query, search] = useState('')
  const [minutes, time] = useState('')
  const [limit, more] = useState(5)
  const catalog = useMemo(() => quickExercises(db), [db])
  const options = useMemo(
    () =>
      db.workouts
        .filter((w) => w.exercises.length)
        .map((w) => ({ w, slot: matchSlot(db, today, 'w:' + w.id) }))
        .sort((a, b) => Number(!!b.slot) - Number(!!a.slot)),
    [db, today],
  )
  const filter = query.trim().toLowerCase()
  const workouts = options.filter(({ w }) => w.name.toLowerCase().includes(filter))
  const exercises = catalog.filter((e) => [e.name, e.focus].join(' ').toLowerCase().includes(filter))
  const exactWorkout = !sheet && workouts.find(({ w }) => w.name.toLowerCase() === filter)?.w
  const exactExercise = exercises.find((e) => e.name.toLowerCase() === filter)
  const typed = parseQuickExercise(query)
  const suggestions =
    filter && normalize(filter)
      ? movements
          .filter(
            (m) =>
              matchesMovement(m, filter) && !exercises.some((e) => e.movement === 'catalog:' + m.key),
          )
          .slice(0, 4)
      : []
  if (typed?.reps) {
    const same = catalog.find((e) => norm(e.name) === norm(typed.name))
    const entry = movements.find(
      (m) => m.dose.reps && [m.it, m.en].some((name) => normalize(name) === normalize(typed.name)),
    )
    const source = same ?? (entry ? template(entry, t) : undefined)
    if (source?.met && source.secondsPerRep) {
      typed.met = source.met
      typed.secondsPerRep = source.secondsPerRep
      typed.movement = source.movement
    }
  }
  function reset() {
    search('')
    more(5)
  }
  function add(e: Exercise) {
    setExtras([...extras, e])
    reset()
  }
  const slot = options.find((x) => x.w === sheet)?.slot
  const validMinutes = !minutes || (+minutes > 0 && +minutes <= 1440 && Number.isInteger(+minutes))
  // Only an explicit sets/reps expression can bypass the Add button.
  const pending = typed?.reps ? typed : undefined
  function save() {
    const extra = pending ? [...extras, pending] : extras
    if (!sheet && !extra.length) return
    const movements = new Map<string, string>()
    const exercises = extra.map((e) => {
      const key = norm(e.name)
      const movement = e.movement ?? movements.get(key) ?? identify(db, e.name)
      movements.set(key, movement)
      return { ...e, movement }
    })
    const name = [sheet?.name, ...extra.map(quickLabel)].filter(Boolean).join(' + ').slice(0, 500)
    update({
      sessions: [
        ...db.sessions,
        {
          id: id(),
          day: today,
          workoutId: sheet?.id,
          quickSheet: sheet?.name,
          quickCount: sheet?.exercises.length,
          slot,
          name,
          seconds: Number(minutes) * 60,
          km: 0,
          notes: '',
          exercises: [...(sheet?.exercises ?? []), ...exercises],
        },
      ],
    })
    setDay(today)
    close()
    notify(t('Sessione registrata oggi', 'Session logged for today'))
  }
  return (
    <Modal title={t('Già fatto oggi', 'Log today’s workout')} close={close}>
      <div className="quickLog stack">
        {(sheet || extras.length > 0) && (
          <div className="quickPicked">
            {sheet && (
              <div className="row">
                <strong>{sheet.name}</strong>
                <button
                  className="icon"
                  aria-label={t('Rimuovi scheda', 'Remove workout')}
                  onClick={() => pick(undefined)}
                >
                  <X />
                </button>
              </div>
            )}
            {extras.map((e, i) => (
              <div className="row" key={i}>
                <strong>{quickLabel(e)}</strong>
                <button
                  className="icon"
                  aria-label={t('Rimuovi ', 'Remove ') + e.name}
                  onClick={() => setExtras(extras.filter((_, k) => i !== k))}
                >
                  <X />
                </button>
              </div>
            ))}
          </div>
        )}
        <label>
          {t('Cerca o scrivi un esercizio', 'Search or type an exercise')}
          <input
            type="search"
            maxLength={120}
            placeholder="Squat 3x10"
            value={query}
            onChange={(ev) => {
              search(ev.target.value)
              more(5)
            }}
            onKeyDown={(ev) => {
              if (ev.key === 'Enter' && typed && !ev.nativeEvent.isComposing) {
                ev.preventDefault()
                if (exactWorkout) {
                  pick(exactWorkout)
                  reset()
                } else add(exactExercise ?? typed)
              }
            }}
          />
        </label>
        {pending && (
          <div className="row wrap">
            <strong className="accent">
              <Check /> {quickLabel(pending)}
            </strong>
            <button className="link" onClick={() => add(pending)}>
              <Plus />
              {t('Altro esercizio', 'Another exercise')}
            </button>
          </div>
        )}
        {filter &&
          !pending &&
          !exactWorkout &&
          !exactExercise &&
          (typed ? (
            <button className="quickOption" onClick={() => add(typed)}>
              <Plus />
              <span>
                {t('Aggiungi', 'Add')} {quickLabel(typed)}
              </span>
            </button>
          ) : (
            <small role="alert">
              {t(
                'Controlla serie e ripetizioni, ad esempio Squat 3x10.',
                'Check sets and reps, e.g. Squat 3x10.',
              )}
            </small>
          ))}
        {!filter && (
          <small>
            {t(
              'Scegli una scheda, aggiungi esercizi o fai entrambe le cose. Puoi scrivere anche “Squat 3x10 40kg”.',
              'Pick a workout, add exercises or do both. You can also type “Squat 3x10 40kg”.',
            )}
          </small>
        )}
        {!pending && !sheet && workouts.length > 0 && (
          <>
            <strong>{t('Schede', 'Workouts')}</strong>
            {workouts.slice(0, limit).map(({ w, slot }) => (
              <button
                className="quickOption"
                key={w.id}
                onClick={() => {
                  pick(w)
                  reset()
                }}
              >
                <Dumbbell />
                <span>
                  {w.name}
                  <small>
                    {slot ? t('In programma oggi · ', 'Scheduled today · ') : ''}
                    {w.exercises.length}{' '}
                    {w.exercises.length === 1 ? t('esercizio', 'exercise') : t('esercizi', 'exercises')}
                  </small>
                </span>
                <Plus />
              </button>
            ))}
          </>
        )}
        {!pending && exercises.length > 0 && (
          <>
            <strong>{t('Esercizi', 'Exercises')}</strong>
            {exercises.slice(0, limit).map((e, i) => (
              <button className="quickOption" key={i} onClick={() => add(e)}>
                <Plus />
                <span>
                  {quickLabel(e)}
                  {e.focus && <small>{e.focus}</small>}
                </span>
              </button>
            ))}
          </>
        )}
        {!pending && suggestions.length > 0 && (
          <>
            <strong>{t('Catalogo', 'Catalog')}</strong>
            {suggestions.map((m) => {
              const e = template(m, t)
              return (
                <button className="quickOption" key={m.key} onClick={() => add(e)}>
                  <Plus />
                  <span>
                    {quickLabel(e)}
                    <small>{e.focus}</small>
                  </span>
                </button>
              )
            })}
          </>
        )}
        {!pending && (exercises.length > limit || (!sheet && workouts.length > limit)) && (
          <button onClick={() => more(limit + 10)}>{t('Mostra altri', 'Show more')}</button>
        )}
      </div>
      <div className="quickSave">
        <NumberBox
          label={t('Minuti (facoltativi)', 'Minutes (optional)')}
          min={1}
          max={1440}
          required={false}
          value={minutes}
          onChange={(ev) => time(ev.target.value)}
        />
        <button
          className="primary full"
          disabled={!validMinutes || (!sheet && !extras.length && !pending) || (!!filter && !pending)}
          onClick={save}
        >
          <Check />
          {t('Registra oggi', 'Log today')}
        </button>
      </div>
    </Modal>
  )
}
