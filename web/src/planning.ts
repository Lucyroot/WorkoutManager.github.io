import { z } from 'zod'
import type { DB, Workout } from './model'

const day = z.iso.date()
const key = z.string().regex(/^[\w-]{1,100}$/)
const name = z.string().trim().min(1).max(120)
const method = z.enum(['manual', 'random', 'rotation'])
const target = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('workout'), ref: key }),
  z.object({ kind: z.literal('category'), ref: key, method }),
  z.object({ kind: z.literal('program'), ref: key, method }),
  z.object({ kind: z.literal('mix'), name, workouts: z.array(key), activities: z.array(name), method }),
  z.object({ kind: z.literal('activity'), name }),
  z.object({ kind: z.literal('rest') }),
])
export type Target = z.infer<typeof target>
const frequency = z.enum(['once', 'daily', 'weekly', 'monthly'])
const rule = z
  .object({
    id: key,
    day,
    until: day.optional(),
    repeat: frequency,
    every: z.int().min(1).max(52),
    weekdays: z.array(z.int().min(0).max(6)).max(7),
    target,
    exceptions: z.array(z.object({ on: day, move: day.optional(), target: target.optional() })),
    picks: z.array(z.object({ on: day, code: z.string().max(150) })),
  })
  .refine(
    (r) =>
      (!r.until || r.until >= r.day) &&
      (r.repeat !== 'weekly' || r.weekdays.length > 0) &&
      new Set(r.exceptions.map((x) => x.on)).size === r.exceptions.length &&
      new Set(r.picks.map((x) => x.on)).size === r.picks.length,
  )
