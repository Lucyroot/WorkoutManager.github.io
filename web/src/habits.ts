import {
  id,
  meals,
  shift,
  type DB,
  type Meal,
  type Habit,
  type MealMark,
  type Ingredient,
  type Log,
} from './model'
import { weekday, choices, single, type Target } from './planning'

export const everyDay = [0, 1, 2, 3, 4, 5, 6]
export const mealHour = { breakfast: 5, lunch: 12, snack: 16, dinner: 19 }
export function localMeal(hour = new Date().getHours()): Meal {
  if (hour < 5 || hour >= 23) return 'snack'
  if (hour < 11) return 'breakfast'
  if (hour < 12) return 'snack'
  if (hour < 16) return 'lunch'
  return hour < 19 ? 'snack' : 'dinner'
}
export const ingredients = (logs: Log[]) =>
  logs.map(({ name, grams, values }) => ({ name, grams, values }))
export const habitFor = (db: DB, day: string, meal: Meal) =>
  db.mealHabits.find((h) => h.meal === meal && h.weekdays.includes(weekday(day)))
export const markFor = (db: DB, day: string, meal: Meal) =>
  db.mealMarks.find((m) => m.day === day && m.meal === meal)
export function estimates(db: DB, day: string) {
  return db.mealMarks.filter(
    (m) =>
      m.day === day && m.state === 'auto' && !db.logs.some((l) => l.day === day && l.meal === m.meal),
  )
}
// Only create snapshots on the current local date, never fill dates between visits.
export function dueMeals(db: DB, day: string, hour: number) {
  const due: MealMark[] = []
  for (const meal of meals) {
    const h = habitFor(db, day, meal)
    if (
      h?.mode === 'auto' &&
      hour >= mealHour[meal] &&
      !markFor(db, day, meal) &&
      !db.logs.some((l) => l.day === day && l.meal === meal)
    )
      due.push({ day, meal, items: h.items, state: 'auto' })
  }
  return due
}
export function configure(db: DB, h: Habit, today: string, remove = false): Partial<DB> {
  const habits = db.mealHabits
    .filter((x) => x.id !== h.id)
    .map((x) =>
      remove || x.meal !== h.meal
        ? x
        : { ...x, weekdays: x.weekdays.filter((d) => !h.weekdays.includes(d)) },
    )
    .filter((x) => x.weekdays.length)
  if (!remove) habits.push(h)
  const changesToday =
    habitFor(db, today, h.meal)?.id === h.id || (!remove && h.weekdays.includes(weekday(today)))
  return {
    mealHabits: habits,
    mealMarks: db.mealMarks.filter(
      (m) => !(changesToday && m.day === today && m.meal === h.meal && m.state === 'auto'),
    ),
  }
}
export function setMark(
  db: DB,
  day: string,
  meal: Meal,
  state?: MealMark['state'],
  items: Ingredient[] = [],
) {
  const marks = db.mealMarks.filter((m) => m.day !== day || m.meal !== meal)
  if (state) marks.push({ day, meal, state, items })
  return marks
}
// Recording or deleting a meal manually must not resurrect its automatic estimate.
export function replaceLogs(db: DB, logs: Log[], slots: { meal: Meal; day: string }[]): Partial<DB> {
  let mealMarks = db.mealMarks
  for (const { day, meal } of slots) {
    mealMarks = mealMarks.filter((m) => m.day !== day || m.meal !== meal)
    if (!logs.some((l) => l.day === day && l.meal === meal))
      mealMarks = [...mealMarks, { day, meal, state: 'cleared', items: [] }]
  }
  return { logs, mealMarks }
}
export type PortionGroup = { meal: Meal; items: Ingredient[] }
export function confirmMeals(db: DB, day: string, groups: PortionGroup[], batch: string) {
  const rows: Log[] = []
  for (const g of groups) {
    if (db.logs.some((l) => l.day === day && l.meal === g.meal) || rows.some((l) => l.meal === g.meal))
      continue
    for (const i of g.items) rows.push({ ...i, day, meal: g.meal, id: id(), batch })
  }
  return replaceLogs(db, [...db.logs, ...rows], rows)
}

