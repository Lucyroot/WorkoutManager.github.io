import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { available, empty, legacy, maintenance, parseBackup, recipe, sum, week } from '../web/src/model'
import { next } from '../web/src/timer'
import { seal, openVault } from '../web/src/vault'
const old = [
  { name: 'a', exercises: [{ name: 'b', cycles: 2, preparationTime: 0, exerciseTime: 3, restTime: 1 }] },
]
test('workouts, JSON roundtrip and schema checks', () => {
  const db = empty('it')
  db.workouts = legacy(old)
  assert.equal(db.workouts[0].exercises[0].reps, 0)
  assert.deepEqual(parseBackup(JSON.parse(JSON.stringify(db))), db)
  assert.throws(() => legacy([{}]))
  assert.throws(() => parseBackup({ ...db, workouts: db.workouts.concat(db.workouts) }))
  assert.throws(() =>
    parseBackup({ ...db, schedule: [{ id: 'a', day: '2026-01-02', workout: 'foreign' }] }),
  )
})
test('cycles, skip zero phases, manual rep set and completion', () => {
  const e = legacy(old)[0].exercises[0]
  const list = [e, { ...e, cycles: 1, exerciseTime: 0, reps: 5, restTime: 0, preparationTime: 1 }]
  let pos = next(list)
  const order = []
  while (pos) {
    order.push([pos.index, pos.set, pos.stage])
    pos = next(list, pos)
  }
  assert.deepEqual(order, [
    [0, 1, 1],
    [0, 1, 2],
    [0, 2, 1],
    [0, 2, 2],
    [1, 1, 0],
    [1, 1, 1],
  ])
  assert.equal(next([]), undefined)
})
test('recipe yield and portion calculations', () => {
  const i = { name: 'ingredient', values: { kcal: 100, p: 10, c: 10, f: 2 }, grams: 200 }
  const values = recipe([i, { ...i, grams: 100 }], 150)
  assert.deepEqual(sum([{ ...i, grams: 50, values }]), i.values)
  assert.throws(() => recipe([], 0))
  assert.equal(maintenance(75, 180, 30, true, 1.2), 2076)
  assert.equal(maintenance(60, 165, 25, false, 1.55), 2085)
})
test('week boundaries, offline data and plans', () => {
  assert.equal(week('2026-01-01')[0], '2025-12-29')
  assert.equal(week('2026-03-29')[6], '2026-03-29')
  const foods = JSON.parse(readFileSync('web/public/foods.json', 'utf8'))
  assert.equal(foods.length, 7793)
  assert.equal(foods.find((f: [number]) => f[0] === 9040)[2], 89)
  for (const plan of ['free', 'pro'] as const) {
    for (const f of ['sport', 'nutrition', 'progress', 'sync'] as const) assert.ok(available(f, plan))
    assert.equal(available('ai', plan), false)
  }
})
test('vault requires the right passphrase and rejects corrupt data', async () => {
  const db = empty('it')
  db.profile.name = 'NOME PRIVATO'
  const secret = 'test passphrase'
  const blob = await seal(db, secret)
  assert.ok(!blob.includes(db.profile.name))
  assert.deepEqual(await openVault(blob, secret), db)
  await assert.rejects(openVault(blob, 'wrong password'))
  await assert.rejects(openVault(blob.slice(0, -8), secret))
})
test('previous backups default to an empty exercise library', () => {
  const { library, ...previous } = empty('it')
  assert.deepEqual(parseBackup(previous).library, [])
  const exercise = { ...legacy(old)[0].exercises[0], focus: 'Yoga' }
  const row = { exercise, id: 'one' }
  assert.deepEqual(parseBackup({ ...previous, library: [row] }).library, [row])
  assert.throws(() => parseBackup({ ...previous, library: [row, row] }))
})
