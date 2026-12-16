import { estimates } from './habits'
import { occurrences } from './planning'
import { useState, type CSSProperties } from 'react'
import { Flame, Droplet, Plus, Undo2, Activity, ChevronRight, Check, ListPlus } from 'lucide-react'
import { sum, id, week } from './model'
import { fmt, Form, Modal, n, NumberBox, num, useApp, useLabels } from './ui'
const pct = (v: number, goal: number) => Math.min(100, goal ? (100 * v) / goal : 0)
export function Energy({ add, open }: { add: () => void; open?: () => void }) {
  const { t, db, day } = useApp()
  const pending = estimates(db, day)
  const labels = useLabels(),
    goals = db.profile.goals,
    total = sum(db.logs.filter((x) => x.day === day))
  return (
    <section className={'card stack energy' + (open ? ' energyLink' : '')} onClick={open}>
      <div className="row">
        <h2>
          <Flame />
          {open ? (
            <button
              className="plain energyOpen"
              aria-label={t('Apri diario alimentare', 'Open food diary')}
            >
              {t('Alimentazione', 'Nutrition')}
              <ChevronRight />
            </button>
          ) : (
            t('Alimentazione', 'Nutrition')
          )}
        </h2>
        <button
          className="link addMeal"
          onClick={(ev) => {
            ev.stopPropagation()
            add()
          }}
        >
          <Plus />
          {t('Aggiungi pasto', 'Add meal')}
        </button>
      </div>
      <div className="calories">
        <div
          className="ring"
          style={{ '--progress': pct(total.kcal, goals.kcal) + '%' } as CSSProperties}
        >
          <div>
            <strong>{Math.round(total.kcal)}</strong>
            <small>/ {goals.kcal} kcal</small>
          </div>
        </div>
        <div className="macros">
          {(['p', 'c', 'f'] as const).map((k) => (
            <div key={k} className={'macro ' + k}>
              <div className="row">
                <span>{labels[k]}</span>
                <span>
                  {num(total[k])} <small>/ {goals[k]} g</small>
                </span>
              </div>
              <div className="track">
                <div style={{ width: pct(total[k], goals[k]) + '%' }} />
              </div>
            </div>
          ))}
        </div>
      </div>
      {pending.length > 0 && (
        <small className="estimate">
          {t('Confermati', 'Confirmed')} {Math.round(total.kcal)} kcal ·{' '}
          {t('Stima extra', 'Additional estimate')} +
          {Math.round(sum(pending.flatMap((m) => m.items)).kcal)} kcal
        </small>
      )}
    </section>
  )
}
export function Water({ compact = false }: { compact?: boolean }) {
  const { t, db, day, update } = useApp()
  const [custom, show] = useState(false)
  const drinks = db.drinks.filter((x) => x.day === day)
  const amount = drinks.reduce((s, x) => s + x.ml, 0),
    goal = db.profile.water
  const add = (ml: number) => update({ drinks: [...db.drinks, { id: id(), day, ml }] })
  return (
    <section className={compact ? 'compactWater water' : 'card stack water'}>
      <div className="row">
        <h2>
          <Droplet />
          {!compact && t('Idratazione', 'Hydration')}
        </h2>
        <button
          className="link"
          disabled={!drinks.length}
          aria-label={t('Annulla ultimo bicchiere', 'Undo last drink')}
          onClick={() => update({ drinks: db.drinks.filter((d) => d.id !== drinks.at(-1)?.id) })}
        >
          <Undo2 />
        </button>
      </div>
      <div className="waterLevel">
        <strong>{amount}</strong> <span>/ {goal} ml</span>
      </div>
      {!compact && (
        <div className="track">
          <div style={{ width: pct(amount, goal) + '%' }} />
        </div>
      )}
      <div className="actions">
        <button onClick={() => add(250)}>+ 250 ml</button>
        <button onClick={() => add(500)}>+ 500 ml</button>
        <button
          className="icon"
          aria-label={t('Altra quantità', 'Custom amount')}
          onClick={() => show(true)}
        >
          <Plus />
        </button>
      </div>
      {custom && (
        <Modal title={t('Aggiungi acqua', 'Add water')} close={() => show(false)}>
          <Form
            onSave={(d) => {
              add(n(d, 'ml'))
              show(false)
            }}
          >
            <NumberBox name="ml" label="ml" defaultValue={200} min={1} max={10000} />
          </Form>
        </Modal>
      )}
    </section>
  )
}
export function Week({ home = false }: { home?: boolean }) {
  const { db, day, t, go } = useApp()
  const days = week(day)
  const sessions = db.sessions.filter((s) => days.includes(s.day))
  return (
    <section className="card stack">
      <div className="row wrap">
        <h2>
          <Activity />
          {t('Attività settimanale', 'Weekly activity')}
        </h2>
        {home ? (
          <button className="link" onClick={() => go('progress')}>
            {t('Progressi', 'Progress')}
            <ChevronRight />
          </button>
        ) : (
          <button className="link" onClick={() => go('sport', 'activity')}>
            <ListPlus />
            {t('Registra attività', 'Log activity')}
          </button>
        )}
      </div>
      <div className="weekSummary">
        <strong>{sessions.length}</strong> / {db.profile.weekly} {t('sessioni', 'sessions')}{' '}
        {(!sessions.length || sessions.some((s) => s.seconds)) && (
          <>
            <span>·</span> {Math.round(sessions.reduce((a, s) => a + s.seconds, 0) / 60)} min
          </>
        )}
      </div>
      <WeekStrip />
    </section>
  )
}
export function WeekStrip() {
  const { db, day, today, setDay, t } = useApp()
  const days = week(day)
  const sessions = db.sessions
  return (
    <div className="week">
      {days.map((d) => {
        const done = d <= today && sessions.some((s) => s.day === d)
        const planned = occurrences(db, d, today).length > 0
        return (
          <button
            key={d}
            aria-label={[
              fmt(d, db.profile.lang, { dateStyle: 'full' }),
              done && t('Completato', 'Completed'),
              planned && t('Pianificato', 'Planned'),
            ]
              .filter(Boolean)
              .join(', ')}
            aria-current={day === d ? 'date' : undefined}
            className={[
              d >= today && db.pausedDays.includes(d) ? 'suspended' : '',
              done ? 'done' : '',
              planned ? 'planned' : '',
            ].join(' ')}
            onClick={() => setDay(d)}
          >
            {fmt(d, db.profile.lang, { weekday: 'short' })}
            <b>{done ? <Check /> : Number(d.slice(-2))}</b>
            {d === today && <i />}
          </button>
        )
      })}
    </div>
  )
}
