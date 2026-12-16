import type { DB, Session } from './model'
type MovementRecord = Session['exercises'][number]

export function weightOn(db: DB, day: string) {
  let latest: DB['measurements'][number] | undefined
  for (const m of db.measurements) if (m.day <= day && (!latest || latest.day < m.day)) latest = m
  return latest?.kg
}
// Net activity energy above resting expenditure. Timed work always takes
// precedence over reps. Never treat a workout's elapsed time as active time.
export function work(e: MovementRecord, kg?: number) {
  const cadence = e.secondsPerRep
  let seconds = 0,
    inferred = false
  const sets = e.sets ?? [{ seconds: e.exerciseTime, reps: e.reps }]
  for (const s of sets) {
    if (s.seconds) seconds += s.seconds
    else if (s.reps && cadence) {
      seconds += s.reps * cadence
      inferred = true
    } else return
  }
  if (!e.sets) seconds *= e.cycles
  if (!kg || !e.met || !seconds) return
  return { seconds, inferred, kcal: ((e.met - 1) * 3.5 * kg * seconds) / 12000 }
}
export function expenditure(items: MovementRecord[], kg?: number, elapsed = 0) {
  const rows = items.map((e) => work(e, kg))
  const seconds = rows.reduce((n, r) => n + (r?.seconds ?? 0), 0)
  const kcal = rows.reduce((n, r) => n + (r?.kcal ?? 0), 0)
  const count = rows.filter(Boolean).length
  const conflict = elapsed > 0 && seconds > elapsed + 1
  return { rows, seconds, kcal: conflict || !count ? undefined : kcal, count, conflict }
}
