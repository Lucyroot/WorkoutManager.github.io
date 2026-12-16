import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { results, type Actual } from './analytics'
import { available, type Session, type T, type Metric, type SetResult } from './model'
import { useApp, Modal, Form, NumberBox, Field, n, val } from './ui'

export const sports = (t: T) => ({
  gym: t('Palestra', 'Gym'),
  climb: t('Arrampicata', 'Climbing'),
  run: t('Corsa', 'Running'),
  swim: t('Nuoto', 'Swimming'),
  bike: t('Ciclismo', 'Cycling'),
  yoga: 'Yoga',
  calisthenics: 'Calisthenics',
})
export const labels = (t: T): Record<string, string> => ({
  '@tries': t('Tentativi', 'Attempts'),
  '@routes': t('Vie completate', 'Routes completed'),
  '@active': t('Tempo attivo', 'Active time'),
  '@laps': t('Vasche', 'Lengths'),
  '@gain': t('Dislivello', 'Elevation gain'),
  '@hold': t('Tenuta', 'Hold'),
  '@mobility': t('Mobilità percepita', 'Perceived mobility'),
  '@extra': t('Zavorra', 'Added weight'),
  '@reps': t('Ripetizioni', 'Reps'),
})
const presets: Record<string, string[]> = {
  climb: ['@tries', '@routes', '@active'],
  run: ['@gain'],
  bike: ['@gain'],
  swim: ['@laps'],
  yoga: ['@hold', '@mobility'],
  calisthenics: ['@hold', '@extra', '@reps'],
}
const units: Record<string, string> = {
  '@active': 'min',
  '@gain': 'm',
  '@hold': 's',
  '@mobility': '/10',
  '@extra': 'kg',
}
export function SessionDetails({ session }: { session: Session }) {
  const { t } = useApp()
  const [open, show] = useState(false)
  return (
    <>
      <button className="link sessionDetails" onClick={() => show(true)}>
        {t('Serie e sensazioni', 'Sets and feedback')}
      </button>
      {open && <Editor session={session} close={() => show(false)} />}
    </>
  )
}

