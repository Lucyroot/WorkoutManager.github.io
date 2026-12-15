import { useState } from 'react'
import { Plus, Scale, ChartNoAxesColumn, History } from 'lucide-react'
import { exerciseInfo } from './Sport'
import { Week } from './Summary'
import { id, week, sum } from './model'
import { Title, Form, Modal, fmt, Field, NumberBox, n, num, Remove, useApp, val } from './ui'
export function Progress() {
  const { t, db, update, day, today } = useApp()
  const lang = db.profile.lang
  const [adding, show] = useState(false)
  const [all, toggle] = useState(false)
  const days = week(day)
  const sessions = db.sessions
    .filter((s) => all || days.includes(s.day))
    .reverse()
    .sort((a, b) => b.day.localeCompare(a.day))
  const measures = [...db.measurements].sort((a, b) => a.day.localeCompare(b.day))
  const last = measures.at(-1),
    delta = last ? num(last.kg - measures[0].kg) : 0
  const values = measures.map((x) => x.kg)
  const low = Math.min(...values),
    range = Math.max(...values) - low || 1
  const daily = days.map((d) => sum(db.logs.filter((l) => l.day === d)).kcal)
  const max = Math.max(...daily, db.profile.goals.kcal, 1)
  return (
    <>
      <Title>{t('Progressi', 'Progress')}</Title>
      <Week />
      <div className="meals">
        <section className="card stack">
          <h2>
            <ChartNoAxesColumn />
            {t('Calorie registrate', 'Logged calories')}
          </h2>
          <div className="chart">
            {days.map((d, i) => (
              <div key={d}>
                <small>{Math.round(daily[i])}</small>
                <div style={{ height: Math.max(2, (104 * daily[i]) / max) }} />
                <small>{fmt(d, lang, { weekday: 'short' })}</small>
              </div>
            ))}
          </div>
          <small>
            {t('Totale della settimana', 'Weekly total')} ·{' '}
            {Math.round(daily.reduce((a, b) => a + b, 0))} kcal
          </small>
        </section>
        <section className="card stack">
          <div className="row">
            <h2>
              <Scale />
              {t('Misure', 'Measurements')}
            </h2>
            <button
              className="icon"
              aria-label={t('Aggiungi misura', 'Add measurement')}
              onClick={() => show(true)}
            >
              <Plus />
            </button>
          </div>
          {last ? (
            <>
              <div className="row">
                <h3>{last.kg} kg</h3>
                <span>
                  {delta > 0 ? '+' : ''}
                  {delta} kg {t('dall’inizio', 'since start')}
                </span>
              </div>
              {values.length > 1 && (
                <svg className="trend" viewBox="0 0 310 78" preserveAspectRatio="none" aria-hidden>
                  <polyline
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    points={values
                      .map((k, i) =>
                        [(i * 310) / (values.length - 1), 72 - ((k - low) * 65) / range].join(','),
                      )
                      .join(' ')}
                  />
                </svg>
              )}
              <details>
                <summary>{t('Storico misure', 'Measurement history')}</summary>
                {measures.reverse().map((m) => (
                  <div key={m.id} className="line row">
                    {fmt(m.day, lang, { dateStyle: 'medium' })} · {m.kg} kg{' '}
                    {m.waist ? ' · ' + m.waist + ' cm' : ''}
                    <Remove
                      name={m.day}
                      action={() =>
                        update({ measurements: db.measurements.filter((x) => x.id !== m.id) })
                      }
                    />
                  </div>
                ))}
              </details>
            </>
          ) : (
            <p>
              {t(
                'Aggiungi peso e circonferenza vita per seguirne l’andamento.',
                'Track your weight and waist measurements here.',
              )}
            </p>
          )}
        </section>
      </div>
      <section className="card stack">
        <div className="row wrap">
          <h2>
            <History />
            {t('Diario sportivo', 'Training log')}
          </h2>
          <button className="link" onClick={() => toggle(!all)}>
            {all ? t('Solo settimana', 'This week only') : t('Tutto lo storico', 'All history')}
          </button>
        </div>
        {!sessions.length && <p>{t('Nessuna attività registrata.', 'No activities logged.')}</p>}
        {sessions.map((s) => (
          <div key={s.id} className="row line">
            <div className="grow">
              <strong>{s.name}</strong>
              <small>
                {fmt(s.day, lang, { dateStyle: 'medium' })} ·{' '}
                {!s.seconds
                  ? t('Durata non indicata', 'Duration unknown')
                  : s.seconds < 60
                    ? s.seconds + ' s'
                    : num(s.seconds / 60) + ' min'}{' '}
                {s.km > 0 && ' · ' + s.km + ' km'}
              </small>
              {s.notes && <p>{s.notes}</p>}
              {s.exercises.length > 0 && (
                <details>
                  <summary>
                    {s.exercises.length} {t('esercizi', 'exercises')}
                  </summary>
                  {s.exercises.map((e, i) => (
                    <div key={i}>
                      {e.name}
                      <small>
                        {exerciseInfo(e, t)} {e.notes}
                      </small>
                    </div>
                  ))}
                </details>
              )}
            </div>
            <Remove
              name={s.name}
              action={() => update({ sessions: db.sessions.filter((x) => x.id !== s.id) })}
            />
          </div>
        ))}
      </section>
      {adding && (
        <Modal close={() => show(false)} title={t('Nuova misura', 'New measurement')}>
          <Form
            onSave={(d) => {
              const date = val(d, 'day')
              if (
                db.measurements.some((m) => m.day === date) &&
                !confirm(
                  t('Sostituire la misura di questo giorno?', 'Replace measurement for this date?'),
                )
              )
                return
              update({
                measurements: [
                  ...db.measurements.filter((m) => m.day !== date),
                  { id: id(), day: date, kg: n(d, 'kg'), waist: n(d, 'waist') },
                ],
              })
              show(false)
            }}
          >
            <Field
              type="date"
              label={t('Data', 'Date')}
              name="day"
              max={today}
              defaultValue={day > today ? today : day}
            />
            <NumberBox label={t('Peso (kg)', 'Weight (kg)')} name="kg" min={1} max={700} step="any" />
            <NumberBox
              label={t('Vita (cm), facoltativo', 'Waist (cm), optional')}
              name="waist"
              required={false}
              min={1}
              max={500}
              step="any"
            />
          </Form>
        </Modal>
      )}
    </>
  )
}
