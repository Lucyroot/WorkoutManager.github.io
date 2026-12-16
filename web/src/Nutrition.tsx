import { Habits, SaveMeal } from './Habits'
import { localMeal, ingredients, replaceLogs, habitFor, confirmMeals } from './habits'
import { useEffect, useState, useRef } from 'react'
import { Plus, ScanBarcode, Search, ChefHat, Pencil, BookOpen, ArrowLeft } from 'lucide-react'
import {
  id,
  meals,
  sum,
  nutrients,
  recipe,
  type Food,
  type Log,
  type Ingredient,
  type Macros,
} from './model'
import { catalog, lookup } from './catalog'
import { Field, NumberBox, Modal, Form, Title, Remove, n, num, val, useApp, useLabels } from './ui'
import { Energy, Water } from './Summary'

function Values({ v }: { v: Macros }) {
  const labels = useLabels()
  return (
    <small>
      {Math.round(v.kcal)} kcal ·{' '}
      {(['p', 'c', 'f'] as const).map((k) => labels[k].slice(0, 1) + ' ' + num(v[k]) + ' g').join(' · ')}
    </small>
  )
}

function Camera({ read }: { read: (s: string) => void }) {
  const { t } = useApp()
  const ref = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    let alive = true,
      stop: (() => void) | undefined
    async function start() {
      try {
        const { BrowserMultiFormatOneDReader } = await import('@zxing/browser')
        if (!alive) return
        const scan = new BrowserMultiFormatOneDReader()
        const controls = await scan.decodeFromConstraints(
          { video: { facingMode: { ideal: 'environment' } } },
          ref.current!,
          (result) => {
            if (alive && result && /^\d{8,14}$/.test(result.getText())) read(result.getText())
          },
        )
        stop = () => controls.stop()
        if (!alive) stop()
      } catch {
        if (alive) setError(true)
      }
    }
    void start()
    return () => {
      alive = false
      stop?.()
    }
  }, [])
  return error ? (
    <small>
      {t('Fotocamera non disponibile. Digita il codice.', 'Camera unavailable. Type the code.')}
    </small>
  ) : (
    <video ref={ref} muted playsInline />
  )
}
type Finish = (food: Food) => void
function Product({
  existing,
  barcode,
  done,
  cancel,
}: {
  existing?: Food
  barcode?: string
  done: Finish
  cancel: () => void
}) {
  const { db, t, notify, update } = useApp()
  const labels = useLabels()
  const [code, setCode] = useState(barcode ?? existing?.barcode ?? '')
  const [camera, scan] = useState(false)
  const [pending, wait] = useState(false)
  const [found, setFound] = useState(existing)
  const local = db.foods.find((f) => f.barcode && f.barcode === code && f.id !== existing?.id)
  const read = (s: string) => {
    scan(false)
    setCode(s)
    if (!existing) setFound(undefined)
  }
  async function find() {
    wait(true)
    try {
      setFound(await lookup(code))
    } catch {
      notify(
        t(
          'Prodotto assente o rete non disponibile. Inserisci i valori a mano.',
          'Product unavailable. Enter values manually.',
        ),
      )
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <button className="link" onClick={cancel}>
        <ArrowLeft />
        {t('Indietro', 'Back')}
      </button>
      {barcode !== undefined && (
        <>
          <button disabled={pending} onClick={() => scan(!camera)}>
            <ScanBarcode />
            {camera ? t('Ferma', 'Stop') : t('Apri fotocamera', 'Open camera')}
          </button>
          {camera && <Camera read={read} />}
          <Field
            label={t('Codice a barre', 'Barcode')}
            disabled={pending}
            value={code}
            inputMode="numeric"
            maxLength={14}
            onChange={(e) => read(e.target.value.replace(/\D/g, ''))}
          />
          {local ? (
            <button className="primary" onClick={() => done(local)}>
              {local.name}
            </button>
          ) : (
            <>
              <button disabled={pending || camera || code.length < 8} onClick={find}>
                {pending ? '…' : t('Cerca su Open Food Facts', 'Look up on Open Food Facts')}
              </button>
              <small>
                {t(
                  'La ricerca invia il codice a Open Food Facts, che vede anche il tuo IP. Dati Open Food Facts (ODbL), verifica i valori per 100 g con l’etichetta.',
                  'Lookup sends the code to Open Food Facts, which also sees your IP. Open Food Facts data (ODbL), check values per 100 g against the label.',
                )}
              </small>
            </>
          )}
        </>
      )}
      {!local && (
        <Form
          key={found?.id ?? 'manual'}
          disabled={pending || camera || (barcode !== undefined && code.length < 8)}
          onSave={(d) => {
            const food = {
              name: val(d, 'name'),
              id: existing?.id ?? id(),
              barcode: code || undefined,
              values: { kcal: n(d, 'kcal'), p: n(d, 'p'), c: n(d, 'c'), f: n(d, 'f') },
            }
            update({ foods: [food, ...db.foods.filter((f) => f.id !== food.id)] })
            done(food)
          }}
        >
          <Field label={t('Nome alimento', 'Food name')} name="name" defaultValue={found?.name} />
          <h3>{t('Valori per 100 g', 'Values per 100 g')}</h3>
          <div className="two">
            {nutrients.map((k) => (
              <NumberBox
                key={k}
                step="any"
                name={k}
                label={labels[k] + (k === 'kcal' ? '' : ' (g)')}
                max={k === 'kcal' ? 1000 : 100}
                defaultValue={found?.values[k]}
              />
            ))}
          </div>
        </Form>
      )}
    </>
  )
}

function Picker({ select, start = 'search' }: { select: Finish; start?: 'barcode' | 'search' | 'new' }) {
  const { db, t, notify } = useApp()
  const [mode, set] = useState(start)
  const [q, query] = useState('')
  const [limit, more] = useState(25)
  const [rows, load] = useState<Awaited<ReturnType<typeof catalog>>>([])
  useEffect(() => {
    catalog(t)
      .then(load)
      .catch(() => notify(t('Catalogo non disponibile', 'Catalog unavailable')))
  }, [])
  if (mode !== 'search')
    return (
      <Product
        cancel={() => set('search')}
        barcode={mode === 'barcode' ? '' : undefined}
        done={select}
      />
    )
  const search = q.trim().toLowerCase()
  const hits = [
    ...db.foods.filter((f) => f.name.toLowerCase().includes(search) || f.barcode === search),
    ...rows.filter((f) => f.search.includes(search)),
  ]
  return (
    <>
      <div className="two">
        <button onClick={() => set('barcode')}>
          <ScanBarcode />
          {t('Scansiona', 'Scan barcode')}
        </button>
        <button onClick={() => set('new')}>
          <Plus />
          {t('Crea alimento', 'New food')}
        </button>
      </div>
      <label className="finder">
        <Search />
        <input
          type="search"
          aria-label={t('Cerca alimento', 'Find food')}
          value={q}
          placeholder={t('Cerca alimento o piatto', 'Search foods or dishes')}
          onChange={(e) => {
            query(e.target.value)
            more(25)
          }}
        />
      </label>
      <small>
        {t(
          'Valori per 100 g · USDA e alimenti personali. Cerca anche in inglese.',
          'Per 100 g · USDA and personal foods.',
        )}
      </small>
      <div className="results">
        {hits.slice(0, limit).map((f) => (
          <button className="plain row line full" key={f.id} onClick={() => select(f)}>
            <div>
              {f.name}
              <Values v={f.values} />
            </div>
            <Plus />
          </button>
        ))}
        {!hits.length && (
          <p>
            {t('Nessun risultato. Puoi creare un alimento.', 'No results. Try adding your own food.')}
          </p>
        )}
        {hits.length > limit && (
          <button onClick={() => more(limit + 25)}>{t('Mostra altri', 'Show more')}</button>
        )}
      </div>
    </>
  )
}
function Portion({
  item,
  save,
  back,
  meal,
}: {
  item: Ingredient
  save: (i: Ingredient, m: Log['meal']) => void
  back?: () => void
  meal?: Log['meal']
}) {
  const { t } = useApp()
  const labels = useLabels()
  const [grams, set] = useState(String(item.grams))
  return (
    <>
      {back && (
        <button className="link" onClick={back}>
          <ArrowLeft />
          {t('Cambia alimento', 'Change food')}
        </button>
      )}
      <h3>{item.name}</h3>
      <Form onSave={(d) => save({ ...item, grams: n(d, 'grams') }, val(d, 'meal') as Log['meal'])}>
        {meal && (
          <label>
            {t('Pasto', 'Meal')}
            <select name="meal" defaultValue={meal}>
              {meals.map((m) => (
                <option key={m} value={m}>
                  {labels[m]}
                </option>
              ))}
            </select>
          </label>
        )}
        <NumberBox
          label={t('Quantità (g)', 'Quantity (g)')}
          value={grams}
          step="any"
          min={0.1}
          name="grams"
          onChange={(e) => set(e.target.value)}
        />
        <Values v={sum([{ ...item, grams: Number(grams) }])} />
      </Form>
    </>
  )
}
function portion(food: Food): Ingredient {
  return { name: food.name, values: food.values, grams: 100 }
}
function Recipe({ existing, close }: { existing?: Food; close: () => void }) {
  const { t, db, update } = useApp()
  const [items, set] = useState<Ingredient[]>(existing?.ingredients ?? [])
  const [pick, show] = useState(false)
  const [index, edit] = useState(-1)
  const [create, newFood] = useState(false)
  const [part, choose] = useState<Ingredient>()
  const [name, rename] = useState(existing?.name ?? '')
  const [weight, weigh] = useState(existing?.yield?.toString() ?? '')
  const grams = items.reduce((a, i) => a + i.grams, 0)
  if (create)
    return (
      <Product
        cancel={() => newFood(false)}
        done={(food) => {
          newFood(false)
          show(true)
          choose(portion(food))
        }}
      />
    )
  if (pick)
    return part ? (
      <Portion
        item={part}
        back={() => {
          choose(undefined)
          if (index >= 0) {
            show(false)
            edit(-1)
          }
        }}
        save={(i) => {
          set(index < 0 ? [...items, i] : items.map((old, k) => (k === index ? i : old)))
          edit(-1)
          show(false)
          choose(undefined)
        }}
      />
    ) : (
      <>
        <button className="link" onClick={() => show(false)}>
          <ArrowLeft />
          {t('Piatto', 'Dish')}
        </button>
        <Picker select={(f) => choose(portion(f))} />
      </>
    )
  return (
    <>
      <Field
        label={t('Nome piatto', 'Dish name')}
        value={name}
        onChange={(e) => rename(e.target.value)}
      />
      {items.map((i, k) => (
        <div className="row line" key={k}>
          <div>
            {i.name} · {i.grams} g<Values v={sum([i])} />
          </div>
          <button
            aria-label={t('Modifica quantità', 'Edit quantity') + ' ' + i.name}
            onClick={() => {
              edit(k)
              choose(i)
              show(true)
            }}
          >
            <Pencil />
          </button>
          <Remove name={i.name} action={() => set(items.filter((_, x) => x !== k))} />
        </div>
      ))}
      <button onClick={() => show(true)}>
        <Plus />
        {t('Aggiungi ingrediente', 'Add ingredient')}
      </button>
      <button onClick={() => newFood(true)}>
        <Plus />
        {t('Crea alimento', 'New food')}
      </button>
      <Form
        disabled={!name.trim() || !items.length}
        onSave={(d) => {
          const net = n(d, 'weight') || grams
          const food: Food = {
            id: existing?.id ?? id(),
            name: name.trim(),
            ingredients: items,
            yield: net,
            values: recipe(items, net),
          }
          update({ foods: [food, ...db.foods.filter((f) => f.id !== food.id)] })
          close()
        }}
      >
        <NumberBox
          name="weight"
          value={weight}
          onChange={(e) => weigh(e.target.value)}
          min={1}
          step="any"
          label={t('Peso finale (g), facoltativo', 'Final weight (g), optional')}
          placeholder={String(num(grams))}
          required={false}
        />
        {items.length > 0 && (
          <div>
            {t('Totale piatto', 'Dish total')}
            <Values v={sum(items)} />
          </div>
        )}
      </Form>
    </>
  )
}
type Mode = 'search' | 'barcode' | 'new' | 'recipe' | 'edit'
export function Nutrition() {
  const { t, db, day, today, update, task } = useApp(),
    labels = useLabels()
  const [mode, set] = useState<Mode | undefined>(task === 'meal' ? 'search' : undefined)
  const [food, edit] = useState<Food>()
  const [meal, pick] = useState<Log['meal']>(() => localMeal())
  const [item, select] = useState<Ingredient>()
  const [key, setKey] = useState('')
  const close = () => {
    set(undefined)
    select(undefined)
    edit(undefined)
    setKey('')
  }
  const logs = db.logs.filter((x) => x.day === day)
  const manual =
    day === today && !logs.some((l) => l.meal === meal) ? habitFor(db, day, meal) : undefined
  const add = (m: Log['meal']) => {
    pick(m)
    set('search')
  }
  return (
    <>
      <Title>{t('Alimentazione', 'Nutrition')}</Title>
      <div className="summary">
        <Energy add={() => add(localMeal())} />
        <Water />
      </div>
      <Habits />
      <div className="row wrap">
        <h2>{t('Diario alimentare', 'Food diary')}</h2>
        <div className="actions">
          <button
            onClick={() => {
              pick(localMeal())
              set('barcode')
            }}
          >
            <ScanBarcode />
            {t('Scansiona', 'Scan barcode')}
          </button>
          <button onClick={() => set('recipe')}>
            <ChefHat />
            {t('Nuovo piatto', 'New dish')}
          </button>
        </div>
      </div>
      <div className="meals">
        {meals.map((m) => {
          const entries = logs.filter((l) => l.meal === m)
          return (
            <section className="card stack" key={m}>
              <div className="row">
                <div>
                  <h3>{labels[m]}</h3>
                  <Values v={sum(entries)} />
                </div>
                <button
                  className="icon"
                  aria-label={t('Aggiungi', 'Add') + ' ' + labels[m]}
                  onClick={() => add(m)}
                >
                  <Plus />
                </button>
              </div>
              {entries.map((l) => (
                <div className="row line" key={l.id}>
                  <button
                    className="plain grow"
                    onClick={() => {
                      select(l)
                      setKey(l.id)
                      add(m)
                    }}
                  >
                    <div>
                      {l.name} · {l.grams} g<Values v={sum([l])} />
                    </div>
                    <Pencil />
                  </button>
                  <Remove
                    name={l.name}
                    action={() =>
                      update(
                        replaceLogs(
                          db,
                          db.logs.filter((x) => x.id !== l.id),
                          [l],
                        ),
                      )
                    }
                  />
                </div>
              ))}
              {!!entries.length && day <= today && <SaveMeal meal={m} items={ingredients(entries)} />}
            </section>
          )
        })}
      </div>
      <section className="card stack">
        <div className="row wrap">
          <h2>
            <BookOpen />
            {t('I miei alimenti e piatti', 'My foods and dishes')}
          </h2>
          <button onClick={() => set('new')}>
            <Plus />
            {t('Crea alimento', 'New food')}
          </button>
        </div>
        {db.foods.map((f) => (
          <div className="line row" key={f.id}>
            <button
              className="plain grow"
              onClick={() => {
                select(portion(f))
                add(localMeal())
              }}
            >
              <div>
                {f.name}
                <Values v={f.values} />
              </div>
              <Plus />
            </button>
            <button
              className="icon"
              aria-label={t('Modifica', 'Edit') + ' ' + f.name}
              onClick={() => {
                edit(f)
                set(f.ingredients ? 'recipe' : 'edit')
              }}
            >
              <Pencil />
            </button>
            <Remove
              name={f.name}
              action={() => update({ foods: db.foods.filter((x) => x.id !== f.id) })}
            />
          </div>
        ))}
        <small>
          {t(
            'Valori per 100 g. Le registrazioni passate conservano i valori originali.',
            'Per 100 g. Past entries keep their original values.',
          )}
        </small>
        <small>
          <a href="https://fdc.nal.usda.gov/" target="_blank" rel="noreferrer">
            USDA FoodData Central · SR Legacy
          </a>{' '}
          · {t('I carboidrati USDA includono le fibre.', 'USDA carbs include fiber.')}{' '}
          <a href="https://world.openfoodfacts.org/data" target="_blank" rel="noreferrer">
            Open Food Facts · ODbL
          </a>
        </small>
      </section>
      {mode && (
        <Modal
          close={close}
          title={
            mode === 'recipe'
              ? t('Piatto', 'Dish')
              : mode === 'edit' || mode === 'new'
                ? t('Alimento', 'Food')
                : t('Registra pasto', 'Log meal')
          }
        >
          {mode === 'recipe' ? (
            <Recipe close={close} existing={food} />
          ) : mode === 'edit' || mode === 'new' ? (
            <Product existing={food} done={close} cancel={close} />
          ) : item ? (
            <Portion
              item={item}
              meal={meal}
              back={key ? undefined : () => select(undefined)}
              save={(i, m) => {
                const entry = {
                  name: i.name,
                  grams: i.grams,
                  values: i.values,
                  id: key || id(),
                  day,
                  meal: m,
                }
                const logs = key ? db.logs.map((l) => (l.id === key ? entry : l)) : [...db.logs, entry]
                update(replaceLogs(db, logs, [entry, ...db.logs.filter((l) => l.id === key)]))
                close()
              }}
            />
          ) : (
            <>
              <label>
                {t('Pasto', 'Meal')}
                <select value={meal} onChange={(ev) => pick(ev.target.value as Log['meal'])}>
                  {meals.map((m) => (
                    <option key={m} value={m}>
                      {labels[m]}
                    </option>
                  ))}
                </select>
              </label>
              {manual?.mode === 'manual' && mode === 'search' && (
                <button
                  className="habitChoice"
                  onClick={() => {
                    update(confirmMeals(db, day, [manual], id()))
                    close()
                  }}
                >
                  <span>
                    {t('Registra pasto abituale', 'Log usual meal')}
                    <small>{manual.items.map((i) => i.name + ' ' + i.grams + ' g').join(' · ')}</small>
                  </span>
                </button>
              )}
              <Picker start={mode} select={(f) => select(portion(f))} />
            </>
          )}
        </Modal>
      )}
    </>
  )
}