function Editor({ session: s, close }: { session: Session; close: () => void }) {
  const { db, t, update } = useApp()
  const [sport, choose] = useState(
    s.sport ??
      Object.entries(sports(t)).find(([, name]) => name.toLowerCase() === s.name.toLowerCase())?.[0] ??
      '',
  )
  const [rows, change] = useState(() => s.exercises.map(results))
  const [custom, setCustom] = useState(() =>
    (s.metrics ?? []).filter((m) => !m.name.startsWith('@')).map((m, i) => ({ ...m, key: String(i) })),
  )
  const fields = labels(t)
  const feedback = [
    ['effort', t('Sforzo', 'Effort')],
    ['fatigue', t('Fatica muscolare', 'Muscle fatigue')],
    ['energy', t('Energia', 'Energy')],
  ] as const
  const [error, warn] = useState('')
  const previousMetrics = [
    ...new Map(
      db.sessions
        .flatMap((x) => x.metrics ?? [])
        .filter((m) => !m.name.startsWith('@'))
        .map((m) => [m.name, m]),
    ).values(),
  ].filter((m) => !custom.some((x) => x.name === m.name))
  function save(d: FormData) {
    const exercises = s.exercises.map((e, i): Actual => {
      const sets = rows[i].map((r, j): SetResult => {
        const key = i + '-' + j
        return {
          reps: n(d, key + 'r'),
          kg: n(d, key + 'k'),
          seconds: e.exerciseTime ? n(d, key + 's') : r.seconds,
          effort: available('recovery') ? n(d, key + 'e') || undefined : r.effort,
        }
      })
      return {
        ...e,
        sets,
        cycles: sets.length,
        reps: sets[0].reps,
        kg: sets[0].kg,
        exerciseTime: sets[0].seconds,
        secondsPerRep: e.secondsPerRep ? n(d, 'tempo' + i) : undefined,
      }
    })
    const metrics: Metric[] = (presets[sport] ?? [])
      .filter((key) => val(d, key))
      .map((name) => ({ name, unit: units[name] ?? '', value: n(d, name) }))
    for (const m of custom)
      metrics.push({
        name: val(d, m.key + 'name'),
        unit: val(d, m.key + 'unit'),
        value: n(d, m.key + 'value'),
      })
    if (
      new Set(metrics.map((m) => m.name.toLowerCase())).size !== metrics.length ||
      custom.some((m) => val(d, m.key + 'name').startsWith('@'))
    ) {
      warn(t('Usa nomi diversi e senza @ iniziale.', 'Use unique names without a leading @.'))
      return
    }
    const changed = exercises.some(
      (e, i) =>
        JSON.stringify(results(s.exercises[i]).map(({ kg, reps, seconds }) => [kg, reps, seconds])) !==
        JSON.stringify(e.sets!.map(({ kg, reps, seconds }) => [kg, reps, seconds])),
    )
    const name =
      changed && s.name.includes(' × ')
        ? (s.quickSheet
            ? [s.quickSheet, ...exercises.slice(s.quickCount ?? 0).map((e) => e.name)]
            : exercises.map((e) => e.name)
          )
            .join(' + ')
            .slice(0, 500)
        : s.name
    const entry: Session = {
      ...s,
      markedDone: undefined,
      name,
      exercises,
      metrics,
      sport: sport || undefined,
      grade: val(d, 'grade') || undefined,
      km: n(d, 'km'),
      seconds:
        val(d, 'duration') === String(s.seconds / 60) ? s.seconds : Math.round(n(d, 'duration') * 60),
      ...(available('recovery')
        ? {
            effort: n(d, 'effort') || undefined,
            fatigue: n(d, 'fatigue') || undefined,
            energy: n(d, 'energy') || undefined,
            muscles: val(d, 'muscles'),
          }
        : {}),
      notes: val(d, 'notes'),
    }
    update({ sessions: db.sessions.map((x) => (x.id === s.id ? entry : x)) })
    close()
  }
  return (
    <Modal title={s.name} close={close}>
      <Form onSave={save}>
        <small>
          {t('Modifica solo la sessione del ', 'Changes only affect the session on ')}
          {s.day}
        </small>
        {s.exercises.map((e, i) => (
          <details key={i} className="setEditor" open={s.exercises.length === 1}>
            <summary>
              {e.name} · {t('Serie', 'Sets')} {rows[i].length}
            </summary>
            {e.secondsPerRep && (
              <NumberBox
                label={t('Secondi per ripetizione', 'Seconds per rep')}
                name={'tempo' + i}
                defaultValue={e.secondsPerRep}
                step="any"
                min={0.1}
                max={120}
              />
            )}
            {rows[i].map((r, j) => {
              const key = i + '-' + j
              return (
                <div key={key} className="line">
                  <div className="row">
                    <strong>
                      {t('Serie', 'Set')} {j + 1}
                    </strong>
                    {rows[i].length > 1 && j === rows[i].length - 1 && (
                      <button
                        type="button"
                        className="icon"
                        aria-label={t('Togli ultima serie', 'Remove last set')}
                        onClick={() => change(rows.map((rs, k) => (i === k ? rs.slice(0, -1) : rs)))}
                      >
                        <X />
                      </button>
                    )}
                  </div>
                  <div className="two">
                    <NumberBox
                      label={t('Ripetizioni', 'Reps')}
                      name={key + 'r'}
                      defaultValue={r.reps}
                      max={10000}
                    />
                    <NumberBox label="kg" name={key + 'k'} step="any" defaultValue={r.kg} />
                    {e.exerciseTime > 0 && (
                      <NumberBox
                        label={t('Durata (s)', 'Duration (s)')}
                        name={key + 's'}
                        min={1}
                        max={86400}
                        defaultValue={r.seconds}
                      />
                    )}
                    {available('recovery') && (
                      <NumberBox
                        label={t('Sforzo 1–10', 'Effort 1–10')}
                        name={key + 'e'}
                        min={1}
                        max={10}
                        required={false}
                        defaultValue={r.effort}
                      />
                    )}
                  </div>
                </div>
              )
            })}
            <button
              type="button"
              disabled={rows[i].length >= 999}
              onClick={() =>
                change(
                  rows.map((rs, k) => (i === k ? [...rs, { ...rs.at(-1)!, effort: undefined }] : rs)),
                )
              }
            >
              <Plus />
              {t('Aggiungi serie', 'Add set')}
            </button>
          </details>
        ))}
        <label>
          Sport
          <select value={sport} onChange={(ev) => choose(ev.target.value)}>
            <option value="">{t('Altro', 'Other')}</option>
            {Object.entries(sports(t)).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        {s.sport && sport !== s.sport && (s.grade || s.metrics?.some((m) => m.name.startsWith('@'))) && (
          <small role="alert">
            {t(
              'Cambiando sport, i parametri specifici del precedente sport saranno sostituiti al salvataggio.',
              'Changing sport replaces the previous sport-specific metrics when saved.',
            )}
          </small>
        )}
        <div className="two">
          <NumberBox
            name="duration"
            label={t('Durata (min)', 'Duration (min)')}
            step="any"
            max={1440}
            required={false}
            defaultValue={s.seconds ? s.seconds / 60 : ''}
          />
          <NumberBox
            name="km"
            label={t('Distanza (km)', 'Distance (km)')}
            step="any"
            required={false}
            defaultValue={s.km || ''}
          />
          {sport === 'climb' && (
            <Field
              name="grade"
              label={t('Grado', 'Grade')}
              maxLength={80}
              defaultValue={s.grade}
              required={false}
            />
          )}
          {(presets[sport] ?? []).map((key) => (
            <NumberBox
              key={key}
              name={key}
              label={fields[key] + ' ' + (units[key] ?? '')}
              max={key === '@mobility' ? 10 : 100000}
              step="any"
              required={false}
              defaultValue={s.metrics?.find((m) => m.name === key)?.value}
            />
          ))}
        </div>
        {custom.map((m) => (
          <div key={m.key} className="stack line">
            <div className="row">
              <div className="grow">
                <Field label={t('Parametro', 'Metric')} name={m.key + 'name'} defaultValue={m.name} />
              </div>
              <button
                className="icon"
                type="button"
                aria-label={t('Rimuovi parametro', 'Remove metric')}
                onClick={() => setCustom(custom.filter((x) => x.key !== m.key))}
              >
                <X />
              </button>
            </div>
            <div className="two">
              <NumberBox
                name={m.key + 'value'}
                label={t('Valore', 'Value')}
                step="any"
                defaultValue={m.value}
              />
              <Field
                name={m.key + 'unit'}
                label={t('Unità', 'Unit')}
                required={false}
                maxLength={40}
                defaultValue={m.unit}
              />
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            setCustom([...custom, { key: crypto.randomUUID(), name: '', value: 0, unit: '' }])
          }
        >
          <Plus />
          {t('Parametro personalizzato', 'Custom metric')}
        </button>
        {previousMetrics.length > 0 && (
          <div className="actions">
            {previousMetrics.slice(-5).map((m) => (
              <button
                type="button"
                key={m.name}
                onClick={() => setCustom([...custom, { ...m, value: 0, key: crypto.randomUUID() }])}
              >
                <Plus />
                {m.name} {m.unit}
              </button>
            ))}
          </div>
        )}
        {available('recovery') && (
          <>
            <h3>{t('Sensazioni', 'Feedback')}</h3>
            <small>
              {t(
                'Da 1 (minimo) a 10 (massimo). Lascia vuoto se non ricordi.',
                'From 1 (lowest) to 10 (highest). Leave blank if unsure.',
              )}
            </small>
            <div className="two">
              {feedback.map(([key, label]) => (
                <NumberBox
                  key={key}
                  label={label}
                  name={key}
                  required={false}
                  min={1}
                  max={10}
                  defaultValue={s[key]}
                />
              ))}
            </div>
            <Field
              label={t('Gruppi muscolari', 'Muscle groups')}
              placeholder={t('Gambe, schiena', 'Legs, back')}
              name="muscles"
              required={false}
              defaultValue={s.muscles}
            />
          </>
        )}
        <label>
          {t('Note', 'Notes')}
          <textarea name="notes" maxLength={4000} defaultValue={s.notes} />
        </label>
        {error && <small role="alert">{error}</small>}
      </Form>
    </Modal>
  )
}
