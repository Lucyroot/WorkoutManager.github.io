import { openDB } from 'idb'
import { empty, id, legacy, parseBackup, type DB } from './model'
const store = 'snapshots'
const connection = openDB('workout-manager-v2', 1, {
  upgrade(db) {
    db.createObjectStore(store)
  },
})
export type Snapshot = { rev: string; data: DB }
export class MigrationError extends Error {}
export async function load(recover = false) {
  const db = await connection
  const tx = db.transaction(store, 'readwrite')
  let state: Snapshot | undefined = await tx.store.get('current')
  if (!state) {
    const data = empty(navigator.language.startsWith('it') ? 'it' : 'en')
    const old = localStorage.getItem('workouts')
    // Leave the original intact. Never mark a failed migration as complete.
    if (old) {
      try {
        data.workouts = legacy(JSON.parse(old))
      } catch {
        if (!recover) throw new MigrationError()
        let rows: unknown = []
        try {
          rows = JSON.parse(old)
        } catch {}
        if (Array.isArray(rows)) {
          data.workouts = rows.flatMap((row) => {
            try {
              return legacy([row])
            } catch {
              return []
            }
          })
        }
      }
    }
    state = { rev: id(), data }
    await tx.store.add(state, 'current')
  }
  await tx.done

  return { ...state, data: parseBackup(state.data) }
}
export async function save(next: Snapshot, expected: string) {
  const db = await connection
  const data = parseBackup(next.data)
  const tx = db.transaction(store, 'readwrite')
  const current: Snapshot = await tx.store.get('current')
  if (current.rev !== expected) throw Error('Conflict')
  const write = tx.store.put({ ...next, data }, 'current')
  tx.commit?.()
  await Promise.all([write, tx.done])
}
export function download(data: unknown, name = 'workout-manager.json') {
  const url = URL.createObjectURL(
    data instanceof Blob
      ? data
      : new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
