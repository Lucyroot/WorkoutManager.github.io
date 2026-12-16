import { test } from 'node:test'
import assert from 'node:assert/strict'
import { empty, parseBackup, shift, type Habit } from '../web/src/model'
import {
  configure,
  confirmMeals,
  dueMeals,
  estimates,
  everyDay,
  habitFor,
  learnMeal,
  learnSport,
  localMeal,
  replaceLogs,
  setMark,
  weeklyHabit,
} from '../web/src/habits'

const today = '2026-03-23'
const item = { name: 'Pane', grams: 50, values: { kcal: 240, p: 9, c: 43, f: 3 } }
const h: Habit = { id: 'daily', meal: 'lunch', mode: 'auto', items: [item], weekdays: everyDay }

test('local time defaults include both snack breaks and overnight', () => {
  assert.deepEqual([0, 5, 10, 11, 12, 15, 16, 18, 19, 22, 23].map(localMeal), [
    'snack',
    'breakfast',
    'breakfast',
    'snack',
    'lunch',
    'lunch',
    'snack',
    'snack',
    'dinner',
    'dinner',
    'snack',
  ])
})
test('old backups have no enabled habits and duplicate or empty estimates are rejected', () => {
  const db = empty('it')
  assert.deepEqual(
    parseBackup({ ...db, mealHabits: undefined, mealMarks: undefined, ignoredHabits: undefined }),
    db,
  )
  assert.throws(() => parseBackup({ ...db, mealHabits: [h, { ...h, id: 'other' }] }))
  const mark = { day: today, meal: h.meal, state: 'auto', items: h.items }
  assert.throws(() => parseBackup({ ...db, mealMarks: [mark, mark] }))
  assert.throws(() => parseBackup({ ...db, mealMarks: [{ ...mark, items: [] }] }))
})
test('only chosen weekdays change when saving another habit', () => {
  const db = empty('it')
  db.mealHabits = [h]
  db.mealMarks = dueMeals(db, today, 13)
  Object.assign(db, configure(db, { ...h, id: 'monday', weekdays: [0], mode: 'assisted' }, today))
  assert.equal(habitFor(db, today, h.meal)?.mode, 'assisted')
  assert.equal(habitFor(db, shift(today, 1), h.meal)?.mode, 'auto')
  assert.deepEqual(db.mealMarks, [])
  assert.deepEqual(dueMeals(db, today, 22), [])
  assert.deepEqual(parseBackup(db), db)
})
test('one estimate for today only, never for a skipped, deleted or manually recorded meal', () => {
  const db = empty('it')
  db.mealHabits = [h, { ...h, id: 'b', meal: 'breakfast', mode: 'manual' }]
  assert.deepEqual(dueMeals(db, today, 11), [])
  db.mealMarks = dueMeals(db, today, 12)
  assert.equal(estimates(db, today).length, 1)
  assert.deepEqual(dueMeals(db, today, 13), [])
  assert.deepEqual(db.logs, [])
  assert.deepEqual(
    dueMeals(db, shift(today, 35), 19).map((x) => x.day),
    [shift(today, 35)],
  )
  db.mealMarks = setMark(db, today, h.meal, 'skipped')
  assert.deepEqual(dueMeals(db, today, 19), [])
  db.mealMarks = setMark(db, today, h.meal)
  db.mealMarks = dueMeals(db, today, 13)
  const entry = { ...item, id: 'l', day: today, meal: h.meal }
  Object.assign(db, replaceLogs(db, [entry], [entry]))
  assert.deepEqual(db.mealMarks, [])
  assert.deepEqual(dueMeals(db, today, 19), [])
  Object.assign(db, replaceLogs(db, [], [entry]))
  assert.deepEqual(dueMeals(db, today, 19), [])
})
test('bulk confirmation replaces estimates once and protects existing logs', () => {
  const db = empty('it')
  db.mealHabits = [h]
  db.mealMarks = dueMeals(db, today, 19)
  const groups = [h, { ...h, meal: 'dinner' as const }]
  Object.assign(db, confirmMeals(db, today, groups, 'first'))
  Object.assign(db, confirmMeals(db, today, groups, 'second'))
  assert.deepEqual(
    db.logs.map((l) => l.batch),
    ['first', 'first'],
  )
  assert.deepEqual(db.mealMarks, [])
  assert.deepEqual(parseBackup(db), db)
})
test('suggestions count distinct dates and prefer stronger weekday patterns, never estimates', () => {
  const db = empty('it')
  for (let i = 1; i <= 4; i++) {
    const day = shift(today, -7 * i)
    db.mealMarks.push({ day: shift(day, 1), meal: h.meal, items: h.items, state: 'auto' })
    if (i === 4) assert.equal(learnMeal(db, h.meal, today), undefined)
    Object.assign(db, confirmMeals(db, day, [h], 'batch'))
  }
  assert.equal(learnMeal(db, h.meal, today)?.total, 4)
  Object.assign(
    db,
    confirmMeals(db, shift(today, -1), [{ ...h, items: [{ ...item, grams: 80 }] }], 'batch'),
  )
  const idea = learnMeal(db, h.meal, today)!
  assert.equal(idea.sameWeekday, true)
  assert.equal(idea.count, 4)
  db.ignoredHabits.push(idea.code)
  assert.equal(learnMeal(db, h.meal, today), undefined)
})
test('weekly sport suggestions never create sessions or duplicate a routine', () => {
  const db = empty('it')
  for (let i = 1; i <= 4; i++)
    db.sessions.push({
      id: 's' + i,
      day: shift(today, -7 * i),
      seconds: 3600,
      name: 'Arrampicata',
      exercises: [],
      km: 0,
      notes: '',
    })
  const idea = learnSport(db, today)!
  assert.deepEqual(idea.target, { kind: 'activity', name: 'Arrampicata' })
  db.schedule.push(weeklyHabit(idea.target, today))
  assert.equal(db.schedule[0].day, shift(today, 7))
  assert.equal(learnSport(db, today), undefined)
  assert.equal(db.sessions.length, 4)
  assert.deepEqual(parseBackup(db), db)
})
