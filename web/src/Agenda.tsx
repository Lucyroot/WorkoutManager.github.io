import { Expenditure } from './Expenditure'
import { Done } from './Done'
import { SessionDetails } from './SessionDetails'
import { Landscape } from './Landscape'
import { useMemo, useState } from 'react'
import {
  CalendarDays,
  Clock,
  Check,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Dumbbell,
  Ellipsis,
  Play,
  Shuffle,
  RefreshCw,
} from 'lucide-react'
import { shift, week } from './model'
import { fmt, Modal, useApp } from './ui'
import {
  choices,
  nextDate,
  occurrences,
  override,
  selected,
  type Occurrence,
  type Rule,
} from './planning'
import { frequency, PlanButton, PlanEditor, title } from './PlanEditor'
import { Activity } from './Activity'
import { WeekStrip } from './Summary'

function Entry({ item, manage }: { item: Occurrence; manage: () => void }) {
  const { db, t, day, today, update, run } = useApp()
  const [picking, pick] = useState(false)
  const [logging, log] = useState(false)
  const { rule, target, on, slot } = item
  const options = choices(db, target)
  const choice = selected(db, item, options)
  const name = title(db, target, t)
  const pool = 'method' in target
  const assigned = rule.picks.some((p) => p.on === on && p.code === choice?.code)
  const subtitle = pool
    ? assigned
      ? t('La tua scelta', 'Your choice')
      : target.method === 'random'
        ? t('Casuale', 'Random')
        : target.method === 'rotation'
          ? t('Rotazione', 'Rotation')
          : t('A scelta', 'Your choice')
    : ''
  function choose(code: string) {
    const picks = rule.picks.filter((p) => p.on !== on)
    if (code) picks.push({ on, code })
    update({ schedule: db.schedule.map((r) => (r.id === rule.id ? { ...rule, picks } : r)) })
    pick(false)
  }
  return (
    <div className="agendaItem line">
      <div className="row">
        <div className="grow">
          <strong>
            {target.kind === 'rest' ? <Coffee /> : <Dumbbell />} {name}
          </strong>
          <small>
            {frequency(rule, db.profile.lang, t)}
            {rule.exceptions.some((e) => e.on === on) && t(' · Modificato', ' · Edited')}
          </small>
        </div>
        <button className="icon" aria-label={t('Gestisci ', 'Manage ') + name} onClick={manage}>
          <Ellipsis />
        </button>
      </div>
      {pool && (
        <div className="row wrap">
          <div>
            {choice ? (
              <>
                <small>{subtitle}</small>
                <b>{choice.name}</b>
              </>
            ) : (
              <small>
                {options.length} {t('alternative disponibili', 'available options')}
              </small>
            )}
          </div>
          <button onClick={() => pick(true)} disabled={!options.length}>
            <Shuffle />
            {choice ? t('Cambia', 'Change') : t('Scegli', 'Choose')}
          </button>
        </div>
      )}
      {target.kind !== 'rest' && !options.length && (
        <small>
          {t(
            'Nessuna scheda con esercizi disponibile. Modifica il piano o il gruppo.',
            'No workouts with exercises available. Edit this plan or group.',
          )}
        </small>
      )}
      {day === today && choice && (
        <div className="two">
          <button
            className="primary full"
            aria-label={(choice.workout ? t('Avvia ', 'Start ') : t('Registra ', 'Log ')) + choice.name}
            onClick={() => (choice.workout ? run({ workout: choice.workout, slot }) : log(true))}
          >
            {choice.workout ? (
              <>
                <Play />
                {t('Avvia', 'Start')}
              </>
            ) : (
              <>
                <Clock />
                {t('Con durata', 'With time')}
              </>
            )}
          </button>
          <Done workout={choice.workout} activity={choice.name} slot={slot} />
        </div>
      )}
      {logging && choice && <Activity close={() => log(false)} planned={{ name: choice.name, slot }} />}
      {picking && (
        <Modal title={name} close={() => pick(false)}>
          <small>
            {t('Scelta valida solo per', 'Selection for')}{' '}
            {fmt(day, db.profile.lang, { dateStyle: 'long' })}
          </small>
          {options.map((c) => (
            <button key={c.code} className="row" onClick={() => choose(c.code)}>
              <div>
                {c.name}
                <small>
                  {c.workout
                    ? c.workout.exercises.length + ' ' + t('esercizi', 'exercises')
                    : t('Attività libera', 'Free activity')}
                </small>
              </div>
              {choice?.code === c.code && <Check className="accent" />}
            </button>
          ))}
          {assigned && (
            <button onClick={() => choose('')}>
              <RefreshCw />
              {t('Ripristina criterio', 'Reset selection')}
            </button>
          )}
        </Modal>
      )}
    </div>
  )
}

