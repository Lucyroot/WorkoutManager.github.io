import { useState } from 'react'
import { CalendarPlus } from 'lucide-react'
import { id, week, type DB, type T } from './model'
import {
  choices,
  nextDate,
  override,
  single,
  weekday,
  type Occurrence,
  type Rule,
  type Target,
} from './planning'
import { Field, fmt, Form, Modal, NumberBox, n, useApp, val } from './ui'

function labels(t: T) {
  return {
    workout: t('Allenamento specifico', 'Specific workout'),
    category: t('Categoria', 'Category'),
    program: t('Programma', 'Program'),
    mix: t('Scelta personalizzata', 'Custom selection'),
    activity: t('Attività libera', 'Free activity'),
    rest: t('Riposo', 'Rest'),
  }
}
export function title(db: DB, x: Target, t: T) {
  if ('name' in x) return x.name
  if (x.kind === 'rest') return labels(t).rest
  const rows = x.kind === 'category' ? db.categories : x.kind === 'program' ? db.programs : db.workouts
  return rows.find((y) => y.id === x.ref)?.name ?? '—'
}
export function frequency(r: Rule, lang: string, t: T) {
  if (r.repeat === 'once') return t('Una volta', 'Once')
  const unit =
    r.repeat === 'daily'
      ? t('giorni', 'days')
      : r.repeat === 'weekly'
        ? t('settimane', 'weeks')
        : t('mesi', 'months')
  const base =
    r.every === 1
      ? {
          daily: t('Ogni giorno', 'Daily'),
          weekly: t('Ogni settimana', 'Weekly'),
          monthly: t('Ogni mese', 'Monthly'),
        }[r.repeat]
      : t('Ogni ', 'Every ') + r.every + ' ' + unit
  return (
    base +
    (r.repeat === 'weekly'
      ? ' · ' +
        week(r.day)
          .filter((_, i) => r.weekdays.includes(i))
          .map((d) => fmt(d, lang, { weekday: 'short' }))
          .join(', ')
      : '')
  )
}
export function PlanEditor({
  close,
  workout,
  weekly,
  series,
  one,
}: {
  close: () => void
  workout?: string
  weekly?: boolean
  series?: Rule
  one?: Occurrence
}) {
  const { db, t, day, today, update, setDay, notify } = useApp()
  const original = one?.target ?? series?.target
  const [kind, pick] = useState<Target['kind']>(
    original?.kind ?? (workout || db.workouts.some((w) => w.exercises.length) ? 'workout' : 'activity'),
  )
  const [start, date] = useState(one?.date ?? series?.day ?? (day < today ? today : day))
  const [period, repeat] = useState<string>(
    weekly
      ? 'weekly'
      : !series || series.repeat === 'once'
        ? 'once'
        : series.every === 1
          ? series.repeat
          : series.every === 2 && series.repeat === 'weekly'
            ? 'biweekly'
            : 'custom',
  )
  const [custom, unit] = useState<'daily' | 'monthly' | 'weekly'>(
    series?.repeat === 'monthly' || series?.repeat === 'daily' ? series.repeat : 'weekly',
  )
  const [selected, select] = useState<number[] | undefined>(
    series?.repeat === 'weekly' ? series.weekdays : undefined,
  )
  const weekdays = selected ?? [weekday(start || today)]
  const freq: Rule['repeat'] =
    period === 'custom' ? custom : period === 'biweekly' ? 'weekly' : (period as Rule['repeat'])
  const options = labels(t)
  const list =
    kind === 'category'
      ? db.categories
      : kind === 'program'
        ? db.programs
        : db.workouts.filter((w) => w.exercises.length)
  const error = (message: string) => notify(message)
  function save(d: FormData) {
    const name = val(d, 'name'),
      ref = val(d, 'ref'),
      method = val(d, 'method') as 'manual' | 'rotation' | 'random'
    let target: Target
    switch (kind) {
      case 'activity':
        target = { kind, name }
        break
      case 'rest':
        target = { kind }
        break
      case 'workout':
        target = { kind, ref }
        break
      case 'category':
      case 'program':
        target = { kind, ref, method }
        break
      case 'mix': {
        const activities = [
          ...new Set(
            val(d, 'activities')
              .split(/[,\n]/)
              .map((s) => s.trim())
              .filter(Boolean),
          ),
        ]
        const workouts = d.getAll('workouts').map(String)
        if (activities.some((a) => a.length > 120))
          return error(
            t('Usa al massimo 120 caratteri per attività.', 'Use up to 120 characters per activity.'),
          )
        if (workouts.length + activities.length < 2)
          return error(t('Scegli almeno due alternative.', 'Choose at least two alternatives.'))
        target = { kind, name, workouts, activities, method }
        break
      }
    }
    if (kind !== 'rest' && !choices(db, target).length)
      return error(
        t(
          'Aggiungi prima una scheda con esercizi al gruppo.',
          'Add a workout with exercises to this group first.',
        ),
      )
    let rule: Rule
    if (one) rule = override(one, target, start)
    else {
      if (freq === 'weekly' && !weekdays.length)
        return error(t('Scegli almeno un giorno.', 'Select at least one day.'))
      rule = {
        ...single(series?.id ?? id(), start, target),
        repeat: freq,
        every: period === 'custom' ? n(d, 'every') : period === 'biweekly' ? 2 : 1,
        weekdays: freq === 'weekly' ? weekdays : [],
        until: val(d, 'until') || undefined,
        exceptions: series?.exceptions ?? [],
        picks:
          series?.picks.filter(
            (p) =>
              series.exceptions.some((e) => e.on === p.on) ||
              JSON.stringify(series.target) === JSON.stringify(target),
          ) ?? [],
      }
    }
    const first = one ? start : nextDate(db, rule, today)
    if (!first)
      return error(
        t(
          'Nessuna data disponibile. Verifica giorni e scadenza.',
          'No matching date. Check weekdays and end date.',
        ),
      )
    update({
      schedule:
        one || series ? db.schedule.map((r) => (r.id === rule.id ? rule : r)) : [...db.schedule, rule],
    })
    close()
    setDay(first)
    window.scrollTo(0, 0)
    notify(t('Pianificazione salvata', 'Schedule saved'))
  }
  const needsList = ['category', 'program', 'workout'].includes(kind)
  return (
    <Modal
      title={
        one
          ? t('Solo questa data', 'This date only')
          : series
            ? t('Modifica pianificazione', 'Edit schedule')
            : t('Nuova pianificazione', 'New schedule')
      }
      close={close}
    >
      <Form
        onSave={save}
        label={one || series ? t('Salva', 'Save') : t('Pianifica', 'Schedule')}
        disabled={needsList && !list.length}
      >
        <label>
          {t('Cosa vuoi fare?', 'What will you do?')}
          <select value={kind} onChange={(e) => pick(e.target.value as Target['kind'])}>
            {Object.entries(options).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {needsList &&
          (list.length ? (
            <label>
              {options[kind]}
              <select
                key={kind}
                name="ref"
                required
                defaultValue={
                  original && 'ref' in original && original.kind === kind ? original.ref : workout
                }
              >
                {list.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <small>
              {t(
                'Crea prima una scheda con esercizi o un gruppo in Sport.',
                'First create a workout with exercises or a group in Sport.',
              )}
            </small>
          ))}
        {(kind === 'mix' || kind === 'activity') && (
          <Field
            name="name"
            label={t('Nome', 'Name')}
            defaultValue={original && 'name' in original ? original.name : ''}
            placeholder={
              kind === 'mix' ? t('Cardio a scelta', 'Cardio options') : t('Nuoto', 'Swimming')
            }
          />
        )}
        {kind === 'mix' && (
          <>
            {db.workouts.some((w) => w.exercises.length) && (
              <fieldset className="choiceBox">
                <legend>{t('Allenamenti', 'Workouts')}</legend>
                {db.workouts
                  .filter((w) => w.exercises.length)
                  .map((w) => (
                    <label key={w.id} className="check">
                      <input
                        type="checkbox"
                        name="workouts"
                        value={w.id}
                        defaultChecked={original?.kind === 'mix' && original.workouts.includes(w.id)}
                      />
                      {w.name}
                    </label>
                  ))}
              </fieldset>
            )}
            <label>
              {t('Attività libere, separate da virgole', 'Free activities, comma separated')}
              <textarea
                name="activities"
                placeholder={t('Corsa, Bici', 'Running, Cycling')}
                defaultValue={original?.kind === 'mix' ? original.activities.join(', ') : ''}
              />
            </label>
          </>
        )}
        {['mix', 'category', 'program'].includes(kind) && (
          <label>
            {t('Come scegliere', 'How to choose')}
            <select
              name="method"
              defaultValue={original && 'method' in original ? original.method : 'manual'}
            >
              <option value="manual">{t('Decido io', 'Manual')}</option>
              <option value="random">{t('Casuale', 'Random')}</option>
              <option value="rotation">
                {t('Rotazione · meno recente', 'Rotation · least recent')}
              </option>
            </select>
          </label>
        )}
        <Field
          label={freq === 'once' ? t('Giorno', 'Day') : t('A partire dal', 'Start date')}
          type="date"
          min={series && series.day < today ? series.day : today}
          max="2200-12-31"
          value={start}
          onChange={(e) => date(e.target.value)}
        />
        {!one && (
          <>
            <label>
              {t('Ripeti', 'Repeat')}
              <select value={period} onChange={(e) => repeat(e.target.value)}>
                <option value="once">{t('Una sola volta', 'Once')}</option>
                <option value="daily">{t('Ogni giorno', 'Daily')}</option>
                <option value="weekly">{t('Ogni settimana', 'Weekly')}</option>
                <option value="biweekly">{t('Ogni due settimane', 'Every two weeks')}</option>
                <option value="monthly">{t('Ogni mese', 'Monthly')}</option>
                <option value="custom">{t('Personalizzata', 'Custom')}</option>
              </select>
            </label>
            {period === 'custom' && (
              <div className="two">
                <NumberBox
                  name="every"
                  label={t('Ogni', 'Every')}
                  min={1}
                  max={52}
                  defaultValue={series?.every ?? 1}
                />
                <label>
                  {t('Unità', 'Unit')}
                  <select value={custom} onChange={(e) => unit(e.target.value as typeof custom)}>
                    <option value="daily">{t('Giorni', 'Days')}</option>
                    <option value="weekly">{t('Settimane', 'Weeks')}</option>
                    <option value="monthly">{t('Mesi', 'Months')}</option>
                  </select>
                </label>
              </div>
            )}
            {freq === 'weekly' && (
              <>
                <small>
                  {t(
                    'Giorni della settimana · scegli uno o più giorni',
                    'Weekdays · select one or more',
                  )}
                </small>
                <div className="weekdayPicker">
                  {week(today).map((d, i) => (
                    <button
                      type="button"
                      aria-pressed={weekdays.includes(i)}
                      aria-label={fmt(d, db.profile.lang, { weekday: 'long' })}
                      key={i}
                      onClick={() =>
                        select(weekdays.includes(i) ? weekdays.filter((k) => k !== i) : [...weekdays, i])
                      }
                    >
                      {fmt(d, db.profile.lang, { weekday: 'short' })}
                    </button>
                  ))}
                </div>
              </>
            )}
            {freq === 'monthly' && (
              <small>
                {t(
                  'Se il giorno non esiste si usa l’ultimo del mese.',
                  'Shorter months use their last day.',
                )}
              </small>
            )}
            {freq !== 'once' && (
              <Field
                type="date"
                name="until"
                required={false}
                min={start}
                max="2200-12-31"
                defaultValue={series?.until}
                label={t('Fine inclusa, facoltativa', 'End date, inclusive and optional')}
              />
            )}
            {series && series.repeat !== 'once' && (
              <small>
                {t(
                  'Le sessioni completate e le eccezioni restano invariate.',
                  'Completed sessions and overrides are kept.',
                )}
              </small>
            )}
          </>
        )}
      </Form>
    </Modal>
  )
}
export function PlanButton({ add }: { add: () => void }) {
  const { t } = useApp()
  return (
    <button className="primary" onClick={add}>
      <CalendarPlus />
      {t('Nuovo piano', 'New plan')}
    </button>
  )
}
