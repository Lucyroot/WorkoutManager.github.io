import { id, shift, type DB, type Exercise, type Session, type SetResult } from './model'
export type Point = { day: string; value: number }
export const average = (values: number[]) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0
const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86400000
export const ageAt = (birth: string, date: string) =>
  +date.slice(0, 4) - +birth.slice(0, 4) - Number(date.slice(5) < birth.slice(5))
export function rolling(data: Point[]) {
  return data.map(({ day }, i) => {
    let j = i
    while (j > 0 && days(data[j - 1].day, day) < 7) j--
    return { day, value: average(data.slice(j, i + 1).map((p) => p.value)) }
  })
}
// Short-term scenarios using recent, distinct dates. The band describes residual spread, not clinical confidence.
export function forecast(data: Point[], end: string, kind: 'body' | 'load') {
  const daysMap = new Map<string, number>()
  const start = shift(end, -89)
  for (const p of data)
    if (p.day >= start && p.day <= end && p.value > 0)
      daysMap.set(p.day, Math.max(daysMap.get(p.day) ?? 0, p.value))
  const points = [...daysMap].sort(([a], [b]) => a.localeCompare(b))
  const count = points.length
  if (count < 5) return
  const last = points[count - 1]
  const span = days(points[0][0], last[0])
  if (span < 21 || days(last[0], end) > 14) return
  const xs = points.map(([date]) => days(last[0], date)),
    ys = points.map((p) => p[1])
  const x = average(xs),
    y = average(ys)
  const slope = average(xs.map((v, i) => (v - x) * (ys[i] - y))) / average(xs.map((v) => (v - x) ** 2))
  const base = y - slope * x
  const error = Math.sqrt(average(xs.map((v, i) => (ys[i] - base - slope * v) ** 2)))
  const delta = slope * 7
  if (
    Math.abs(delta) > y * (kind === 'body' ? 0.015 : 0.08) ||
    error > y * (kind === 'body' ? 0.04 : 0.15)
  )
    return
  const center = base + days(last[0], shift(end, 28)) * slope
  const band = Math.max(2 * error, kind === 'body' ? 1 : 2.5, Math.abs(delta) * 1.5)
  if (center <= band) return
  return {
    low: center - band,
    high: center + band,
    delta,
    count,
    span,
    last,
    stable: count >= 9 && span >= 42 && error < y * (kind === 'body' ? 0.015 : 0.06),
  }
}

export const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase()
export const movementKey = (e: Exercise) => e.movement ?? 'legacy:' + norm(e.name)
export function identify(db: DB, name: string) {
  const key = norm(name)
  const found =
    db.library.find((r) => norm(r.exercise.name) === key)?.exercise ??
    db.workouts.flatMap((w) => w.exercises).find((e) => norm(e.name) === key)
  if (found) return movementKey(found)
  for (let i = db.sessions.length - 1; i >= 0; i--) {
    const match = db.sessions[i].exercises.find((e) => norm(e.name) === key)
    if (match) return movementKey(match)
  }
  return id()
}
export type Actual = Session['exercises'][number]
export const results = (e: Actual): SetResult[] =>
  e.sets ?? Array.from({ length: e.cycles }, () => ({ kg: e.kg, reps: e.reps, seconds: e.exerciseTime }))
export function stats(sets: SetResult[]) {
  let load = 0,
    reps = 0,
    total = 0,
    volume = 0,
    max = 0,
    seconds = 0
  for (const s of sets) {
    load = Math.max(load, s.kg)
    reps = Math.max(reps, s.reps)
    total += s.reps
    seconds += s.seconds
    volume += s.kg * s.reps
    if (s.reps >= 1 && s.reps <= 10 && !s.seconds)
      max = Math.max(max, s.kg * (s.reps === 1 ? 1 : 1 + s.reps / 30))
  }
  return { load, reps, total, volume, max, seconds, count: sets.length }
}
export function performances(sessions: Session[]) {
  const groups = new Map<string, { name: string; rows: { session: Session; sets: SetResult[] }[] }>()
  for (const session of sessions)
    for (const e of session.exercises) {
      const key = movementKey(e)
      let group = groups.get(key)
      if (!group) {
        group = { name: e.name, rows: [] }
        groups.set(key, group)
      }
      group.name = e.name
      const row = group.rows.at(-1)
      if (row?.session === session) row.sets.push(...results(e))
      else group.rows.push({ session, sets: [...results(e)] })
    }
  return groups
}
export function comparable(rows: { session: Session; sets: SetResult[] }[], reps: number) {
  return rows.flatMap(({ session, sets }) => {
    const values = sets.filter((s) => s.reps === reps && !s.seconds && s.kg > 0).map((s) => s.kg)
    return values.length ? [{ day: session.day, value: Math.max(...values) }] : []
  })
}
export function recovery(sessions: Session[]) {
  const recent = sessions.filter((s) => s.fatigue && s.muscles).slice(-3)
  if (
    recent.length !== 3 ||
    !recent.every(
      (s, i) => !i || (s.fatigue! > recent[i - 1].fatigue! && shift(recent[i - 1].day, 1) === s.day),
    )
  )
    return []
  const names = recent.map((s) => s.muscles!.split(/[,;]/).map(norm))
  return names[0].filter((x) => x && names.every((a) => a.includes(x)))
}
