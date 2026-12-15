import { useState } from 'react'
import { available, type Session, type T } from './model'
import { fmt, num, useApp } from './ui'
import { stats, performances, comparable, forecast, recovery, type Point, ageAt } from './analytics'
import { Trend } from './Trend'
import { sports, labels } from './SessionDetails'

const names = (t: T) => ({
  load: t('Carico massimo', 'Heaviest load'),
  count: t('Serie', 'Sets'),
  reps: t('Ripetizioni migliori', 'Most reps in one set'),
  total: t('Ripetizioni totali', 'Total reps'),
  volume: t('Volume esterno', 'External volume'),
  max: t('Massimale stimato', 'Estimated one-rep max'),
  seconds: t('Tempo attivo', 'Active time'),
})
type Key = keyof ReturnType<typeof stats>
const units = { load: 'kg', count: '', reps: '', total: '', volume: 'kg', max: 'kg', seconds: 's' }
const signed = (v: number) => (v > 0 ? '+' : '') + num(v)

export function Performance({
  sessions,
  end,
  project = false,
}: {
  sessions: Session[]
  end: string
  project?: boolean
}) {
  const { db, t } = useApp()
  const lang = db.profile.lang
  const groups = performances(sessions)
  const [choice, select] = useState('')
  const [metric, set] = useState<Key>('load')
  const [rep, setRep] = useState(0)
  const key = groups.has(choice) ? choice : ([...groups.keys()].at(-1) ?? '')
  const group = groups.get(key)
  const rows = group?.rows ?? []
  const history = rows.map(({ session, sets }) => ({ day: session.day, ...stats(sets) }))
  const latest = history.at(-1),
    first = history[0]
  const observations = new Map<number, Set<string>>()
  for (const { session, sets } of rows)
    for (const s of sets)
      if (s.kg && s.reps && !s.seconds) {
        if (!observations.has(s.reps)) observations.set(s.reps, new Set())
        observations.get(s.reps)!.add(session.day)
      }
  const options = [...observations.keys()].sort((a, b) => a - b)
  const mostFrequent = options
    .slice()
    .sort((a, b) => observations.get(b)!.size - observations.get(a)!.size)[0]
  const reps = options.includes(rep) ? rep : mostFrequent
  const fixed = reps ? comparable(rows, reps) : []
  const fields = names(t)
  const keys = (Object.keys(fields) as Key[]).filter((k) => history.some((h) => h[k] > 0))
  const visible = keys.includes(metric) ? metric : keys[0]
  const prev = history.at(-2)
  const before =
    !project && sessions.length
      ? (performances(db.sessions.filter((s) => s.day < sessions[0].day))
          .get(key)
          ?.rows.map((row) => stats(row.sets)) ?? [])
      : []
  return (
    <section className="card stack">
      <h2>
        {project
          ? t('Proiezione del carico', 'Load projection')
          : t('Prestazioni per esercizio', 'Exercise performance')}
      </h2>
      {group && latest ? (
        <>
          <label>
            {t('Esercizio', 'Exercise')}
            <select
              value={key}
              onChange={(ev) => {
                select(ev.target.value)
                setRep(0)
              }}
            >
              {[...groups].map(([id, g]) => (
                <option key={id} value={id}>
                  {g.name} ({g.rows.length})
                </option>
              ))}
            </select>
          </label>
          {!project && (
            <>
              <small>
                {fmt(first.day, lang, { dateStyle: 'medium' })} →{' '}
                {fmt(latest.day, lang, { dateStyle: 'medium' })}
              </small>
              <div className="insightGrid">
                {keys.map((k) => (
                  <button key={k} aria-pressed={visible === k} onClick={() => set(k)}>
                    <small>{fields[k]}</small>
                    <b>
                      {k === 'max' && !latest[k] ? '—' : num(latest[k])} {units[k]}
                    </b>
                    {history.length > 1 && (k !== 'max' || (!!first[k] && !!latest[k])) && (
                      <small>
                        {num(first[k])} → {num(latest[k])} ({signed(latest[k] - first[k])})
                      </small>
                    )}
                  </button>
                ))}
              </div>
              <Trend
                key={key + visible}
                data={history
                  .filter((h) => visible !== 'max' || h.max > 0)
                  .map((h) => ({ day: h.day, value: h[visible] }))}
                title={fields[visible]}
                unit={units[visible]}
              />
              {visible === 'max' && (
                <small>
                  {t(
                    'Stima di Epley per serie da 1–10 ripetizioni con carico esterno, senza timer. Indicativa solo per serie vicine al limite.',
                    'Epley estimate for 1–10 untimed reps with external load. Only informative near maximal effort.',
                  )}
                </small>
              )}
              {visible === 'volume' && (
                <small>
                  {t(
                    'Somma dei kg esterni per le ripetizioni di ogni serie.',
                    'Sum of external kg times reps for each set.',
                  )}
                </small>
              )}
              {keys
                .filter((k) => k !== 'max')
                .map((k) => {
                  const record = history.reduce((a, b) => (a[k] >= b[k] ? a : b))
                  return (
                    <div key={k} className="row wrap line">
                      <small>
                        {fields[k]} · {fmt(record.day, lang)}
                      </small>
                      <strong>
                        {record === latest &&
                        (prev || before.length > 0) &&
                        before.every((h) => h[k] < record[k])
                          ? t('Nuovo record', 'New record')
                          : t('Max nel periodo', 'Period best')}{' '}
                        · {num(record[k])} {units[k]}
                      </strong>
                    </div>
                  )
                })}
              {history.length >= 6 &&
                history
                  .slice(-6)
                  .every(
                    (h) =>
                      h.load === latest.load &&
                      h.total === latest.total &&
                      h.count === latest.count &&
                      h.seconds === latest.seconds,
                  ) && (
                  <p>
                    {t(
                      'Carico, volume di ripetizioni, serie e tempo invariati nelle ultime 6 sessioni.',
                      'Peak load, total reps, sets and duration unchanged for 6 sessions.',
                    )}
                  </p>
                )}
              {available('recovery') &&
                rows.length > 1 &&
                (() => {
                  const a = rows.at(-2)!,
                    b = rows.at(-1)!
                  const same =
                    a.sets.length === b.sets.length &&
                    a.sets.every(
                      (s, i) =>
                        s.kg === b.sets[i].kg &&
                        s.reps === b.sets[i].reps &&
                        s.seconds === b.sets[i].seconds &&
                        s.effort &&
                        b.sets[i].effort,
                    )
                  if (!same) return null
                  const mean = (r: typeof a) =>
                    num(r.sets.reduce((sum, s) => sum + s.effort!, 0) / r.sets.length)
                  return (
                    <p>
                      {t('Sforzo medio a parità di lavoro', 'Mean effort at equal work')} · {mean(a)} →{' '}
                      {mean(b)} / 10
                    </p>
                  )
                })()}
            </>
          )}
          {options.length > 0 ? (
            <>
              <label>
                {t('A parità di ripetizioni', 'At the same rep count')}
                <select value={reps} onChange={(e) => setRep(+e.target.value)}>
                  {options.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </label>
              {project ? (
                <Projection data={fixed} end={end} kind="load" />
              ) : (
                <>
                  {fixed.length > 1 && (
                    <p>
                      {t('Variazione del carico', 'Load change')} ·{' '}
                      {signed(fixed.at(-1)!.value - fixed[0].value)} kg × {reps}
                    </p>
                  )}
                  <Trend
                    key={key + reps}
                    data={fixed}
                    title={t('Miglior carico', 'Best load') + ' × ' + reps}
                    unit="kg"
                  />
                </>
              )}
            </>
          ) : (
            project && (
              <small>
                {t(
                  'Servono serie con ripetizioni e carico esterno.',
                  'Log weighted repetition sets first.',
                )}
              </small>
            )
          )}
        </>
      ) : (
        <p>
          {t(
            'Completa una scheda o registra un esercizio per iniziare.',
            'Complete a workout or log an exercise to start.',
          )}
        </p>
      )}
    </section>
  )
}

export function Projection({ data, end, kind }: { data: Point[]; end: string; kind: 'body' | 'load' }) {
  const { t, db } = useApp()
  const personal = db.profile.personal
  if (kind === 'body' && personal?.born && ageAt(personal.born, end) < 18)
    return (
      <p>{t('Previsioni sul peso riservate agli adulti.', 'Weight projections are for adults only.')}</p>
    )
  const f = forecast(data, end, kind)
  if (!f)
    return (
      <p>
        {t(
          'Dati insufficienti o troppo variabili. Servono almeno 5 giorni con valori confrontabili su 3 settimane, negli ultimi 90 giorni, e un dato nelle ultime 2 settimane.',
          'Insufficient or highly variable data. Log comparable values on at least 5 days across 3 weeks in the last 90 days, including one in the last 2 weeks.',
        )}
      </p>
    )
  const target = kind === 'body' ? personal?.targetKg : undefined
  const weeks = target ? (target - f.last[1]) / f.delta : 0
  return (
    <>
      <p>
        {t('Ultimo dato', 'Latest entry')} · {fmt(f.last[0], db.profile.lang, { dateStyle: 'medium' })} ·{' '}
        {num(f.last[1])} kg
      </p>
      <small>
        {t('Se continua la tendenza, tra 4 settimane', 'If the trend continues, in 4 weeks')}
      </small>
      <h2 className="accent">
        {num(f.low)} – {num(f.high)} kg
      </h2>
      <p>
        {signed(f.delta)} kg / {t('settimana', 'week')} · {f.count} {t('giorni con dati', 'logged days')}
      </p>
      {target && (
        <p>
          {t('Obiettivo', 'Goal')} {target} kg ·{' '}
          {target === f.last[1]
            ? t('raggiunto', 'reached')
            : weeks > 0 && weeks <= Math.min(26, (f.span / 7) * 2)
              ? t('circa ', 'about ') +
                Math.ceil(weeks) +
                t(' settimane dall’ultima misura', ' weeks from the last measurement')
              : t('data non stimabile', 'date unavailable')}
        </p>
      )}
      <small>
        {t('Stabilità della tendenza', 'Trend stability')} ·{' '}
        {f.stable ? t('moderata', 'moderate') : t('bassa', 'low')}
      </small>
    </>
  )
}

export function SportMetrics({ sessions }: { sessions: Session[] }) {
  const { t, db } = useApp()
  const [sport, choose] = useState('')
  const [metric, pick] = useState('')
  const sportNames: Record<string, string> = sports(t)
  const sportOf = (s: Session) =>
    s.sport || s.quickSheet || (s.exercises.length === 1 ? s.exercises[0].name : s.name)
  const types = [...new Set(sessions.map(sportOf))]
  const current = types.includes(sport) ? sport : types.at(-1)
  const records = sessions.filter((s) => sportOf(s) === current)
  const series = new Map<string, Point[]>()
  const fields = labels(t)
  const grades = records.filter((s) => s.grade)
  for (const s of records) {
    function add(label: string, v: number) {
      if (!series.has(label)) series.set(label, [])
      series.get(label)!.push({ day: s.day, value: v })
    }
    if (s.seconds) add(t('Durata · min', 'Duration · min'), s.seconds / 60)
    if (s.km) add(t('Distanza · km', 'Distance · km'), s.km)
    if (s.seconds && s.km) {
      add(t('Velocità · km/h', 'Speed · km/h'), (3600 * s.km) / s.seconds)
      add(t('Passo · min/km decimali', 'Pace · decimal min/km'), s.seconds / 60 / s.km)
      if (current === 'swim') add(t('Passo · s/100 m', 'Pace · s/100 m'), s.seconds / (10 * s.km))
    }
    for (const m of s.metrics ?? [])
      add((Object.hasOwn(fields, m.name) ? fields[m.name] : m.name) + ' ' + m.unit, m.value)
  }
  const field = series.has(metric) ? metric : [...series.keys()].at(-1)
  return (
    <section className="card stack">
      <h2>{t('Sport e parametri', 'Sports and metrics')}</h2>
      {current && (
        <label>
          Sport
          <select value={current} onChange={(e) => choose(e.target.value)}>
            {types.map((k) => (
              <option key={k} value={k}>
                {Object.hasOwn(sportNames, k) ? sportNames[k] : k}
              </option>
            ))}
          </select>
        </label>
      )}
      {field ? (
        <>
          <label>
            {t('Parametro', 'Metric')}
            <select value={field} onChange={(e) => pick(e.target.value)}>
              {[...series.keys()].map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </label>
          <Trend key={current + field} title={field} unit="" data={series.get(field)!} />
        </>
      ) : (
        <small>
          {t('Aggiungi i parametri dal diario sportivo.', 'Add metrics from your training log.')}
        </small>
      )}
      {grades.map((s) => (
        <div key={s.id} className="row line">
          <small>{fmt(s.day, db.profile.lang)}</small>
          {t('Grado', 'Grade')} {s.grade}
        </div>
      ))}
    </section>
  )
}

export function Recovery({ sessions }: { sessions: Session[] }) {
  const { t } = useApp()
  const fields = {
    effort: t('Sforzo', 'Effort'),
    fatigue: t('Fatica muscolare', 'Muscle fatigue'),
    energy: t('Energia', 'Energy'),
  }
  const repeated = recovery(sessions)
  return (
    <section className="card stack">
      <h2>{t('Recupero', 'Recovery')}</h2>
      <small>
        {t(
          'Dati soggettivi da 1 a 10. Puoi aggiungerli dal diario sportivo.',
          'Self-reported ratings from 1 to 10. Add them in your training log.',
        )}
      </small>
      {!!repeated.length && (
        <p>
          {t(
            'Fatica crescente per tre giorni consecutivi · ',
            'Increasing fatigue for three consecutive days · ',
          )}
          {repeated.join(', ')}
        </p>
      )}
      {(Object.keys(fields) as (keyof typeof fields)[]).map((k) => (
        <Trend
          key={k}
          title={fields[k]}
          unit="/10"
          data={sessions.flatMap((s) => (s[k] ? [{ day: s.day, value: s[k]! }] : []))}
        />
      ))}
      <Trend
        title={t('Carico percepito · minuti × sforzo', 'Session load · minutes × effort')}
        unit=""
        data={sessions.flatMap((s) =>
          s.effort && s.seconds ? [{ day: s.day, value: (s.effort * s.seconds) / 60 }] : [],
        )}
      />
    </section>
  )
}