export type Rule = z.infer<typeof rule>
export function single(id: string, day: string, target: Target): Rule {
  return { id, day, target, repeat: 'once', every: 1, weekdays: [], exceptions: [], picks: [] }
}
// v2 initially stored one record per scheduled workout.
export const scheduleSchema = z.array(
  z.union([
    rule,
    z
      .object({ id: key, day, workout: key })
      .transform((x) => single(x.id, x.day, { kind: 'workout', ref: x.workout })),
  ]),
)
export type Occurrence = { rule: Rule; on: string; date: string; slot: string; target: Target }
export type Choice = { code: string; name: string; workout?: Workout }
const days = (date: string) => Date.parse(date) / 86400000
export const weekday = (date: string) => (new Date(date).getUTCDay() + 6) % 7
export function matches(r: Rule, date: string) {
  if (date < r.day || (r.until && date > r.until)) return false
  const delta = days(date) - days(r.day)
  switch (r.repeat) {
    case 'once':
      return date === r.day
    case 'daily':
      return delta % r.every === 0
    case 'weekly':
      return (
        Math.floor((delta + weekday(r.day)) / 7) % r.every === 0 && r.weekdays.includes(weekday(date))
      )
    case 'monthly': {
      const [y, m, d] = date.split('-').map(Number)
      const [y0, m0, d0] = r.day.split('-').map(Number)
      return (
        ((y - y0) * 12 + m - m0) % r.every === 0 &&
        d === Math.min(d0, new Date(Date.UTC(y, m, 0)).getUTCDate())
      )
    }
  }
}
// Only expand the requested day. The original date remains the identity after a move.
export function occurrences(db: DB, date: string, today: string) {
  const out: Occurrence[] = []
  if (date < today) return out
  const finished = new Set(db.sessions.map((s) => s.slot))
  for (const rule of db.schedule) {
    if (rule.repeat !== 'once' && db.pausedDays.includes(date)) continue
    function add(on: string, target: Target) {
      const slot = rule.id + ':' + on
      if (!finished.has(slot)) out.push({ rule, on, date, slot, target })
    }
    if (matches(rule, date) && !rule.exceptions.some((e) => e.on === date)) add(date, rule.target)
    for (const e of rule.exceptions) if (e.target && (e.move ?? e.on) === date) add(e.on, e.target)
  }
  return out
}
export function choices(db: DB, t: Target): Choice[] {
  const out: Choice[] = []
  if (t.kind === 'activity') return [{ name: t.name, code: 'a:' + t.name }]
  if (t.kind === 'rest') return []
  const programs = new Set(
    db.programs.filter((p) => t.kind === 'category' && p.category === t.ref).map((p) => p.id),
  )
  for (const w of db.workouts) {
    if (!w.exercises.length) continue
    const include =
      t.kind === 'category'
        ? w.category === t.ref || w.programs.some((p) => programs.has(p))
        : t.kind === 'program'
          ? w.programs.includes(t.ref)
          : t.kind === 'mix'
            ? t.workouts.includes(w.id)
            : w.id === t.ref
    if (include) out.push({ name: w.name, code: 'w:' + w.id, workout: w })
  }
  if (t.kind === 'mix') for (const a of t.activities) out.push({ code: 'a:' + a, name: a })
  return out
}
export function selected(db: DB, item: Occurrence, options: Choice[]): Choice | undefined {
  const code = item.rule.picks.find((p) => p.on === item.on)?.code
  const picked = options.find((c) => c.code === code)
  if (picked || !options.length) return picked
  if (!('method' in item.target)) return options[0]
  if (item.target.method === 'manual') return
  if (item.target.method === 'random') {
    // The random rule UUID seeds a stable suggestion while browsing this day.
    let hash = 2166136261
    for (const ch of item.slot) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619)
    return options[(hash >>> 0) % options.length]
  }
  function last(c: Choice) {
    let rank = ''
    db.sessions.forEach((s, i) => {
      if (s.day > item.date) return
      const same = c.workout
        ? s.workoutId
          ? s.workoutId === c.workout.id
          : s.exercises.length && s.name === c.name
        : !s.exercises.length && s.name === c.name
      const stamp = s.day + '-' + String(i).padStart(10, '0')
      if (same && stamp > rank) rank = stamp
    })
    return rank
  }
  return options.map((c) => ({ c, last: last(c) })).sort((a, b) => a.last.localeCompare(b.last))[0].c
}
export function override(item: Occurrence, target?: Target, date = item.date): Rule {
  const { rule, on } = item
  return {
    ...rule,
    exceptions: [...rule.exceptions.filter((e) => e.on !== on), { on, move: date, target }],
    picks: rule.picks.filter((p) => p.on !== on),
  }
}
export function validTarget(db: DB, t: Target) {
  switch (t.kind) {
    case 'category':
      return db.categories.some((c) => c.id === t.ref)
    case 'program':
      return db.programs.some((p) => p.id === t.ref)
    case 'workout':
      return db.workouts.some((w) => w.id === t.ref)
    case 'mix':
      return (
        t.workouts.length + t.activities.length > 0 &&
        t.workouts.every((k) => db.workouts.some((w) => w.id === k))
      )
    default:
      return true
  }
}
export function unlink(db: DB, kind: 'workout' | 'category' | 'program', key: string): Rule[] {
  function clean(t?: Target): Target | undefined {
    if (t?.kind === kind && t.ref === key) return
    if (kind === 'workout' && t?.kind === 'mix') {
      const workouts = t.workouts.filter((k) => k !== key)
      if (!workouts.length && !t.activities.length) return
      return { ...t, workouts }
    }
    return t
  }
  return db.schedule.flatMap((r) => {
    const target = clean(r.target)
    if (!target) return []
    return [{ ...r, target, exceptions: r.exceptions.map((e) => ({ ...e, target: clean(e.target) })) }]
  })
}
// Look ahead at most one interval for each skipped occurrence.
export function nextDate(db: DB, r: Rule, today: string) {
  const used = new Set(db.sessions.map((s) => s.slot))
  let moved = r.exceptions
    .filter((e) => e.target && !used.has(r.id + ':' + e.on))
    .map((e) => e.move ?? e.on)
    .filter((d) => d >= today && (r.repeat === 'once' || !db.pausedDays.includes(d)))
    .sort()[0]
  const start = r.day > today ? r.day : today
  const blocked = new Set(r.exceptions.map((e) => e.on))
  if (r.repeat !== 'once') for (const d of db.pausedDays) if (d >= start) blocked.add(d)
  const end =
    r.repeat === 'once'
      ? 0
      : (blocked.size + db.sessions.filter((s) => s.slot?.startsWith(r.id + ':')).length + 1) *
        r.every *
        (r.repeat === 'monthly' ? 31 : r.repeat === 'weekly' ? 7 : 1)
  for (let i = 0; i <= end; i++) {
    const date = new Date((days(start) + i) * 86400000).toISOString().slice(0, 10)
    if ((moved && moved <= date) || (r.until && r.until < date)) break
    if (matches(r, date) && !blocked.has(date) && !used.has(r.id + ':' + date)) return date
  }
  return moved
}
// A direct start from the library counts towards at most one plan.
// Prefer an explicit assignment. Avoid guessing between overlapping pools.
export function matchSlot(db: DB, date: string, code: string) {
  const entries = occurrences(db, date, date)
  let possible: string | undefined
  let count = 0
  for (const entry of entries) {
    const options = choices(db, entry.target)
    if (!options.some((c) => c.code === code)) continue
    if (!('method' in entry.target)) return entry.slot
    const picked = entry.rule.picks.find((p) => p.on === entry.on)
    if (picked) {
      if (picked.code === code) return entry.slot
      continue
    }
    possible = entry.slot
    count++
  }
  return count === 1 ? possible : undefined
}
