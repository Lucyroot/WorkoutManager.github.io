import { Check } from 'lucide-react'
import { useApp } from './ui'
import { id, type Workout } from './model'
import { matchSlot } from './planning'
export function Done({
  workout,
  slot,
  activity,
  hero = false,
}: {
  workout?: Workout
  slot?: string
  activity?: string
  hero?: boolean
}) {
  const { db, t, update, today, notify } = useApp()
  const name = workout?.name ?? activity
  if (!name) return null
  return (
    <button
      className={hero ? 'glass' : 'doneNow'}
      title={name}
      onClick={() => {
        const linked = slot ?? (workout ? matchSlot(db, today, 'w:' + workout.id) : undefined)
        if (linked && db.sessions.some((s) => s.slot === linked)) return
        update({
          sessions: [
            ...db.sessions,
            {
              id: id(),
              day: today,
              slot: linked,
              workoutId: workout?.id,
              name,
              seconds: 0,
              km: 0,
              notes: '',
              exercises: workout?.exercises ?? [],
              markedDone: true,
            },
          ],
        })
        notify(
          t('Registrato. Puoi correggere le serie nell’agenda.', 'Logged. Edit sets in your agenda.'),
        )
      }}
    >
      <Check />
      {t('Fatto', 'Done')}
    </button>
  )
}
