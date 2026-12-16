import { test } from 'node:test'
import assert from 'node:assert/strict'
import { empty, legacy, parseBackup, translator } from '../web/src/model'
import { movements, template, matchesMovement, categories } from '../web/src/movements'
import { weightOn, work, expenditure } from '../web/src/activeEnergy'

const it = translator('it'),
  en = translator('en')
const squat = template(
  movements.find((m) => m.key === 'squat')!,
  it,
)

test('offline exercise templates have unique stable identities, valid defaults and bilingual search', () => {
  assert.ok(movements.length >= 100)
  assert.equal(new Set(movements.map((m) => m.key)).size, movements.length)
  assert.deepEqual(new Set(movements.flatMap((m) => m.groups)), new Set(Object.keys(categories)))
  const exercises = movements.map((m) => {
    const a = template(m, it),
      b = template(m, en)
    assert.equal(a.movement, b.movement)
    assert.ok(a.name && b.name && matchesMovement(m, a.name) && matchesMovement(m, b.name))
    if (m.groups.includes('physio') || m.groups.includes('rehab'))
      assert.ok(!a.met && !a.exerciseTime && !a.reps)
    if (a.met) assert.ok(a.exerciseTime || (a.reps && a.secondsPerRep))
    return a
  })
  assert.equal(legacy([{ name: 'test', exercises }])[0].exercises.length, exercises.length)
  const cobra = movements.find((m) => m.key === 'cobra')!
  assert.ok(matchesMovement(cobra, 'yoga apertura petto') && matchesMovement(cobra, 'CHEST opening'))
  assert.ok(movements.some((m) => matchesMovement(m, 'mobilita caviglia')))
})

test('calories use the last weight on or before that date, not the weight on the bar', () => {
  const db = empty('it')
  db.measurements = [
    { id: 'later', day: '2026-03-03', kg: 90, waist: 0 },
    { id: 'before', day: '2026-03-01', kg: 70, waist: 0 },
  ]
  assert.equal(weightOn(db, '2026-02-28'), undefined)
  assert.equal(weightOn(db, '2026-03-02'), 70)
  assert.equal(weightOn(db, '2026-03-03'), 90)
  assert.equal(work(squat), undefined)
  assert.equal(work({ ...squat, secondsPerRep: undefined }, 70), undefined)
  const a = work({ ...squat, kg: 100, restTime: 60, preparationTime: 40 }, 70)!
  assert.equal(a.seconds, 90)
  assert.equal(a.inferred, true)
  assert.equal(a.kcal, 3.675)
  assert.equal(work(squat, 70)?.kcal, a.kcal)
})
test('actual sets override planned cycles and timed work overrides reps without double counting', () => {
  const sets = [
    { kg: 5, reps: 9, seconds: 0 },
    { kg: 6, reps: 10, seconds: 40 },
  ]
  assert.equal(work({ ...squat, sets }, 70)?.seconds, 67)
  assert.equal(work({ ...squat, exerciseTime: 30, cycles: 2 }, 70)?.seconds, 60)
  assert.equal(work({ ...squat, exerciseTime: 30, cycles: 2 }, 70)?.inferred, false)
  assert.equal(work({ ...squat, sets: [{ kg: 0, reps: 0, seconds: 0 }] }, 70), undefined)
})
test('totals flag partial coverage and suppress impossible active time', () => {
  const items = [squat, { ...squat, met: undefined }]
  const summary = expenditure(items, 70, 2000)
  assert.equal(summary.count, 1)
  assert.equal(summary.seconds, 90)
  assert.equal(summary.kcal, 3.675)
  assert.equal(expenditure(items, 70, 10).conflict, true)
  assert.equal(expenditure(items, 70, 10).kcal, undefined)
  assert.equal(expenditure(items, undefined).kcal, undefined)
})
test('legacy exercises require no energy fields, backup validates optional MET and cadence', () => {
  const db = empty('it')
  const { met, secondsPerRep, ...old } = squat
  db.library = [
    { id: 'old', exercise: old },
    { id: 'new', exercise: squat },
  ]
  assert.deepEqual(parseBackup(db), db)
  for (const invalid of [{ met: 0 }, { met: 31 }, { secondsPerRep: -1 }, { secondsPerRep: 121 }])
    assert.throws(() =>
      parseBackup({ ...db, library: [{ id: 'bad', exercise: { ...squat, ...invalid } }] }),
    )
})
