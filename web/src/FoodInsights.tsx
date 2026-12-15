import { useState } from 'react'
import { sum, nutrients, type DB, type Session } from './model'
import { average } from './analytics'
import { num, useApp, useLabels } from './ui'
import { Trend } from './Trend'
export function dailyFood(logs: DB['logs']) {
  const dates = new Map<string, DB['logs']>()
  for (const l of logs) {
    if (!dates.has(l.day)) dates.set(l.day, [])
    dates.get(l.day)!.push(l)
  }
  return [...dates]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, items]) => ({ day, ...sum(items) }))
}
export function FoodInsights({
  food,
  water,
  sessions,
  compact = false,
}: {
  food: ReturnType<typeof dailyFood>
  water: { day: string; value: number }[]
  sessions: Session[]
  compact?: boolean
}) {
  const { db, t } = useApp()
  const p = db.profile
  const labels = useLabels()
  const [metric, set] = useState<(typeof nutrients)[number]>('kcal')
  const days = new Set(sessions.map((s) => s.day))
  const intake = average(water.map((w) => w.value))
  const weights = [...db.measurements].sort((a, b) => a.day.localeCompare(b.day))
  let index = -1
  const ratios = food.flatMap((f) => {
    while (index + 1 < weights.length && weights[index + 1].day <= f.day) index++
    const kg = weights[index]?.kg
    return kg ? [f.p / kg] : []
  })
  return (
    <section className="card stack">
      <h2>{t('Diario alimentare', 'Food diary')}</h2>
      <small>
        {t(
          'Medie sui soli giorni registrati, anche se parziali. I giorni vuoti sono esclusi.',
          'Averages include logged days, even partial ones. Missing days are excluded.',
        )}
      </small>
      {food.length ? (
        <>
          <div className="row wrap">
            <h3>{num(average(food.map((f) => f.kcal)))} kcal</h3>
            <small>
              {food.length} {t('giorni con pasti', 'days with meals')}
            </small>
          </div>
          {!compact && (
            <>
              <label>
                {t('Nutriente', 'Nutrient')}
                <select value={metric} onChange={(e) => set(e.target.value as typeof metric)}>
                  {nutrients.map((k) => (
                    <option key={k} value={k}>
                      {labels[k]}
                    </option>
                  ))}
                </select>
              </label>
              <Trend
                key={metric}
                data={food.map((f) => ({ day: f.day, value: f[metric] }))}
                title={labels[metric]}
                unit={metric === 'kcal' ? 'kcal' : 'g'}
              />
              <h3>{t('Distribuzione dei macro', 'Macro breakdown')}</h3>
              <MacroSplit food={food} />
              <small>
                {t(
                  'Giorni in cui hai raggiunto o superato gli obiettivi attuali',
                  'Days reaching or exceeding current targets',
                )}
              </small>
              {nutrients.map((k) => (
                <div className="row line wrap" key={k}>
                  <strong>{labels[k]}</strong>
                  <span>
                    {num(average(food.map((f) => f[k])))} {k === 'kcal' ? 'kcal' : 'g'} ·{' '}
                    {p.goals[k]
                      ? food.filter((f) => f[k] >= p.goals[k]).length + ' / ' + food.length
                      : '—'}
                  </span>
                </div>
              ))}
              {!!ratios.length && (
                <p>
                  {t('Proteine medie', 'Mean protein')} · {num(average(ratios))} g/kg · {ratios.length}{' '}
                  {t('giorni con peso noto', 'days with known weight')}
                </p>
              )}
              {[true, false].map((active) => {
                const rows = food.filter((f) => days.has(f.day) === active)
                return rows.length ? (
                  <div key={String(active)} className="row wrap">
                    <span>
                      {active
                        ? t('Con allenamento', 'Workout logged')
                        : t('Senza allenamento registrato', 'No workout logged')}{' '}
                      ({rows.length})
                    </span>
                    <strong>{num(average(rows.map((f) => f.kcal)))} kcal</strong>
                  </div>
                ) : null
              })}
            </>
          )}
        </>
      ) : (
        <p>{t('Nessun pasto registrato.', 'No meals logged.')}</p>
      )}
      <h3 className="line">{t('Idratazione', 'Hydration')}</h3>
      {water.length ? (
        <>
          <p>
            {num(intake)} / {p.water} ml · {water.filter((w) => w.value >= p.water).length} /{' '}
            {water.length} {t('giorni a obiettivo', 'days meeting goal')}
          </p>
          {intake < p.water && (
            <small>
              {t(
                'La media registrata è sotto il tuo obiettivo. Verifica se hai annotato tutte le bevande.',
                'Recorded average below your target. Check whether all drinks were logged.',
              )}
            </small>
          )}
          {!compact && <Trend data={water} title={t('Acqua', 'Water')} unit="ml" />}
        </>
      ) : (
        <small>{t('Nessun dato sull’acqua.', 'No water logged.')}</small>
      )}
    </section>
  )
}

function MacroSplit({ food }: { food: ReturnType<typeof dailyFood> }) {
  const { t } = useApp()
  const labels = useLabels()
  const keys = ['p', 'c', 'f'] as const
  const calories = keys.map((k) => food.reduce((total, row) => total + row[k] * (k === 'f' ? 9 : 4), 0))
  const total = calories.reduce((a, b) => a + b, 0)
  if (!total) return <small>{t('Macro non disponibili', 'Macros unavailable')}</small>
  const colors = ['var(--accent)', 'var(--water)', 'var(--orange)']
  return (
    <>
      <div aria-hidden className="splitBar">
        {keys.map((k, i) => (
          <span key={k} style={{ width: (100 * calories[i]) / total + '%', background: colors[i] }} />
        ))}
      </div>
      <div className="row wrap">
        {keys.map((k, i) => (
          <small key={k}>
            {labels[k]} · {num((100 * calories[i]) / total)}%
          </small>
        ))}
      </div>
      <small>
        {t(
          'Quota energetica stimata sui tre macro (4, 4 e 9 kcal/g).',
          'Estimated share of energy from macros (4, 4 and 9 kcal/g).',
        )}
      </small>
    </>
  )
}
