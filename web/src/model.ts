import { scheduleSchema, validTarget } from './planning'
import { z } from 'zod'
export const id = () => crypto.randomUUID()
const text = z.string().trim().min(1).max(500)
const key = z.string().regex(/^[\w-]{1,100}$/)
const day = z.iso.date()
const amount = z.number().min(0).max(1e8)
const secs = z.int().min(0).max(86400)
const exercise = z.object({
  name: text,
  focus: text.optional(),
  preparationTime: secs,
  exerciseTime: secs,
  restTime: secs,
  cycles: z.int().min(1).max(999),
  reps: z.int().min(0).max(10000).default(0),
  kg: amount.default(0),
  notes: z.string().max(4000).default(''),
})
const routine = z.object({ name: text, exercises: z.array(exercise).max(500) })
const workout = routine.extend({ id: key, category: key.nullable(), programs: z.array(key) })
export type Exercise = z.infer<typeof exercise>
export type Workout = z.infer<typeof workout>
const macros = z.object({ kcal: amount, p: amount, c: amount, f: amount })
export type Macros = z.infer<typeof macros>
const item = z.object({ name: text, grams: amount.positive(), values: macros })
const food = z.object({
  id: key,
  name: text,
  values: macros,
  barcode: z
    .string()
    .regex(/^\d{8,14}$/)
    .optional(),
  ingredients: z.array(item).optional(),
  yield: amount.positive().optional(),
})
export type Food = z.infer<typeof food>
export type Ingredient = z.infer<typeof item>
export const meals = ['breakfast', 'lunch', 'dinner', 'snack'] as const
const log = item.extend({ id: key, day, meal: z.enum(meals) })
export type Log = z.infer<typeof log>
const group = z.object({ id: key, name: text })
const profile = z.object({
  name: z.string().max(100),
  theme: z.enum(['light', 'dark']),
  lang: z.enum(['it', 'en']),
  goals: macros,
  water: amount.positive(),
  weekly: z.int().min(1).max(50),
})
const schema = z.object({
  version: z.literal(2),
  profile,
  categories: z.array(group),
  programs: z.array(group.extend({ category: key.nullable() })),
  library: z.array(z.object({ id: key, exercise })).default([]),
  workouts: z.array(workout),
  schedule: scheduleSchema,
  pausedDays: z.array(day).default([]),
  sessions: z.array(
    group.extend({
      day,
      seconds: amount,
      slot: z.string().max(120).optional(),
      workoutId: key.optional(),
      exercises: z.array(exercise),
      km: amount,
      notes: z.string().max(4000),
    }),
  ),
  foods: z.array(food),
  logs: z.array(log),
  drinks: z.array(z.object({ id: key, day, ml: amount.positive() })),
  measurements: z.array(z.object({ id: key, day, kg: amount.positive(), waist: amount })),
})
export type DB = z.infer<typeof schema>
export function parseBackup(value: unknown) {
  const db = schema.parse(value)
  for (const rows of [
    db.categories,
    db.programs,
    db.library,
    db.workouts,
    db.schedule,
    db.sessions,
    db.foods,
    db.logs,
    db.drinks,
    db.measurements,
  ]) {
    if (new Set(rows.map((r) => r.id)).size !== rows.length) throw Error('Duplicate id')
  }
  const hasCategory = (x: string | null) => !x || db.categories.some((c) => c.id === x)
  if (
    db.programs.some((p) => !hasCategory(p.category)) ||
    db.workouts.some(
      (w) => !hasCategory(w.category) || w.programs.some((k) => !db.programs.some((p) => p.id === k)),
    ) ||
    db.schedule.some(
      (s) =>
        !validTarget(db, s.target) || s.exceptions.some((e) => e.target && !validTarget(db, e.target)),
    )
  )
    throw Error('Invalid link')
  return db
}
export function legacy(input: unknown): Workout[] {
  return z
    .array(routine)
    .parse(input)
    .map((w) => ({ ...w, id: id(), category: null, programs: [] }))
}
export function empty(lang: 'it' | 'en'): DB {
  return {
    version: 2,
    profile: {
      name: '',
      lang,
      theme: 'dark',
      goals: { kcal: 2000, p: 100, c: 250, f: 67 },
      water: 2000,
      weekly: 3,
    },
    categories: [],
    programs: [],
    library: [],
    workouts: [],
    schedule: [],
    pausedDays: [],
    sessions: [],
    foods: [],
    logs: [],
    drinks: [],
    measurements: [],
  }
}
// A saved diary entry contains a nutritional snapshot per 100 g, not a live reference.
export const nutrients = ['kcal', 'p', 'c', 'f'] as const
export function sum(items: Ingredient[]): Macros {
  const total = { kcal: 0, p: 0, c: 0, f: 0 }
  for (const i of items) for (const k of nutrients) total[k] += (i.values[k] * i.grams) / 100
  return total
}
export function recipe(items: Ingredient[], grams: number) {
  if (!items.length || grams <= 0) throw Error('Invalid recipe')
  const values = sum(items)
  for (const k of nutrients) values[k] *= 100 / grams
  return values
}
export function maintenance(kg: number, cm: number, years: number, male: boolean, pal: number) {
  return Math.round((10 * kg + 6.25 * cm - 5 * years + (male ? 5 : -161)) * pal)
}
export function iso(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}
export function shift(day: string, n: number) {
  const d = new Date(day + 'T12:00:00')
  d.setDate(d.getDate() + n)
  return iso(d)
}
export function week(day: string) {
  const first = shift(day, -((new Date(day + 'T12:00:00').getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => shift(first, i))
}
export function duration(w: Workout) {
  return w.exercises.reduce(
    (a, e) => a + (e.preparationTime + e.exerciseTime + e.restTime) * e.cycles,
    0,
  )
}
export type Plan = 'free' | 'pro'
export const features = {
  sport: 'free',
  nutrition: 'free',
  progress: 'free',
  sync: 'free',
  ai: 'pro',
} as const
export const available = (key: keyof typeof features, plan: Plan) =>
  key !== 'ai' && (features[key] === 'free' || plan === 'pro')
export type T = (it: string, en: string) => string
// A third locale can add a dictionary keyed by the English strings.
export function translator(lang: string, extra: Record<string, string> = {}): T {
  return (it, en) => (lang === 'it' ? it : (extra[en] ?? en))
}
export function sample(t: T): Workout {
  const names = [
    t('Marcia sul posto', 'March in place'),
    'Squat',
    t('Piegamenti al muro', 'Wall push-ups'),
    t('Ponte glutei', 'Glute bridge'),
    'Plank',
    t('Passi laterali', 'Side steps'),
  ]
  return {
    id: 'sample',
    name: t('Circuito total body', 'Full body circuit'),
    category: null,
    programs: [],
    exercises: names.map((name) => ({
      name,
      cycles: 2,
      preparationTime: 10,
      exerciseTime: 30,
      restTime: 20,
      notes: '',
      kg: 0,
      reps: 0,
    })),
  }
}
