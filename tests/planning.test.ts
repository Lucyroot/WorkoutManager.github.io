import { test } from 'node:test'
import assert from 'node:assert/strict'
import { empty, parseBackup, sample, translator } from '../web/src/model'
import {
  matchSlot,
  choices,
  selected,
  occurrences,
  matches,
  override,
  single,
  nextDate,
  unlink,
  type Rule,
} from '../web/src/planning'

const tue = '2026-03-24'
const rest = single('rest', tue, { kind: 'rest' })
function fixture() {
  const db = empty('it')
  db.categories = [{ id: 'arms', name: 'Braccia' }]
  db.programs = [{ id: 'power', category: 'arms', name: 'Forza' }]
  const w = sample(translator('it'))
  db.workouts = [
    { ...w, name: 'A', id: 'a', category: 'arms' },
    { ...w, name: 'B', id: 'b', programs: ['power'] },
  ]
  return db
}
test('legacy schedules migrate to one-offs, never show as past sessions', () => {
  const db = parseBackup({ ...fixture(), schedule: [{ id: 'slot', day: tue, workout: 'a' }] })
  assert.equal(db.schedule[0].repeat, 'once')
  assert.equal(occurrences(db, tue, tue).length, 1)
  assert.equal(occurrences(db, tue, '2026-03-25').length, 0)
  assert.equal(db.sessions.length, 0)
  assert.deepEqual(parseBackup(JSON.parse(JSON.stringify(db))), db)
})
test('calendar recurrence uses local dates, calendar weeks, inclusive ends and short months', () => {
  const r: Rule = { ...rest, repeat: 'weekly', weekdays: [1, 3], until: '2026-04-07', every: 2 }
  assert.ok(matches(r, tue))
  assert.ok(matches(r, '2026-03-26'))
  assert.ok(!matches(r, '2026-03-31'))
  assert.ok(matches(r, '2026-04-07'))
  assert.ok(!matches(r, '2026-04-09'))
  assert.ok(matches({ ...r, every: 1 }, '2026-03-31'))
  assert.ok(matches({ ...rest, repeat: 'daily', every: 3 }, '2026-03-30'))
  const monthly: Rule = { ...rest, day: '2024-01-31', repeat: 'monthly' }
  assert.ok(matches(monthly, '2024-02-29'))
  assert.ok(matches(monthly, '2024-03-31'))
  assert.ok(matches(monthly, '2025-02-28'))
  assert.ok(!matches(monthly, '2025-03-28'))
})
test('editing, moving and skipping single dates keeps siblings independent', () => {
  const db = fixture()
  db.schedule = [
    { ...rest, repeat: 'weekly', weekdays: [1] },
    single('x', tue, { kind: 'activity', name: 'Bici' }),
  ]
  const first = occurrences(db, tue, tue)
  assert.equal(first.length, 2)
  db.schedule[0] = override(first[0], { kind: 'activity', name: 'Nuoto' }, '2026-03-25')
  assert.equal(occurrences(db, tue, tue).length, 1)
  assert.equal(nextDate(db, db.schedule[0], tue), '2026-03-25')
  const moved = occurrences(db, '2026-03-25', tue)[0]
  assert.equal(moved.slot, first[0].slot)
  db.schedule[0] = override(moved)
  assert.equal(nextDate(db, db.schedule[0], tue), '2026-03-31')
  assert.equal(occurrences(db, '2026-03-31', tue)[0].target.kind, 'rest')
})
test('program membership, manual picks, stable random and rotation using actual completions', () => {
  const db = fixture()
  const rule: Rule = {
    ...single('r', tue, { kind: 'category', ref: 'arms', method: 'rotation' }),
    repeat: 'daily',
  }
  db.schedule = [rule]
  const item = occurrences(db, tue, tue)[0]
  const options = choices(db, item.target)
  assert.equal(options.length, 2)
  assert.equal(choices(db, { kind: 'program', ref: 'power', method: 'manual' })[0].name, 'B')
  assert.equal(selected(db, item, options)?.name, 'A')
  db.sessions.push({
    id: 's',
    day: tue,
    slot: item.slot,
    workoutId: 'a',
    name: 'old name',
    km: 0,
    seconds: 10,
    exercises: db.workouts[0].exercises,
    notes: '',
  })
  assert.equal(occurrences(db, tue, tue).length, 0)
  const next = occurrences(db, '2026-03-25', tue)[0]
  assert.equal(selected(db, next, options)?.name, 'B')
  const mix = {
    ...next,
    target: {
      kind: 'mix',
      workouts: ['a'],
      activities: ['Yoga'],
      name: 'Options',
      method: 'random',
    } as const,
  }
  const random = { ...mix, target: { ...mix.target, workouts: ['a'], activities: ['Yoga'] } }
  const pool = choices(db, random.target)
  assert.equal(pool.length, 2)
  const draw = selected(db, random, pool)
  assert.ok(draw)
  assert.equal(draw, selected(db, random, pool))
  const manual = { ...random, target: { ...random.target, method: 'manual' as const } }
  assert.equal(selected(db, manual, pool), undefined)
  rule.picks.push({ on: manual.on, code: 'a:Yoga' })
  assert.equal(selected(db, manual, pool)?.name, 'Yoga')
  db.schedule = unlink(db, 'category', 'arms')
  assert.equal(db.schedule.length, 0)
  assert.equal(db.sessions.length, 1)
})

test('starting outside the agenda credits a unique matching plan and respects explicit picks', () => {
  const db = fixture()
  db.schedule = [single('one', tue, { kind: 'category', ref: 'arms', method: 'manual' })]
  assert.equal(matchSlot(db, tue, 'w:a'), 'one:' + tue)
  db.schedule.push(single('two', tue, { kind: 'category', ref: 'arms', method: 'manual' }))
  assert.equal(matchSlot(db, tue, 'w:b'), undefined)
  db.schedule[0].picks.push({ on: tue, code: 'w:a' })
  assert.equal(matchSlot(db, tue, 'w:b'), 'two:' + tue)
  assert.equal(matchSlot(db, tue, 'w:a'), 'one:' + tue)
})
test('paused dates hide recurring plans only, then resume automatically', () => {
  const db = fixture()
  const recurring: Rule = { ...rest, repeat: 'weekly', weekdays: [1] }
  db.schedule = [recurring, single('special', tue, { kind: 'activity', name: 'Bici' })]
  db.pausedDays = [tue]
  const saved = parseBackup(db)
  assert.equal(occurrences(saved, tue, tue).length, 1)
  assert.equal(nextDate(saved, recurring, tue), '2026-03-31')
  assert.equal(occurrences(saved, '2026-03-31', tue).length, 1)
  saved.pausedDays = []
  assert.equal(occurrences(saved, tue, tue).length, 2)
})
