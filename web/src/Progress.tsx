import { Expenditure } from './Expenditure'
import { useState } from 'react'
import { History, Download, Printer, TrendingUp } from 'lucide-react'
import { Week } from './Summary'
import { Title, Remove, fmt, num, useApp } from './ui'
import { available, dimensions, shift, week, type Session } from './model'
import { performances, stats, results } from './analytics'
import { Body } from './Body'
import { dailyFood, FoodInsights } from './FoodInsights'
import { Performance, Recovery, SportMetrics, Projection } from './Performance'
import { SessionDetails, labels } from './SessionDetails'
import { targets } from './Personal'
import { download } from './storage'

function WeeklyCalories() {
  const { db, t, day, today } = useApp()
  const dates = week(day)
  const foods = dailyFood(db.logs.filter((l) => l.day <= today && dates.includes(l.day)))
  const values = dates.map((d) => foods.find((f) => f.day === d)?.kcal)
  const max = Math.max(1, ...foods.map((f) => f.kcal))
  return (
    <section className="card stack">
      <h2>{t('Calorie della settimana', 'Weekly calories')}</h2>
      <div className="chart">
        {dates.map((d, i) => (
          <div key={d}>
            <small>{values[i] === undefined ? '—' : Math.round(values[i])}</small>
            <div
              style={{ height: values[i] === undefined ? 0 : Math.max(2, (104 * values[i]) / max) }}
            />
            <small>{fmt(d, db.profile.lang, { weekday: 'short' })}</small>
          </div>
        ))}
      </div>
      <small>
        {t('Totale della settimana', 'Weekly total')} · {num(foods.reduce((a, f) => a + f.kcal, 0))} kcal
      </small>
    </section>
  )
}

