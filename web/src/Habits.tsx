import { useState } from 'react'
import { Check, ChevronRight, Repeat2, Settings2, X } from 'lucide-react'
import { id, meals, sum, week, type Habit, type Meal, type Ingredient, type DB } from './model'
import { weekday } from './planning'
import { title } from './PlanEditor'
import { fmt, Modal, Form, n, NumberBox, useApp, useLabels } from './ui'
import {
  configure,
  confirmMeals,
  habitFor,
  learnMeal,
  markFor,
  setMark,
  everyDay,
  mealHour,
  recentMeals,
  learnSport,
  weeklyHabit,
  type PortionGroup,
} from './habits'

const contents = (items: Ingredient[]) => items.map((i) => i.name + ' ' + i.grams + ' g').join(' · ')
const calories = (items: Ingredient[]) => Math.round(sum(items).kcal) + ' kcal'
type Suggestion = NonNullable<ReturnType<typeof learnMeal>>
type Draft = { meal: Meal; habit?: Habit; idea?: Suggestion; items?: Ingredient[] }
function modes(t: ReturnType<typeof useApp>['t']) {
  return {
    manual: t('Manuale', 'Manual'),
    assisted: t('Assistita', 'Assisted'),
    auto: t('Automatica', 'Automatic'),
  }
}
function Setup({ draft, close }: { draft: Draft; close: () => void }) {
  const { db, t, today, update, notify } = useApp()
  const labels = useLabels()
  const { meal, habit, idea } = draft
  const [mode, choose] = useState<Habit['mode']>(
    habit?.mode ?? (idea && idea.ratio >= 0.85 ? 'auto' : 'assisted'),
  )
  const [days, setDays] = useState(habit?.weekdays ?? (idea?.sameWeekday ? [weekday(today)] : everyDay))
  const [items, setItems] = useState(draft.items ?? habit?.items ?? idea?.items)
  const [deleting, remove] = useState(false)
  const recordings = recentMeals(db, meal, today)
  const weekDays = week(today)
  const conflicts = db.mealHabits.some(
    (x) => x.meal === meal && x.id !== habit?.id && x.weekdays.some((d) => days.includes(d)),
  )
  function save() {
    if (!items?.length || !days.length) return
    update(configure(db, { id: habit?.id ?? id(), meal, mode, weekdays: days, items }, today))
    close()
    notify(t('Abitudine salvata', 'Habit saved'))
  }
  return (
    <Modal title={labels[meal]} close={close}>
      {idea && (
        <small>
          {t('Stesso pasto confermato', 'Same meal confirmed')} · {idea.count}/{idea.total}{' '}
          {idea.sameWeekday
            ? fmt(today, db.profile.lang, { weekday: 'long' })
            : t('giorni registrati', 'logged days')}
        </small>
      )}
      {items && (
        <div className="habitChosen">
          <strong>{calories(items)}</strong>
          <small>{contents(items)}</small>
        </div>
      )}
      {recordings.length > 0 && (
        <details open={!items}>
          <summary>{t('Scegli dal diario', 'Choose from diary')}</summary>
          {recordings.map((r) => (
            <button
              key={r.key}
              className="habitChoice full"
              onClick={(ev) => {
                setItems(r.items)
                ev.currentTarget.closest('details')!.open = false
              }}
            >
              <span>
                {contents(r.items)}
                <small>
                  {fmt(r.day, db.profile.lang)} · {calories(r.items)}
                </small>
              </span>
              <ChevronRight />
            </button>
          ))}
        </details>
      )}
      {!items && recordings.length === 0 && (
        <p>
          {t(
            'Registra prima questo pasto nel diario. Potrai riutilizzare insieme tutti gli alimenti e le porzioni.',
            'Log this meal in the diary first. You can reuse all its foods and portions together.',
          )}
        </p>
      )}
      {items && (
        <>
          <div className="weekdayPicker">
            {weekDays.map((date, i) => (
              <button
                key={date}
                aria-pressed={days.includes(i)}
                aria-label={fmt(date, db.profile.lang, { weekday: 'long' })}
                onClick={() => setDays(days.includes(i) ? days.filter((x) => x !== i) : [...days, i])}
              >
                {fmt(date, db.profile.lang, { weekday: 'short' })}
              </button>
            ))}
          </div>
          {conflicts && (
            <small role="alert">
              {t(
                'Nei giorni selezionati sostituirai l’abitudine precedente per questo pasto.',
                'This replaces the previous habit for this meal on the selected days.',
              )}
            </small>
          )}
          <label>
            {t('Registrazione', 'Logging')}
            <select value={mode} onChange={(ev) => choose(ev.target.value as Habit['mode'])}>
              {Object.entries(modes(t)).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <small>
            {mode === 'manual'
              ? t(
                  'Lo trovi in “Aggiungi pasto” nei giorni scelti. Nessun promemoria.',
                  'Find it in “Add meal” on the selected days. No reminders.',
                )
              : mode === 'assisted'
                ? t(
                    'Trovi il pasto nella Home e decidi se confermarlo.',
                    'Review the meal on Home before confirming.',
                  )
                : t('Dalle ', 'From ') +
                  mealHour[meal] +
                  t(
                    ':00, se apri l’app quel giorno, compare una stima separata. Solo i pasti confermati entrano nei progressi.',
                    ':00, opening the app that day creates a separate estimate. Only confirmed meals count towards progress.',
                  )}
          </small>
          <button className="primary" disabled={!days.length} onClick={save}>
            {t('Salva abitudine', 'Save habit')}
          </button>
        </>
      )}
      {habit && (
        <button
          className="danger"
          onClick={() => {
            if (!deleting) return remove(true)
            update(configure(db, habit, today, true))
            close()
          }}
        >
          {deleting
            ? t('Conferma rimozione', 'Confirm removal')
            : t('Rimuovi abitudine', 'Remove habit')}
        </button>
      )}
    </Modal>
  )
}

function Manager({ edit, close }: { edit: (d: Draft) => void; close: () => void }) {
  const { t, db, today, update } = useApp()
  const labels = useLabels()
  return (
    <Modal title={t('Abitudini alimentari', 'Meal habits')} close={close}>
      <small>
        {t(
          'Scegli un pasto già registrato, i giorni e la modalità. Puoi usare abitudini diverse nei weekend.',
          'Choose a logged meal, days and mode. Weekends can have different habits.',
        )}
      </small>
      {meals.map((meal) => {
        const habits = db.mealHabits.filter((h) => h.meal === meal)
        return (
          <div key={meal} className="line">
            <div className="row">
              <strong>{labels[meal]}</strong>
              <button
                className="link"
                aria-label={t('Configura ', 'Configure ') + labels[meal]}
                onClick={() => edit({ meal })}
              >
                {t('Configura', 'Configure')}
              </button>
            </div>
            {habits.map((h) => (
              <button key={h.id} className="full habitChoice" onClick={() => edit({ meal, habit: h })}>
                <span>
                  {modes(t)[h.mode]} ·{' '}
                  {h.weekdays.length === 7
                    ? t('Ogni giorno', 'Daily')
                    : week(today)
                        .filter((_, i) => h.weekdays.includes(i))
                        .map((d) => fmt(d, db.profile.lang, { weekday: 'short' }))
                        .join(', ')}
                  <small>{contents(h.items)}</small>
                </span>
                <ChevronRight />
              </button>
            ))}
          </div>
        )
      })}
      {!!db.ignoredHabits.length && (
        <button onClick={() => update({ ignoredHabits: [] })}>
          {t('Ripristina suggerimenti ignorati', 'Restore dismissed suggestions')}
        </button>
      )}
    </Modal>
  )
}

export function SaveMeal({ meal, items }: { meal: Meal; items: Ingredient[] }) {
  const { t } = useApp()
  const [open, show] = useState(false)
  return (
    <>
      <button className="link" onClick={() => show(true)}>
        <Repeat2 />
        {t('Salva come abitudine', 'Save as habit')}
      </button>
      {open && <Setup draft={{ meal, items }} close={() => show(false)} />}
    </>
  )
}

export function Habits({ home = false }: { home?: boolean }) {
  const { db, t, day, today, update, notify } = useApp()
  const labels = useLabels()
  const [adjusting, adjust] = useState<PortionGroup>()
  const [editor, edit] = useState<Draft | 'list'>()
  const [undo, setUndo] = useState<{ id: string; day: string; marks: DB['mealMarks'] }>()
  const groups: PortionGroup[] = []
  const ideas: Suggestion[] = []
  const skipped: Meal[] = []
  for (const meal of meals) {
    if (db.logs.some((l) => l.day === day && l.meal === meal)) continue
    const mark = markFor(db, day, meal)
    if (mark?.state === 'skipped') {
      skipped.push(meal)
      continue
    }
    if (mark?.state === 'auto') {
      groups.push({ meal, items: mark.items })
      continue
    }
    if (day !== today || mark) continue
    const h = habitFor(db, day, meal)
    if (h && h.mode !== 'manual') groups.push(h)
  }
  groups.sort((a, b) => mealHour[a.meal] - mealHour[b.meal])
  if (day === today)
    for (const m of meals) {
      if (db.mealHabits.some((h) => h.meal === m) || markFor(db, day, m)) continue
      const idea = learnMeal(db, m, today)
      if (idea) ideas.push(idea)
    }
  const sport = home && day === today ? learnSport(db, today) : undefined
  const dismiss = (code: string) => update({ ignoredHabits: [...db.ignoredHabits, code] })
  function confirm(list: PortionGroup[]) {
    const batch = id()
    setUndo({
      id: batch,
      day,
      marks: db.mealMarks.filter((m) => m.day === day && list.some((g) => g.meal === m.meal)),
    })
    update(confirmMeals(db, day, list, batch))
    notify(
      list.length === 1
        ? t('Pasto confermato', 'Meal confirmed')
        : t('Pasti confermati', 'Meals confirmed'),
    )
  }
  const undoable = undo && undo.day === day && db.logs.some((l) => l.batch === undo.id)
  const confirmed = meals.filter((m) => db.logs.some((l) => l.day === day && l.meal === m))
  return (
    <section className={'card stack habits' + (home ? ' homeHabits' : '')}>
      <div className="row">
        <h2>
          <Repeat2 />
          {home ? t('Giornata abituale', 'Usual day') : t('Abitudini alimentari', 'Meal habits')}
        </h2>
        <button
          className="icon"
          aria-label={t('Gestisci abitudini', 'Manage habits')}
          onClick={() => edit('list')}
        >
          <Settings2 />
        </button>
      </div>
      {confirmed.length > 0 && (
        <small>
          <span className="accent">✓ {t('Confermati', 'Confirmed')}</span> ·{' '}
          {confirmed.map((m) => labels[m]).join(' · ')}
        </small>
      )}
      {groups.map((g) => {
        const estimated = markFor(db, day, g.meal)?.state === 'auto'
        return (
          <div className="row habitRow" key={g.meal}>
            <details className="grow">
              <summary>
                {labels[g.meal]}
                <small className={estimated ? 'estimate' : ''}>
                  {estimated ? t('Stima automatica', 'Auto estimate') : t('Da confermare', 'To confirm')}{' '}
                  · {calories(g.items)}
                </small>
              </summary>
              <small>{contents(g.items)}</small>
              <button className="link" onClick={() => adjust(g)}>
                {t('Modifica porzioni', 'Edit portions')}
              </button>
            </details>
            <button
              className="icon accept"
              aria-label={t('Conferma ', 'Confirm ') + labels[g.meal]}
              onClick={() => confirm([g])}
            >
              <Check />
            </button>
            <button
              className="icon"
              aria-label={t('Salta ', 'Skip ') + labels[g.meal]}
              onClick={() =>
                update({ mealMarks: setMark(db, day, g.meal, 'skipped', estimated ? g.items : []) })
              }
            >
              <X />
            </button>
          </div>
        )
      })}
      {groups.length > 1 && (
        <button className="primary" onClick={() => confirm(groups)}>
          {t('Conferma tutti i pasti', 'Confirm all meals')} ({groups.length})
        </button>
      )}
      {undoable && (
        <button
          className="link"
          onClick={() => {
            const logs = db.logs.filter((l) => l.batch !== undo.id)
            const restored = undo.marks.filter(
              (m) => !logs.some((l) => l.day === day && l.meal === m.meal) && !markFor(db, day, m.meal),
            )
            update({ logs, mealMarks: [...db.mealMarks, ...restored] })
            setUndo(undefined)
          }}
        >
          {t('Annulla conferma', 'Undo confirmation')}
        </button>
      )}
      {skipped.map((m) => (
        <div key={m} className="row">
          <small>
            {labels[m]} · {t('Saltato', 'Skipped')}
          </small>
          <button
            className="link"
            onClick={() => {
              const mark = markFor(db, day, m)!
              update({
                mealMarks:
                  day !== today && mark.items.length
                    ? setMark(db, day, m, 'auto', mark.items)
                    : setMark(db, day, m),
              })
            }}
          >
            {t('Ripristina', 'Restore')}
          </button>
        </div>
      ))}
      {!confirmed.length && !groups.length && !skipped.length && !ideas.length && !sport && (
        <>
          <small>
            {day === today
              ? !db.logs.length
                ? t(
                    'Registra un pasto e salvalo come abitudine per ritrovarlo qui.',
                    'Log a meal and save it as a habit to see it here.',
                  )
                : t(
                    'Riusa i pasti del diario e scegli quando confermarli.',
                    'Reuse meals from your diary and choose when to confirm them.',
                  )
              : t('Nessun pasto confermato.', 'No confirmed meals.')}
          </small>
          {day === today && db.logs.length > 0 && (
            <button onClick={() => edit('list')}>{t('Configura i pasti', 'Set up meals')}</button>
          )}
        </>
      )}
      {ideas.slice(0, home ? 1 : 4).map((idea) => (
        <div className="line" key={idea.code}>
          <strong>
            {labels[idea.meal]} · {idea.count}/{idea.total}{' '}
            {idea.sameWeekday
              ? fmt(today, db.profile.lang, { weekday: 'long' })
              : t('giorni registrati', 'logged days')}
          </strong>
          <small>{contents(idea.items)}</small>
          <div className="actions">
            <button className="link" onClick={() => edit({ meal: idea.meal, idea })}>
              {idea.ratio >= 0.85
                ? t('Configura automazione', 'Set up automation')
                : idea.ratio >= 0.7
                  ? t('Crea abitudine', 'Create habit')
                  : t('Rivedi suggerimento', 'Review suggestion')}
            </button>
            <button className="link" onClick={() => dismiss(idea.code)}>
              {t('Ignora', 'Dismiss')}
            </button>
          </div>
        </div>
      ))}
      {sport && (
        <div className="line">
          <strong>{title(db, sport.target, t)}</strong>
          <small>
            {t('In ', 'On ')}
            {sport.count}/{sport.total} {fmt(today, db.profile.lang, { weekday: 'long' })}{' '}
            {t('con sport registrato.', 'with logged activity.')}
          </small>
          <div className="actions">
            <button
              className="link"
              onClick={() => {
                update({ schedule: [...db.schedule, weeklyHabit(sport.target, today)] })
                notify(t('Routine attiva dalla prossima settimana', 'Routine starts next week'))
              }}
            >
              {t('Pianifica da settimana prossima', 'Schedule weekly from next week')}
            </button>
            <button className="link" onClick={() => dismiss(sport.code)}>
              {t('Ignora', 'Dismiss')}
            </button>
          </div>
        </div>
      )}
      {adjusting && (
        <Modal title={labels[adjusting.meal]} close={() => adjust(undefined)}>
          <small>
            {t(
              'Modifica solo questo pasto. Le porzioni abituali restano invariate.',
              'Change this meal only. Your usual portions stay the same.',
            )}
          </small>
          <Form
            label={t('Conferma pasto', 'Confirm meal')}
            onSave={(data) => {
              const items = adjusting.items
                .map((item, index) => ({ ...item, grams: n(data, String(index)) }))
                .filter((item) => item.grams > 0)
              if (!items.length)
                return notify(t('Indica almeno una quantità.', 'Enter at least one quantity.'))
              confirm([{ meal: adjusting.meal, items }])
              adjust(undefined)
            }}
          >
            {adjusting.items.map((item, index) => (
              <NumberBox
                key={index}
                label={item.name + ' (g)'}
                name={String(index)}
                min={0}
                step="any"
                defaultValue={item.grams}
              />
            ))}
            <small>{t('Inserisci 0 per escludere un alimento.', 'Enter 0 to omit a food.')}</small>
          </Form>
        </Modal>
      )}
      {editor === 'list' ? (
        <Manager close={() => edit(undefined)} edit={edit} />
      ) : (
        editor && <Setup draft={editor} close={() => edit(undefined)} />
      )}
    </section>
  )
}
