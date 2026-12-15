import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  ageAt,
  rolling,
  forecast,
  stats,
  results,
  identify,
  performances,
  comparable,
  recovery,
} from '../web/src/analytics'
import { parseBackup, empty, shift, available, type Session } from '../web/src/model'
import { parseQuickExercise } from '../web/src/quick'
const day = '2026-03-30'
const squat = parseQuickExercise('Squat 3x10 40kg')!
const session: Session = { id: 'a', day, seconds: 0, km: 0, notes: '', name: 'A', exercises: [squat] }
test('date-aware averages, birthdays and irregular intervals', () => {
  assert.equal(ageAt('2000-03-31', day), 25)
  assert.equal(ageAt('2000-03-30', day), 26)
  assert.deepEqual(
    rolling([7, 6, 0].map((n, i) => ({ day: shift(day, -n), value: 70 + i }))).map((p) => p.value),
    [70, 70.5, 71.5],
  )
})
test('conservative forecasts require distinct dates, recent data and consistent progress', () => {
  const points = Array.from({ length: 5 }, (_, i) => ({
    day: shift(day, (i - 4) * 7),
    value: 80 - i * 0.5,
  }))
  const f = forecast(points, day, 'body')!
  assert.equal(f.delta, -0.5)
  assert.equal((f.low + f.high) / 2, 76)
  assert.equal(forecast([...points.slice(1), points[4]], day, 'load'), undefined)
  assert.equal(forecast(points, shift(day, 15), 'body'), undefined)
  assert.equal(forecast([...points, { day, value: 150 }], day, 'body'), undefined)
  assert.equal(
    forecast(
      points.map((p) => ({ ...p, day: shift(day, -2) })),
      day,
      'body',
    ),
    undefined,
  )
})
test('per-set work, history after rename and like-for-like load', () => {
  const db = empty('it')
  db.sessions = [session]
  const movement = identify(db, ' squat ')
  const sets = [
    { kg: 45, reps: 10, seconds: 0, effort: 8 },
    { kg: 50, reps: 6, seconds: 0 },
  ]
  db.sessions.push({
    ...session,
    id: 'b',
    exercises: [{ ...squat, name: 'Back squat', movement, sets }],
  })
  const group = performances(parseBackup(db).sessions).get(movement)!
  assert.equal(group.name, 'Back squat')
  assert.equal(stats(results(squat)).volume, 1200)
  assert.equal(stats(group.rows[1].sets).volume, 750)
  assert.deepEqual(
    comparable(group.rows, 10).map((p) => p.value),
    [40, 45],
  )
  assert.equal(stats([{ kg: 90, seconds: 30, reps: 5 }]).max, 0)
  assert.equal(stats([{ kg: 90, seconds: 0, reps: 5 }]).max, 105)
  assert.throws(() => parseBackup({ ...db, sessions: [{ ...session, energy: 11 }] }))
})
test('recovery requires consecutive dates, rising ratings and matching muscles', () => {
  const history = [1, 2, 3].map((n) => ({
    ...session,
    day: shift(day, n),
    muscles: n === 1 ? 'Petto, GAMBE' : 'gambe',
    fatigue: n,
  }))
  assert.deepEqual(recovery(history), ['gambe'])
  history[2].day = shift(day, 4)
  assert.deepEqual(recovery(history), [])
  for (const key of ['body', 'performance', 'foodInsights', 'forecasts', 'reports', 'recovery'] as const)
    assert.ok(available(key, 'free'))
})
test('combining repeated movements never mutates the saved sets', () => {
  const e = { ...squat, sets: [{ kg: 45, reps: 9, seconds: 0 }] }
  const history = [{ ...session, exercises: [e, e] }]
  for (let i = 0; i < 2; i++) assert.equal([...performances(history).values()][0].rows[0].sets.length, 2)
  assert.equal(e.sets.length, 1)
})
