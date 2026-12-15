import type { DB, Exercise } from './model'

// A plain name is a freeform exercise. A numeric suffix describes sets, reps and optional load.
export function parseQuickExercise(input: string): Exercise | undefined {
  const value = input.trim()
  const match = /^(.+?)\s+(\d+)\s*[x×]\s*(\d+)(?:\s+(\d+(?:[.,]\d+)?)\s*kg)?$/i.exec(value)
  if (!match && /(?:^|\s)\d+\s*[x×]/i.test(value)) return
  const name = match ? match[1].trim() : value
  const cycles = Number(match?.[2] ?? 1)
  const reps = Number(match?.[3] ?? 0)
  const kg = Number(match?.[4]?.replace(',', '.') ?? 0)
  if (
    !name ||
    name.length > 500 ||
    cycles < 1 ||
    cycles > 999 ||
    (match && reps < 1) ||
    reps > 10000 ||
    kg > 1e8
  )
    return
  return { name, cycles, reps, kg, exerciseTime: 0, preparationTime: 0, restTime: 0, notes: '' }
}

export function quickExercises(db: DB) {
  const seen = new Map<string, Exercise>()
  function add(e: Exercise & { sets?: unknown }) {
    if (e.sets) {
      const { sets, ...base } = e
      e = base
    }
    const key = JSON.stringify(e)
    if (!seen.has(key)) seen.set(key, e)
  }
  db.sessions
    .slice(-20)
    .reverse()
    .forEach((s) => s.exercises.forEach(add))
  db.library.forEach((x) => add(x.exercise))
  db.workouts.forEach((w) => w.exercises.forEach(add))
  return [...seen.values()]
}

export function quickLabel(e: Exercise) {
  const amount = e.reps
    ? e.cycles + ' × ' + e.reps
    : e.exerciseTime
      ? e.cycles + ' × ' + e.exerciseTime + ' s'
      : e.cycles > 1
        ? '× ' + e.cycles
        : ''
  return [e.name, amount, e.kg ? e.kg + ' kg' : ''].filter(Boolean).join(' ')
}