type Edit = { weekly?: boolean; series?: Rule; one?: Occurrence }
export function Agenda({ planner = false }: { planner?: boolean }) {
  const { db, t, day, today, setDay, update } = useApp()
  const [edit, form] = useState<Edit>()
  const [focus, manage] = useState<Occurrence>()
  const [removing, remove] = useState(false)
  const items = occurrences(db, day, today)
  const done = db.sessions.filter((s) => s.day === day && day <= today)
  const lang = db.profile.lang
  const days = week(day)
  const paused = db.pausedDays.includes(day)
  const remaining = days.filter((d) => d >= today)
  const allPaused = remaining.every((d) => db.pausedDays.includes(d))
  function toggle(dates: string[], resume: boolean) {
    const active = db.pausedDays.filter((d) => d >= today)
    update({
      pausedDays: resume
        ? active.filter((d) => !dates.includes(d))
        : [...new Set([...active, ...dates])],
    })
  }
  const recurring = focus && focus.rule.repeat !== 'once'
  const upcoming = useMemo(
    () =>
      planner
        ? db.schedule
            .map((r) => ({ r, date: nextDate(db, r, today) }))
            .filter((x) => x.date)
            .sort((a, b) => a.date.localeCompare(b.date))
        : [],
    [db, planner, today],
  )
  function apply(series: boolean) {
    if (!focus) return
    if (removing) {
      update({
        schedule: series
          ? db.schedule.filter((r) => r.id !== focus.rule.id)
          : db.schedule.map((r) => (r.id === focus.rule.id ? override(focus) : r)),
      })
    } else form(series ? { series: focus.rule } : { one: focus })
    manage(undefined)
  }
  return (
    <section className="card stack agenda">
      {planner && (
        <>
          <div className="row wrap">
            <h2>
              <CalendarDays />
              {t('Pianificazione', 'Planner')}
            </h2>
            <PlanButton add={() => form({})} />
          </div>
          <div className="row">
            <button
              className="icon"
              aria-label={t('Settimana precedente', 'Previous week')}
              onClick={() => setDay(shift(day, -7))}
            >
              <ChevronLeft />
            </button>
            <strong>
              {fmt(days[0], lang)} –{' '}
              {fmt(days[6], lang, { day: 'numeric', month: 'short', year: 'numeric' })}
            </strong>
            <button
              className="icon"
              aria-label={t('Settimana successiva', 'Next week')}
              onClick={() => setDay(shift(day, 7))}
            >
              <ChevronRight />
            </button>
          </div>
          <WeekStrip />
          <button onClick={() => form({ weekly: true })}>
            <RefreshCw />
            {t('Nuova routine settimanale', 'New weekly routine')}
          </button>
          {remaining.length > 0 &&
            (db.schedule.some((r) => r.repeat !== 'once') ||
              remaining.some((d) => db.pausedDays.includes(d))) && (
              <>
                <div className="two">
                  {day >= today && (
                    <button onClick={() => toggle([day], paused)}>
                      {paused ? t('Riattiva giorno', 'Resume day') : t('Sospendi giorno', 'Pause day')}
                    </button>
                  )}
                  <button onClick={() => toggle(remaining, allPaused)}>
                    {allPaused
                      ? t('Riattiva settimana', 'Resume week')
                      : t('Sospendi settimana', 'Pause week')}
                  </button>
                </div>
                <small>
                  {t(
                    'La pausa riguarda tutte le routine, esclusi i piani singoli.',
                    'Pauses apply to all routines except one-off plans.',
                  )}
                </small>
              </>
            )}
        </>
      )}
      <div className={planner ? 'row wrap' : 'agendaCover'}>
        {!planner && <Landscape />}
        {!planner && (
          <div className="kicker">
            {items.length ? <CalendarDays /> : done.length ? <Check /> : <Dumbbell />}
            {items.length
              ? t('In programma', 'On the schedule')
              : done.length
                ? t('Attività svolte', 'Completed activities')
                : t('Agenda', 'Agenda')}
          </div>
        )}
        <h3>{fmt(day, lang, { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
        {planner && items.length > 0 && (
          <small className="accent">{t('In programma', 'On the schedule')}</small>
        )}
      </div>
      {paused && day >= today && (
        <div className="row wrap">
          <strong>{t('Routine sospese', 'Routines paused')}</strong>
          {!planner && (
            <button onClick={() => toggle([day], true)}>{t('Riattiva giorno', 'Resume day')}</button>
          )}
        </div>
      )}
      {done.map((s) => (
        <div key={s.id} className="row line">
          <div className="grow">
            <strong>
              <Check className="accent" /> {s.name}
            </strong>
            <br />
            <SessionDetails session={s} />
            {s.markedDone && day === today && (
              <button
                className="link undoDone"
                onClick={() => update({ sessions: db.sessions.filter((x) => x.id !== s.id) })}
              >
                {t('Annulla fatto', 'Undo done')}
              </button>
            )}
            <Expenditure items={s.exercises} day={s.day} elapsed={s.seconds} breakdown />
          </div>
          {s.seconds > 0 && (
            <small>{s.seconds < 60 ? s.seconds + ' s' : Math.round(s.seconds / 60) + ' min'}</small>
          )}
        </div>
      ))}
      {items.map((i) => (
        <Entry
          key={i.slot}
          item={i}
          manage={() => {
            manage(i)
            remove(false)
          }}
        />
      ))}
      {!done.length && !items.length && (
        <small>
          {day < today
            ? t('Nessuna attività svolta.', 'No completed activities.')
            : t('Nessun impegno programmato.', 'Nothing planned.')}
        </small>
      )}
      {planner && upcoming.length > 0 && (
        <details className="line">
          <summary>
            {t('Prossime date per piano', 'Next date per plan')} · {upcoming.length}
          </summary>
          {upcoming.map(({ r, date }) => (
            <button className="row full plain" key={r.id} onClick={() => setDay(date)}>
              <div>
                {title(db, r.target, t)}
                <small>{frequency(r, lang, t)}</small>
              </div>
              <small>{fmt(date, lang, { dateStyle: 'medium' })}</small>
            </button>
          ))}
        </details>
      )}
      {focus && (
        <Modal title={title(db, focus.target, t)} close={() => manage(undefined)}>
          <small>
            {fmt(focus.date, lang, { dateStyle: 'long' })} · {frequency(focus.rule, lang, t)}
          </small>
          {removing && (
            <p>
              {t(
                'Eliminare la pianificazione? Le attività svolte resteranno nello storico.',
                'Delete the plan? Completed activities will stay in history.',
              )}
            </p>
          )}
          {recurring && (
            <button onClick={() => apply(false)}>
              {removing
                ? t('Elimina solo questa data', 'Delete this date only')
                : t('Modifica solo questa data', 'Edit this date only')}
            </button>
          )}
          <button onClick={() => apply(true)}>
            {recurring
              ? removing
                ? t('Elimina tutta la serie', 'Delete entire series')
                : t('Modifica tutta la serie', 'Edit entire series')
              : removing
                ? t('Conferma eliminazione', 'Confirm deletion')
                : t('Modifica piano', 'Edit plan')}
          </button>
          <button className="danger" onClick={() => remove(!removing)}>
            {removing ? t('Annulla', 'Cancel') : t('Elimina', 'Delete')}
          </button>
        </Modal>
      )}
      {edit && <PlanEditor {...edit} close={() => form(undefined)} />}
    </section>
  )
}
