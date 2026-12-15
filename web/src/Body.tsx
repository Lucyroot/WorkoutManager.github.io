import { useState } from 'react'
import { Plus, Scale } from 'lucide-react'
import { dimensions, id, type DB, type T } from './model'
import { Field, NumberBox, Modal, Form, Remove, n, val, fmt, num, useApp } from './ui'
import { Trend } from './Trend'
import { rolling } from './analytics'
export type Measure = DB['measurements'][number]
const names = (t: T) => ({
  kg: t('Peso', 'Weight'),
  waist: t('Vita', 'Waist'),
  chest: t('Petto', 'Chest'),
  arms: t('Braccio', 'Arm'),
  thighs: t('Coscia', 'Thigh'),
  hips: t('Fianchi', 'Hips'),
  fat: t('Massa grassa', 'Body fat'),
})
const unit = (key: string) => (key === 'fat' ? '%' : key === 'kg' ? 'kg' : 'cm')
export function Body({ measures, compact = false }: { measures: Measure[]; compact?: boolean }) {
  const { t, db, update, today, day } = useApp()
  const [editing, edit] = useState('')
  const [metric, choose] = useState<'kg' | (typeof dimensions)[number]>('kg')
  const labels = names(t)
  const data = measures.filter((m) => m[metric]).map((m) => ({ day: m.day, value: m[metric]! }))
  const last = measures.at(-1)
  const existing = db.measurements.find((m) => m.day === editing)
  const target = db.profile.personal?.targetKg
  return (
    <section className="card stack">
      <div className="row">
        <h2>
          <Scale />
          {t('Misure', 'Measurements')}
        </h2>
        <button
          className="icon"
          aria-label={t('Aggiungi misura', 'Add measurement')}
          onClick={() => edit(day > today ? today : day)}
        >
          <Plus />
        </button>
      </div>
      {last ? (
        <>
          {compact ? (
            <div className="row wrap">
              <h3>{last.kg} kg</h3>
              <small>{fmt(last.day, db.profile.lang, { dateStyle: 'medium' })}</small>
            </div>
          ) : (
            <label>
              {t('Misura', 'Measurement')}
              <select value={metric} onChange={(ev) => choose(ev.target.value as typeof metric)}>
                {Object.entries(labels).map(([v, l]) => (
                  <option value={v} key={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
          )}
          {target && metric === 'kg' && (
            <small>
              {t('Obiettivo', 'Goal')} {target} kg · {t('Differenza', 'Difference')}{' '}
              {num(last.kg - target)} kg
            </small>
          )}
          {data.length > 1 && (
            <p>
              {fmt(data[0].day, db.profile.lang)} → {fmt(data.at(-1)!.day, db.profile.lang)} ·{' '}
              <strong>
                {data.at(-1)!.value > data[0].value ? '+' : ''}
                {num(data.at(-1)!.value - data[0].value)} {unit(metric)}
              </strong>
            </p>
          )}
          {!data.length && (
            <p>{t('Nessuna misura per questo parametro.', 'No values for this metric.')}</p>
          )}
          {!compact && <Trend key={metric} data={data} title={labels[metric]} unit={unit(metric)} />}
          {metric === 'kg' && data.length > 1 && (
            <Trend
              data={rolling(data)}
              title={t('Media mobile · 7 giorni', 'Rolling mean · 7 days')}
              unit="kg"
            />
          )}
          <details>
            <summary>{t('Storico misure', 'Measurement history')}</summary>
            {measures
              .slice()
              .reverse()
              .map((m) => (
                <div key={m.id} className="row line">
                  <button className="plain grow" onClick={() => edit(m.day)}>
                    <span>
                      {fmt(m.day, db.profile.lang, { dateStyle: 'medium' })} · {m.kg} kg
                      <small>
                        {dimensions
                          .filter((k) => m[k])
                          .map((k) => labels[k] + ' ' + m[k] + ' ' + unit(k))
                          .join(' · ')}
                      </small>
                    </span>
                  </button>
                  <Remove
                    name={m.day}
                    action={() => update({ measurements: db.measurements.filter((x) => x.id !== m.id) })}
                  />
                </div>
              ))}
          </details>
        </>
      ) : (
        <p>
          {t(
            'Aggiungi il peso e le misure che vuoi seguire.',
            'Add weight and the measurements you want to track.',
          )}
        </p>
      )}
      {editing && (
        <Modal
          title={
            existing ? t('Modifica misura', 'Edit measurement') : t('Nuova misura', 'New measurement')
          }
          close={() => edit('')}
        >
          <Form
            onSave={(d) => {
              const date = val(d, 'day')
              const m: Measure = {
                id: existing?.id ?? id(),
                day: date,
                kg: n(d, 'kg'),
                waist: n(d, 'waist'),
              }
              for (const k of dimensions) if (val(d, k)) m[k] = n(d, k)
              update({ measurements: [...db.measurements.filter((x) => x.day !== date), m] })
              edit('')
            }}
          >
            <Field
              type="date"
              name="day"
              label={t('Data', 'Date')}
              max={today}
              value={editing}
              onChange={(ev) => {
                if (ev.target.value) edit(ev.target.value)
              }}
            />
            <div className="stack" key={editing}>
              {existing && (
                <small>
                  {t('Stai aggiornando la misura di questo giorno.', 'Updating this day’s entry.')}
                </small>
              )}
              <NumberBox
                label={t('Peso (kg)', 'Weight (kg)')}
                name="kg"
                min={1}
                max={700}
                step="any"
                defaultValue={existing?.kg}
              />
              <small>{t('Altre misure facoltative', 'Other optional measurements')}</small>
              <div className="two">
                {dimensions.map((k) => (
                  <NumberBox
                    key={k}
                    label={labels[k] + ' (' + unit(k) + ')'}
                    name={k}
                    min={0.1}
                    step="any"
                    max={k === 'fat' ? 100 : 500}
                    required={false}
                    defaultValue={existing?.[k] || ''}
                  />
                ))}
              </div>
            </div>
          </Form>
        </Modal>
      )}
    </section>
  )
}
