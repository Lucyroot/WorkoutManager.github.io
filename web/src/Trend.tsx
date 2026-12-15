import { useState } from 'react'
import { useApp, fmt, num } from './ui'
import { type Point } from './analytics'
export function Trend({ data, title, unit }: { data: Point[]; title: string; unit: string }) {
  const { db, t } = useApp()
  const [selected, pick] = useState<number>()
  if (!data.length) return null
  const i = selected === undefined ? data.length - 1 : Math.min(data.length - 1, selected)
  const point = data[i]
  const times = data.map((p) => Date.parse(p.day))
  const span = times.at(-1)! - times[0]
  const lo = Math.min(...data.map((p) => p.value)),
    hi = Math.max(...data.map((p) => p.value))
  const x = (j: number) =>
    5 + 290 * (span ? (times[j] - times[0]) / span : j / Math.max(1, data.length - 1))
  const y = (v: number) => (hi === lo ? 48 : 86 - (76 * (v - lo)) / (hi - lo))
  const date = (day: string) => fmt(day, db.profile.lang, { dateStyle: 'medium' })
  return (
    <div className="plot">
      <div className="row wrap">
        <strong>{title}</strong>
        <small>{date(point.day)}</small>
      </div>
      <div className="row wrap">
        <b>
          {num(point.value)} {unit}
        </b>
        {i > 0 && (
          <small>
            Δ {num(point.value - data[0].value)} {unit}
          </small>
        )}
      </div>
      {data.length > 1 && (
        <>
          <svg aria-hidden viewBox="0 0 300 96" preserveAspectRatio="none">
            {[10, 48, 86].map((y) => (
              <path key={y} d={'M0 ' + y + 'h300'} stroke="var(--line)" strokeDasharray="3 4" />
            ))}
            <polyline
              points={data.map((p, j) => x(j) + ',' + y(p.value)).join(' ')}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={2.5}
              vectorEffect="non-scaling-stroke"
            />
            <circle cx={x(i)} cy={y(point.value)} r="4" fill="var(--accent)" />
          </svg>
          <input
            type="range"
            min={0}
            max={data.length - 1}
            aria-label={t('Esplora ', 'Explore ') + title}
            aria-valuetext={date(point.day) + ' · ' + num(point.value) + ' ' + unit}
            value={i}
            onChange={(ev) => pick(+ev.target.value)}
          />
          <div className="row">
            <small>{date(data[0].day)}</small>
            <small>{date(data.at(-1)!.day)}</small>
          </div>
        </>
      )}
    </div>
  )
}
