import { useState } from 'react'
import { Check, Play, Plus, Search, BookmarkPlus } from 'lucide-react'
import {
  categories,
  categoryName,
  matchesMovement,
  movements,
  template,
  type Category,
  type Movement,
} from './movements'
import { id, type Exercise } from './model'
import { quickLabel } from './quick'
import { useApp } from './ui'
import { ExerciseCost } from './Expenditure'

export type Selection = {
  select?: (e: Exercise) => void
  addMany?: (items: Exercise[]) => void
  capacity?: number
}
export function MovementPicker({
  select,
  addMany,
  chosen,
  pick,
  capacity = 500,
  close,
  edit,
}: Selection & {
  chosen: Movement[]
  pick: (items: Movement[]) => void
  close: () => void
  edit: (exercise: Exercise) => void
}) {
  const { t, run, db } = useApp()
  const [group, filter] = useState<Category | ''>('')
  const [query, search] = useState('')
  const [limit, more] = useState(12)
  const results = movements.filter(
    (m) => (!group || m.groups.includes(group)) && matchesMovement(m, query),
  )
  const ready = chosen.length > 0
  function choose(m: Movement) {
    if (addMany) {
      if (chosen.includes(m)) pick(chosen.filter((x) => x !== m))
      else if (chosen.length < capacity) pick([...chosen, m])
      return
    }
    const e = template(m, t)
    if (select) return select(e)
    close()
    run({ workout: { id: id(), name: e.name, exercises: [e], category: null, programs: [] } })
  }
  return (
    <>
      <div className="movementFilters">
        <label>
          <Search />
          <input
            type="search"
            aria-label={t('Cerca nel catalogo', 'Search catalog')}
            placeholder={t('Nome o obiettivo · IT / EN', 'Name or focus · IT / EN')}
            value={query}
            onChange={(ev) => {
              search(ev.target.value)
              more(12)
            }}
          />
        </label>
        <select
          aria-label={t('Categoria esercizi', 'Exercise category')}
          value={group}
          onChange={(ev) => {
            filter(ev.target.value as Category | '')
            more(12)
          }}
        >
          <option value="">{t('Tutti gli sport e le categorie', 'All sports and categories')}</option>
          {(Object.keys(categories) as Category[]).map((key) => (
            <option key={key} value={key}>
              {categoryName(key, t)}
            </option>
          ))}
        </select>
      </div>
      <div className="row">
        <small aria-live="polite">
          {results.length} {t('risultati', 'results')}
        </small>
        {(query || group) && (
          <button
            className="link"
            onClick={() => {
              search('')
              filter('')
              more(12)
            }}
          >
            {t('Azzera filtri', 'Reset filters')}
          </button>
        )}
      </div>
      {!results.length && (
        <small>
          {t(
            'Prova un altro nome o crea un esercizio personale.',
            'Try another name or create a personal exercise.',
          )}
        </small>
      )}
      <div className="movementList">
        {results.slice(0, limit).map((m) => {
          const e = template(m, t)
          const other = db.profile.lang === 'it' ? m.en : m.it
          const checked = chosen.includes(m)
          const clinical = m.groups.includes('rehab')
          return (
            <div key={m.key} className="movementItem">
              <button
                className="movementPick"
                aria-pressed={addMany ? checked : undefined}
                disabled={!!addMany && !checked && chosen.length >= capacity}
                onClick={() => choose(m)}
              >
                <span>
                  <strong>{e.name}</strong>
                  {other !== e.name && <small>{other}</small>}
                  <small>
                    {e.focus} · {quickLabel(e).slice(e.name.length).trim() || t('Libero', 'Freeform')}
                  </small>
                  <ExerciseCost item={e} />
                  {clinical && (
                    <small>
                      {t(
                        'Solo per registrare il piano concordato con il professionista.',
                        'For tracking a clinician-approved plan only.',
                      )}
                    </small>
                  )}
                </span>
                {checked ? <b>{chosen.indexOf(m) + 1}</b> : select || addMany ? <Plus /> : <Play />}
              </button>
              {!select && !addMany && (
                <button
                  className="icon"
                  aria-label={t('Salva in libreria ', 'Save to library ') + e.name}
                  title={t('Salva in libreria', 'Save to library')}
                  onClick={() => edit(e)}
                >
                  <BookmarkPlus />
                </button>
              )}
            </div>
          )
        })}
      </div>
      {limit < results.length && (
        <button onClick={() => more(limit + 20)}>{t('Mostra altri', 'Show more')}</button>
      )}
      {addMany && (
        <div className="movementBasket">
          {ready && (
            <div className="row">
              <small>{chosen.map((m) => t(m.it, m.en)).join(' · ')}</small>
              <button className="link" onClick={() => pick([])}>
                {t('Svuota', 'Clear')}
              </button>
            </div>
          )}
          {chosen.length === capacity && (
            <small>{t('Limite della scheda raggiunto', 'Workout limit reached')}</small>
          )}
          <button
            className="primary full"
            disabled={!ready}
            onClick={() => addMany(chosen.map((m) => template(m, t)))}
          >
            <Check />
            {ready
              ? t('Aggiungi alla scheda', 'Add to workout') + ' (' + chosen.length + ')'
              : t('Seleziona gli esercizi', 'Select exercises')}
          </button>
        </div>
      )}
    </>
  )
}
