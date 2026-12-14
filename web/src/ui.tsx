import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
  type FormEvent,
  type InputHTMLAttributes,
} from 'react'
import { ChevronLeft, ChevronRight, X, CalendarDays, Trash2 } from 'lucide-react'
import { iso, shift, type DB, type Workout, type T } from './model'
export type Page = 'home' | 'sport' | 'nutrition' | 'progress' | 'profile'
export type Task = 'meal' | 'activity' | 'create' | null
export type Run = { workout: Workout; slot?: string }
type App = {
  db: DB
  update: (data: Partial<DB>) => void
  t: T
  day: string
  setDay: (v: string) => void
  today: string
  go: (page: Page, task?: Task) => void
  task: Task
  run: (v: Run) => void
  notify: (s: string) => void
}
export const Context = createContext<App>(null!)
export const useApp = () => useContext(Context)
export function useLabels() {
  const { t } = useApp()
  return {
    kcal: 'kcal',
    p: t('Proteine', 'Protein'),
    c: t('Carboidrati', 'Carbs'),
    f: t('Grassi', 'Fat'),
    breakfast: t('Colazione', 'Breakfast'),
    lunch: t('Pranzo', 'Lunch'),
    snack: t('Spuntini', 'Snacks'),
    dinner: t('Cena', 'Dinner'),
  }
}
export function fmt(
  day: string,
  lang: string,
  opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' },
) {
  return new Date(day + 'T12:00:00').toLocaleDateString(lang, opts)
}
export function num(n: number) {
  return +n.toFixed(1)
}
export const val = (data: FormData, key: string) => String(data.get(key) ?? '').trim()
export const n = (data: FormData, key: string) => Number(val(data, key))
export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const { t } = useApp()
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <div className="dialogHead row">
        <h2>{title}</h2>
        <button className="icon" aria-label={t('Chiudi', 'Close')} onClick={close}>
          <X />
        </button>
      </div>
      <div className="dialogBody stack">{children}</div>
    </dialog>
  )
}
export function Form({
  children,
  onSave,
  label,
  disabled = false,
}: {
  children: ReactNode
  onSave: (data: FormData) => void
  label?: string
  disabled?: boolean
}) {
  const { t } = useApp()
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    onSave(new FormData(e.currentTarget))
  }
  return (
    <form className="stack" onSubmit={submit}>
      {children}
      <button className="primary" disabled={disabled}>
        {label ?? t('Salva', 'Save')}
      </button>
    </form>
  )
}
export function Field({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const numeric = props.type === 'number'
  return (
    <label>
      {label}
      <input
        required
        maxLength={numeric ? undefined : 120}
        pattern={!props.type || props.type === 'text' ? '.*\\S.*' : undefined}
        min={numeric ? 0 : undefined}
        max={numeric ? 100000 : undefined}
        {...props}
      />
    </label>
  )
}
export function NumberBox(props: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <Field
      type="number"
      step={1}
      inputMode={props.step === undefined ? 'numeric' : 'decimal'}
      {...props}
    />
  )
}
export function Remove({ action, name }: { action: () => void; name: string }) {
  const { t } = useApp()
  return (
    <button
      type="button"
      className="icon danger"
      onClick={() => {
        if (confirm(t('Eliminare', 'Delete') + ' “' + name + '”?')) action()
      }}
      aria-label={t('Elimina', 'Delete') + ' ' + name}
    >
      <Trash2 />
    </button>
  )
}
export function DatePicker() {
  const {
    day,
    setDay,
    today,
    t,
    db: {
      profile: { lang },
    },
  } = useApp()
  const date = fmt(day, lang, {
    day: 'numeric',
    month: 'short',
    year: day.slice(0, 4) !== today.slice(0, 4) ? 'numeric' : undefined,
  })
  return (
    <div className="datePicker">
      <button
        className="icon"
        aria-label={t('Giorno precedente', 'Previous day')}
        onClick={() => setDay(shift(day, -1))}
      >
        <ChevronLeft />
      </button>
      <label>
        <CalendarDays />
        {day === today ? t('Oggi', 'Today') + ', ' : ''}
        {date}
        <input
          type="date"
          aria-label={t('Data', 'Date')}
          value={day}
          min="1900-01-01"
          max="2200-12-31"
          onClick={(e) => e.currentTarget.showPicker?.()}
          onChange={(e) => {
            if (e.target.value && e.target.validity.valid) setDay(e.target.value)
          }}
        />
      </label>
      <button
        className="icon"
        aria-label={t('Giorno successivo', 'Next day')}
        onClick={() => setDay(shift(day, 1))}
      >
        <ChevronRight />
      </button>
      {day !== today && (
        <button className="link" onClick={() => setDay(iso())}>
          {t('Oggi', 'Today')}
        </button>
      )}
    </div>
  )
}
export function Title({ children, date = true }: { children: ReactNode; date?: boolean }) {
  return (
    <div className="pageTitle row">
      <h1>{children}</h1>
      {date && <DatePicker />}
    </div>
  )
}