function Journal({ sessions }: { sessions: Session[] }) {
  const { db, t, update } = useApp()
  return (
    <section className="card stack">
      <h2>
        <History />
        {t('Diario sportivo', 'Training log')}
      </h2>
      {!sessions.length && <p>{t('Nessuna attività registrata.', 'No activities logged.')}</p>}
      {sessions
        .slice()
        .reverse()
        .map((s) => (
          <div key={s.id} className="row line">
            <div className="grow">
              <strong>{s.name}</strong>
              <small>
                {fmt(s.day, db.profile.lang, { dateStyle: 'medium' })} ·{' '}
                {!s.seconds
                  ? t('Durata non indicata', 'Duration unknown')
                  : s.seconds < 60
                    ? s.seconds + ' s'
                    : num(s.seconds / 60) + ' min'}
                {s.km > 0 && ' · ' + s.km + ' km'}
              </small>
              {s.notes && <p>{s.notes}</p>}
              {s.exercises.length > 0 && (
                <details>
                  <summary>
                    {s.exercises.length} {t('esercizi', 'exercises')}
                  </summary>
                  {s.exercises.map((e, i) => (
                    <div key={i} className="line">
                      <strong>{e.name}</strong>
                      {results(e).map((r, j) => (
                        <small key={j}>
                          {[
                            t('Serie ', 'Set ') + (j + 1),
                            r.reps && r.reps + t(' rip.', ' reps'),
                            r.kg && r.kg + ' kg',
                            r.seconds && r.seconds + ' s',
                            r.effort && t('Sforzo ', 'Effort ') + r.effort + '/10',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </small>
                      ))}
                      <small>{e.notes}</small>
                    </div>
                  ))}
                </details>
              )}
              <Expenditure items={s.exercises} day={s.day} elapsed={s.seconds} breakdown />
              <SessionDetails session={s} />
            </div>
            <Remove
              name={s.name}
              action={() => update({ sessions: db.sessions.filter((x) => x.id !== s.id) })}
            />
          </div>
        ))}
    </section>
  )
}

function Highlights({ sessions }: { sessions: Session[] }) {
  const { t, db } = useApp()
  const groups = performances(sessions)
  const goals = targets(t)
  const changes = [...groups].flatMap(([key, { name, rows }]) => {
    if (rows.length < 2) return []
    const first = stats(rows[0].sets),
      last = stats(rows.at(-1)!.sets)
    const diffs = [
      ['kg', last.load - first.load],
      [t('serie', 'sets'), last.count - first.count],
      [t('rip. per serie (max)', 'reps per set (max)'), last.reps - first.reps],
      ['s', last.seconds - first.seconds],
    ] as const
    const positive = diffs.filter(([, v]) => v > 0)
    return positive.length
      ? [
          <div key={key} className="row line wrap">
            <strong>{name}</strong>
            <span className="accent">
              {positive.map(([k, v]) => '+' + num(v) + ' ' + k).join(' · ')}
            </span>
          </div>,
        ]
      : []
  })
  const minutes = sessions.reduce((a, b) => a + b.seconds, 0) / 60
  return (
    <section className="card stack">
      <h2>
        <TrendingUp />
        {t('Nel periodo', 'In this period')}
      </h2>
      <div className="insightGrid">
        {[
          [sessions.length, t('Sessioni', 'Sessions')],
          [new Set(sessions.map((s) => s.day)).size, t('Giorni attivi', 'Active days')],
          [minutes ? num(minutes) : '—', t('Minuti registrati', 'Logged minutes')],
          [groups.size, t('Esercizi distinti', 'Distinct exercises')],
        ].map(([v, label]) => (
          <div key={label}>
            <b>{v}</b>
            <small>{label}</small>
          </div>
        ))}
      </div>
      {!!db.profile.personal?.targets.length && (
        <small>
          {db.profile.personal.targets.map((k) => goals[k as keyof typeof goals]).join(' · ')}
        </small>
      )}
      {available('performance') && changes.length > 0 && (
        <>
          <h3>{t('Aumenti dalla prima all’ultima sessione', 'Increases from first to last session')}</h3>
          {changes}
        </>
      )}
    </section>
  )
}
export function Progress() {
  const { t, db, day, today, notify } = useApp()
  const tabs = {
    progress: t('Panoramica', 'Overview'),
    body: t('Corpo', 'Body'),
    performance: t('Prestazioni', 'Performance'),
    foodInsights: t('Alimentazione', 'Nutrition'),
    forecasts: t('Previsioni', 'Forecasts'),
  }
  const [tab, select] = useState<keyof typeof tabs>('progress')
  const [period, range] = useState(30)
  const end = day > today ? today : day
  const start = period ? shift(end, 1 - period) : ''
  function within<X extends { day: string }>(records: X[]) {
    return records
      .filter((x) => x.day >= start && x.day <= end)
      .sort((a, b) => a.day.localeCompare(b.day))
  }
  const sessions = within(db.sessions),
    measures = within(db.measurements)
  const food = dailyFood(within(db.logs))
  const drinks = new Map<string, number>()
  for (const d of within(db.drinks)) drinks.set(d.day, (drinks.get(d.day) ?? 0) + d.ml)
  const water = [...drinks].map(([day, value]) => ({ day, value }))
  const dates = (d: string) => fmt(d, db.profile.lang, { dateStyle: 'medium' })
  const fields = labels(t)
  async function report(excel: boolean) {
    if (!available('reports')) return
    const rows: (string | number | undefined)[][] = [
      ['date', 'type', 'name', 'value', 'unit', 'set', 'reps', 'kg', 'seconds', 'effort'],
    ]
    for (const s of sessions) {
      rows.push([
        s.day,
        'session',
        s.name,
        s.km || undefined,
        'km',
        undefined,
        undefined,
        undefined,
        s.seconds || undefined,
        s.effort,
      ])
      for (const e of s.exercises)
        results(e).forEach((r, i) =>
          rows.push([
            s.day,
            'exercise',
            e.name,
            undefined,
            undefined,
            i + 1,
            r.reps,
            r.kg,
            r.seconds,
            r.effort,
          ]),
        )
      for (const m of s.metrics ?? [])
        rows.push([
          s.day,
          'metric',
          Object.hasOwn(fields, m.name) ? fields[m.name] : m.name,
          m.value,
          m.unit,
        ])
      for (const k of ['energy', 'fatigue', 'grade', 'muscles', 'sport'] as const)
        if (s[k]) rows.push([s.day, 'session', k, s[k]])
    }
    for (const m of measures)
      for (const k of ['kg', ...dimensions] as const)
        if (m[k]) rows.push([m.day, 'body', k, m[k], k === 'kg' ? 'kg' : k === 'fat' ? '%' : 'cm'])
    for (const f of food)
      for (const k of ['kcal', 'p', 'c', 'f'] as const)
        rows.push([f.day, 'food', k, f[k], k === 'kcal' ? 'kcal' : 'g'])
    for (const d of water) rows.push([d.day, 'water', 'ml', d.value, 'ml'])
    if (excel) {
      try {
        const { default: write } = await import('write-excel-file/browser')
        const data = rows.map((row, i) =>
          i
            ? row
            : row.map((value) => ({
                value: String(value),
                fontWeight: 'bold' as const,
                backgroundColor: '#C0FA57',
              })),
        )
        const file = await write(data, {
          sheet: t('Progressi', 'Progress'),
          columns: [16, 16, 36, 16, 12, 10, 10, 10, 12, 12].map((width) => ({ width })),
        }).toBlob()
        download(file, 'progress-' + end + '.xlsx')
      } catch {
        notify(t('Esportazione Excel non riuscita. Prova il CSV.', 'Excel export failed. Try CSV.'))
      }
      return
    }
    const csv = rows
      .map((row) =>
        row
          .map((v) => {
            const text = String(v ?? '')
            return '"' + (/^\s*[=+@-]/.test(text) ? "'" : '') + text.replaceAll('"', '""') + '"'
          })
          .join(';'),
      )
      .join('\r\n')
    download(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }), 'progress-' + end + '.csv')
  }
  return (
    <>
      <Title>{t('Progressi', 'Progress')}</Title>
      <div className="progressTabs">
        {(Object.keys(tabs) as (keyof typeof tabs)[]).map((k) => (
          <button key={k} aria-pressed={tab === k} onClick={() => select(k)}>
            {tabs[k]}
          </button>
        ))}
      </div>
      <div className="row wrap period">
        <strong>
          {start ? dates(start) : t('Dall’inizio', 'From start')} – {dates(end)}
        </strong>
        <select
          aria-label={t('Periodo', 'Period')}
          value={period}
          onChange={(ev) => range(+ev.target.value)}
        >
          {[7, 30, 90, 180, 365, 0].map((v, i) => (
            <option key={v} value={v}>
              {
                [
                  t('7 giorni', '7 days'),
                  t('30 giorni', '30 days'),
                  t('90 giorni', '90 days'),
                  t('180 giorni', '180 days'),
                  t('365 giorni', '365 days'),
                  t('Tutto lo storico', 'All history'),
                ][i]
              }
            </option>
          ))}
        </select>
      </div>
      {!available('progress') || !available(tab) ? (
        <section className="card">
          {t('Funzione non inclusa nel piano attivo.', 'Feature not included in the active plan.')}
        </section>
      ) : (
        <div className="stack" key={tab + period + end}>
          {tab === 'progress' && (
            <>
              <Highlights sessions={sessions} />
              <div className="meals insightCards">
                {available('body') && <Body measures={measures} compact />}
                {available('foodInsights') && (
                  <FoodInsights food={food} water={water} sessions={sessions} compact />
                )}
              </div>
              <Week />
              {available('foodInsights') && <WeeklyCalories />}
              <Journal sessions={sessions} />
            </>
          )}
          {tab === 'body' && <Body measures={measures} />}
          {tab === 'performance' && (
            <>
              <div className="meals insightCards">
                <Performance sessions={sessions} end={end} />
                <div className="stack">
                  <SportMetrics sessions={sessions} />
                  {available('recovery') && <Recovery sessions={sessions} />}
                </div>
              </div>
              <Journal sessions={sessions} />
            </>
          )}
          {tab === 'foodInsights' && (
            <>
              <FoodInsights food={food} water={water} sessions={sessions} />
              <section className="card stack">
                <h2>{t('Calorie registrate', 'Logged calories')}</h2>
                <strong>
                  {t('Totale nel periodo', 'Period total')} · {num(food.reduce((a, b) => a + b.kcal, 0))}{' '}
                  kcal
                </strong>
              </section>
            </>
          )}
          {tab === 'forecasts' && (
            <>
              <section className="card stack">
                <h2>{t('Peso corporeo', 'Body weight')}</h2>
                <Projection
                  kind="body"
                  end={end}
                  data={measures.map((m) => ({ day: m.day, value: m.kg }))}
                />
              </section>
              <Performance sessions={sessions} end={end} project />
              <small>
                {t(
                  'Scenari indicativi dalla data selezionata. La retta usa al massimo gli ultimi 90 giorni del periodo. Le fasce riflettono variabilità e margini prudenziali, senza probabilità garantita. Il progresso può rallentare. Non sono obiettivi di peso o prescrizioni di carico.',
                  'Illustrative scenarios from the selected date. Linear fits use at most the last 90 days of the period. Ranges reflect variability and margins, without guaranteed probability. Progress can slow. These are not weight targets or training prescriptions.',
                )}
              </small>
            </>
          )}
        </div>
      )}
      {available('reports') && (
        <div className="actions reportActions">
          <button onClick={() => report(true)}>
            <Download /> {t('Esporta periodo · Excel', 'Export period · Excel')}
          </button>
          <button onClick={() => report(false)}>
            <Download /> {t('Esporta periodo · CSV', 'Export period · CSV')}
          </button>
          <button onClick={() => window.print()}>
            <Printer /> {t('Stampa vista / PDF', 'Print view / PDF')}
          </button>
        </div>
      )}
    </>
  )
}
