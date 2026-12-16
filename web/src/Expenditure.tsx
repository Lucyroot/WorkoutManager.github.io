import { Flame } from 'lucide-react'
import type { Session } from './model'
import { expenditure, weightOn, work } from './activeEnergy'
import { useApp, num } from './ui'
type Item = Session['exercises'][number]
export const kcalLabel = (n: number) => (n < 1 && n > 0 ? '<1' : '≈ ' + Math.round(n)) + ' kcal'
export function ExerciseCost({ item, day }: { item: Item; day?: string }) {
  const { db, t, today } = useApp()
  const row = work(item, weightOn(db, day ?? today))
  if (!item.met) return null
  return (
    <small className="workCost">
      {row && <span>{kcalLabel(row.kcal)} · </span>}
      {num(item.met)} MET
      {item.secondsPerRep &&
        !item.exerciseTime &&
        ' · ' + num(item.secondsPerRep) + t(' s/rip.', ' s/rep')}
    </small>
  )
}
export function Expenditure({
  items,
  day,
  elapsed,
  breakdown = false,
}: {
  items: Item[]
  day?: string
  elapsed?: number
  breakdown?: boolean
}) {
  const { db, t, today } = useApp()
  if (!items.length || !items.some((i) => i.met)) return null
  const kg = weightOn(db, day ?? today)
  const { rows, count, kcal, conflict, seconds } = expenditure(items, kg, elapsed)
  if (!kg)
    return (
      <small>
        {t(
          'Per stimare le kcal, registra il peso in Progressi → Corpo entro la data della sessione.',
          'To estimate kcal, log your weight in Progress → Body on or before the session date.',
        )}
      </small>
    )
  if (conflict)
    return (
      <small>
        {t(
          'Stima sospesa. Il tempo attivo supera la durata registrata. Verifica le serie e la durata.',
          'Estimate unavailable. Active time exceeds the recorded duration. Check sets and duration.',
        )}
      </small>
    )
  if (kcal === undefined)
    return (
      <small>
        {t(
          'Per la stima serve la durata o il ritmo delle ripetizioni.',
          'Estimates need duration or rep tempo.',
        )}
      </small>
    )
  return (
    <details className="expenditure">
      <summary>
        <Flame />
        {t('Calorie attive', 'Active energy')} · {kcalLabel(kcal)}
        {count < items.length && (
          <small>
            {t('Stima parziale', 'Partial estimate')} · {count}/{items.length}
          </small>
        )}
      </summary>
      <small>
        {num(kg)} kg · {num(seconds / 60)} min {t('attivi', 'active')}
      </small>
      {breakdown &&
        items.map((e, i) => (
          <div className="line" key={i}>
            <strong>{e.name}</strong>
            {rows[i] ? (
              <ExerciseCost item={e} day={day} />
            ) : (
              <small>{t('Stima non disponibile', 'Estimate unavailable')}</small>
            )}
          </div>
        ))}
      <small>
        {t(
          'Stima orientativa per adulti, al netto del riposo. Usiamo il peso e i MET del tipo di attività. Per le ripetizioni il tempo attivo deriva dal ritmo impostato. Preparazione, recuperi e carico esterno sono esclusi.',
          'Approximate adult estimate above rest. Based on body weight and activity METs. Reps use the configured tempo. Excludes preparation, rests and external load.',
        )}
      </small>
      <small>
        {t('Riferimento', 'Reference')} ·{' '}
        <a target="_blank" rel="noreferrer" href="https://pacompendium.com/">
          2024 Adult Compendium
        </a>
      </small>
    </details>
  )
}
