import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseQuickExercise } from '../web/src/quick'
test('quick sets accept different separators, decimal loads and free exercise names', () => {
  const e = parseQuickExercise(' Squat bulgaro 3 x 10 22,5 kg ')
  assert.equal(e?.kg, 22.5)
  assert.equal(e?.name, 'Squat bulgaro')
  assert.deepEqual(e, parseQuickExercise('Squat bulgaro 3×10 22.5kg'))
  assert.deepEqual(e, parseQuickExercise('Squat bulgaro 3X10 22.5kg'))
  assert.equal(parseQuickExercise('Apertura petto')?.reps, 0)
  for (const s of [
    '',
    '3x10',
    'Squat 3x',
    'Squat 1x0',
    'Squat 1000x10',
    'Squat 2x10001',
    'Squat 3x10 -1kg',
  ])
    assert.equal(parseQuickExercise(s), undefined)
})