function signature(items: Ingredient[]) {
  return JSON.stringify(
    items
      .map((i) =>
        JSON.stringify([
          i.name.trim().toLowerCase(),
          i.grams,
          i.values.kcal,
          i.values.p,
          i.values.c,
          i.values.f,
        ]),
      )
      .sort(),
  )
}
export function mealHistory(db: DB, meal: Meal, today: string) {
  const groups = new Map<string, Ingredient[]>()
  for (const l of db.logs)
    if (l.meal === meal && l.day <= today) {
      if (!groups.has(l.day)) groups.set(l.day, [])
      groups.get(l.day)!.push({ name: l.name, grams: l.grams, values: l.values })
    }
  return [...groups]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([day, items]) => ({ day, items, key: signature(items) }))
}
export function recentMeals(db: DB, meal: Meal, today: string) {
  const seen = new Set<string>()
  return mealHistory(db, meal, today)
    .filter((x) => !seen.has(x.key) && seen.add(x.key))
    .slice(0, 12)
}
export function learnMeal(db: DB, meal: Meal, today: string) {
  const history = mealHistory(db, meal, today).filter((r) => r.day < today)
  for (const m of db.mealMarks)
    if (m.meal === meal && m.state === 'skipped' && m.day < today)
      history.push({ day: m.day, items: [], key: '' })
  history.sort((a, b) => b.day.localeCompare(a.day))
  function find(sameWeekday: boolean) {
    const days = history.filter((h) => !sameWeekday || weekday(h.day) === weekday(today)).slice(0, 12)
    if (days.length < 4) return
    const weights = new Map<string, number>()
    days.forEach((d, i) => weights.set(d.key, (weights.get(d.key) ?? 0) + (i < 4 ? 2 : 1)))
    const top = [...weights].sort((a, b) => b[1] - a[1])[0][0]
    const matches = days.filter((d) => d.key === top)
    const code = meal + ':' + top
    if (!top || db.ignoredHabits.includes(code) || matches.length * 2 < days.length) return
    return {
      code,
      meal,
      items: matches[0].items,
      count: matches.length,
      total: days.length,
      ratio: matches.length / days.length,
      sameWeekday,
    }
  }
  const all = find(false),
    weekly = find(true)
  return weekly && (!all || weekly.ratio > all.ratio) ? weekly : all
}

export function learnSport(db: DB, today: string) {
  const days = new Map<string, Set<string>>()
  const targets = new Map<string, Target>()
  for (const s of db.sessions) {
    if (s.day >= today || weekday(s.day) !== weekday(today)) continue
    if (!days.has(s.day)) days.set(s.day, new Set())
    const w = db.workouts.find((x) => s.workoutId === x.id && x.exercises.length)
    if (!w && (s.exercises.length || s.name.length > 120)) continue
    const key = w ? 'w:' + w.id : 'a:' + s.name
    targets.set(key, w ? { kind: 'workout', ref: w.id } : { kind: 'activity', name: s.name })
    days.get(s.day)!.add(key)
  }
  const recent = [...days.keys()].sort().reverse().slice(0, 10)
  if (recent.length < 4) return
  for (const [key, target] of targets) {
    const code = 'sport:' + weekday(today) + ':' + key
    if (
      db.ignoredHabits.includes(code) ||
      db.schedule.some(
        (r) =>
          r.repeat !== 'once' &&
          (r.repeat !== 'weekly' || r.weekdays.includes(weekday(today))) &&
          (!r.until || r.until >= today) &&
          choices(db, r.target).some((c) => c.code === key),
      )
    )
      continue
    const count = recent.filter((d) => days.get(d)!.has(key)).length
    if (count / recent.length < 0.7) continue
    return { target, code, count, total: recent.length }
  }
}
export function weeklyHabit(target: Target, today: string) {
  const first = shift(today, 7)
  return { ...single(id(), first, target), repeat: 'weekly' as const, weekdays: [weekday(first)] }
}
