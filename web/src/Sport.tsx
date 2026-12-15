import { identify, movementKey } from './analytics'
import { QuickLog } from './QuickLog'
import { Activity } from './Activity'
import { Agenda } from './Agenda'
import { PlanEditor } from './PlanEditor'
import { unlink } from './planning'
import { useState, useRef } from 'react'
import {
  Plus,
  Play,
  CalendarPlus,
  Pencil,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  FolderTree,
  Download,
  Upload,
  ListPlus,
  Dumbbell,
  Timer,
  Copy,
} from 'lucide-react'
import { duration, id, legacy, sample, type Exercise, type Workout } from './model'
import { useApp, Form, Modal, Remove, Title, Field, NumberBox, n, val } from './ui'
import { download } from './storage'

export function Stats({ w }: { w: Workout }) {
  const { t } = useApp()
  return (
    <div className="stats">
      <span>
        <Dumbbell />
        {w.exercises.length} {t('esercizi', 'exercises')}
      </span>
      {duration(w) > 0 && (
        <span>
          <Timer />
          {Math.ceil(duration(w) / 60)} min
        </span>
      )}
      {w.exercises.some((e) => !e.exerciseTime && e.reps > 0) && <span>{t('Ripetizioni', 'Reps')}</span>}
      {w.exercises.some((e) => !e.exerciseTime && !e.reps) && <span>{t('Libero', 'Freeform')}</span>}
    </div>
  )
}

function EditExercise({
  item,
  save,
  close,
}: {
  item?: Exercise
  save: (v: Exercise) => void
  close: () => void
}) {
  const { t, db } = useApp()
  const [mode, choose] = useState(!item || item.exerciseTime ? 'time' : item.reps ? 'reps' : 'free')
  const timed = mode === 'time'
  return (
    <Modal
      title={item ? t('Modifica esercizio', 'Edit exercise') : t('Aggiungi esercizio', 'Add exercise')}
      close={close}
    >
      <Form
        onSave={(d) => {
          const exerciseTime = n(d, 'exerciseTime'),
            reps = n(d, 'reps')
          save({
            name: val(d, 'name'),
            movement: item ? movementKey(item) : identify(db, val(d, 'name')),
            focus: val(d, 'focus') || undefined,
            exerciseTime,
            reps,
            cycles: n(d, 'cycles'),
            kg: n(d, 'kg'),
            restTime: n(d, 'restTime'),
            preparationTime: n(d, 'preparationTime'),
            notes: val(d, 'notes'),
          })
        }}
      >
        <div role="group" aria-label={t('Modalità', 'Mode')} className="seg">
          {[
            ['time', t('A tempo', 'Timed')],
            ['reps', t('A ripetizioni', 'Repetitions')],
            ['free', t('Libero', 'Freeform')],
          ].map(([key, title]) => (
            <button
              key={key}
              type="button"
              className={key === mode ? 'primary active' : ''}
              aria-pressed={key === mode}
              onClick={() => choose(key)}
            >
              {title}
            </button>
          ))}
        </div>
        <Field
          label={t('Esercizio', 'Exercise')}
          name="name"
          defaultValue={item?.name}
          placeholder="Squat"
        />
        <Field
          name="focus"
          required={false}
          defaultValue={item?.focus}
          label={t('Obiettivo o gruppo', 'Focus or group')}
          placeholder={t('Yoga · Apertura petto', 'Yoga · Chest opening')}
        />
        <div className="two">
          <NumberBox
            label={t('Serie', 'Sets')}
            min={1}
            max={999}
            name="cycles"
            defaultValue={item?.cycles ?? 1}
          />
          {(mode === 'reps' || (timed && !!item?.reps && !!item.exerciseTime)) && (
            <NumberBox
              min={timed ? 0 : 1}
              label={t('Ripetizioni', 'Reps')}
              name="reps"
              max={10000}
              defaultValue={item?.reps || 10}
            />
          )}
          <NumberBox
            label={t('Carico (kg)', 'Weight (kg)')}
            name="kg"
            step="any"
            defaultValue={item?.kg ?? 0}
          />
          {timed && (
            <>
              <NumberBox
                min={1}
                label={t('Durata (s)', 'Duration (s)')}
                name="exerciseTime"
                max={86400}
                defaultValue={item?.exerciseTime || 30}
              />
              <NumberBox
                label={t('Preparazione (s)', 'Preparation (s)')}
                name="preparationTime"
                required={false}
                placeholder="0"
                max={86400}
                defaultValue={item?.preparationTime ?? 10}
              />
              <NumberBox
                label={t('Recupero (s)', 'Rest (s)')}
                name="restTime"
                required={false}
                placeholder="0"
                max={86400}
                defaultValue={item?.restTime ?? 20}
              />
            </>
          )}
        </div>
        {!timed && (
          <small>
            {t(
              'Senza timer. Conferma ogni serie quando hai finito.',
              'No timer. Confirm each set when ready.',
            )}
          </small>
        )}
        <label>
          {t('Note', 'Notes')}
          <textarea name="notes" maxLength={4000} defaultValue={item?.notes} />
        </label>
      </Form>
    </Modal>
  )
}
function Category({ value }: { value?: string | null }) {
  const { db, t } = useApp()
  return (
    <label>
      {t('Categoria', 'Category')}
      <select name="category" defaultValue={value ?? ''}>
        <option value="">{t('Nessuna', 'None')}</option>
        {db.categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
    </label>
  )
}
type Kind = 'categories' | 'programs'
function Groups({ close }: { close: () => void }) {
  const { db, t, update } = useApp()
  const [kind, pick] = useState<Kind>('categories')
  const [edit, set] = useState('')
  const program = kind === 'programs'
  const current = db[kind].find((x) => x.id === edit)
  function remove(key: string) {
    if (program)
      update({
        schedule: unlink(db, 'program', key),
        programs: db.programs.filter((x) => x.id !== key),
        workouts: db.workouts.map((w) => ({ ...w, programs: w.programs.filter((k) => k !== key) })),
      })
    else
      update({
        schedule: unlink(db, 'category', key),
        categories: db.categories.filter((x) => x.id !== key),
        programs: db.programs.map((g) => (g.category === key ? { ...g, category: null } : g)),
        workouts: db.workouts.map((w) => (w.category === key ? { ...w, category: null } : w)),
      })
    set('')
  }
  return (
    <Modal title={t('Organizza', 'Organize')} close={close}>
      <div className="seg">
        {(['categories', 'programs'] as const).map((x) => (
          <button
            key={x}
            className={kind === x ? 'active' : ''}
            onClick={() => {
              pick(x)
              set('')
            }}
          >
            {x === 'categories' ? t('Categorie', 'Categories') : t('Programmi', 'Programs')}
          </button>
        ))}
      </div>
      <Form
        key={kind + edit + db[kind].length}
        label={edit ? t('Salva', 'Save') : t('Crea', 'Create')}
        onSave={(d) => {
          const group = { name: val(d, 'name'), id: edit || id(), category: val(d, 'category') || null }
          const list = db[kind]
          update({ [kind]: edit ? list.map((g) => (g.id === edit ? group : g)) : [...list, group] })
          set('')
        }}
      >
        <Field
          label={t('Nome', 'Name')}
          name="name"
          placeholder={program ? t('Forza', 'Strength') : t('Arrampicata', 'Climbing')}
          defaultValue={current?.name}
        />
        {program && <Category value={db.programs.find((p) => p.id === edit)?.category} />}
      </Form>
      {edit && <button onClick={() => set('')}>{t('Annulla modifica', 'Cancel edit')}</button>}
      <small>
        {t(
          'Puoi eliminare i gruppi senza perdere gli allenamenti.',
          'Removing a group keeps its workouts.',
        )}
      </small>
      {db[kind].map((g) => (
        <div key={g.id} className="row line">
          <div className="grow">
            {g.name}
            <small>
              {
                db.categories.find((c) => c.id === db.programs.find((p) => p.id === g.id)?.category)
                  ?.name
              }
            </small>
          </div>
          <button
            className="icon"
            aria-label={t('Modifica', 'Edit') + ' ' + g.name}
            onClick={() => set(g.id)}
          >
            <Pencil />
          </button>
          <Remove action={() => remove(g.id)} name={g.name} />
        </div>
      ))}
    </Modal>
  )
}

export function exerciseInfo(e: Exercise, t: ReturnType<typeof useApp>['t']) {
  return [
    e.cycles +
      ' × ' +
      (e.reps
        ? e.reps + ' ' + t('rip.', 'reps')
        : e.exerciseTime
          ? e.exerciseTime + ' s'
          : t('libero', 'freeform')),
    e.kg && e.kg + ' kg',
    e.reps && e.exerciseTime && e.exerciseTime + ' s',
    e.preparationTime && t('Prep. ', 'Prep. ') + e.preparationTime + ' s',
    e.restTime && t('Rec. ', 'Rest ') + e.restTime + ' s',
  ]
    .filter(Boolean)
    .join(' · ')
}

export function ExerciseLibrary({
  close,
  select,
}: {
  close: () => void
  select?: (e: Exercise) => void
}) {
  const { db, update, t, run } = useApp()
  const [query, search] = useState('')
  const [editor, edit] = useState<{ id?: string; exercise?: Exercise }>()
  const [removing, remove] = useState('')
  if (editor)
    return (
      <EditExercise
        item={editor.exercise}
        close={() => edit(undefined)}
        save={(exercise) => {
          const entry = { id: editor.id ?? id(), exercise }
          update({ library: [entry, ...db.library.filter((x) => x.id !== entry.id)] })
          edit(undefined)
          if (select) select(exercise)
          else search('')
        }}
      />
    )
  const seen = new Set(db.library.map((x) => JSON.stringify(x.exercise)))
  const entries = db.library.map((x) => ({ ...x, source: '' }))
  for (const w of db.workouts)
    for (const exercise of w.exercises) {
      const key = JSON.stringify(exercise)
      if (seen.has(key)) continue
      seen.add(key)
      entries.push({ id: '', source: w.name, exercise })
    }
  const results = entries.filter(({ exercise: e, source }) =>
    [e.name, e.focus, source].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  )
  return (
    <Modal title={t('Libreria esercizi', 'Exercise library')} close={close}>
      <button className="primary" onClick={() => edit({})}>
        <Plus />
        {t('Nuovo esercizio', 'New exercise')}
      </button>
      <Field
        label={t('Cerca per nome o obiettivo', 'Search by name or focus')}
        value={query}
        onChange={(ev) => search(ev.target.value)}
        required={false}
      />
      <small>
        {t(
          'Le schede usano copie indipendenti. Puoi salvare in libreria anche gli esercizi delle tue schede.',
          'Workouts use independent copies. You can also save exercises from your workouts to the library.',
        )}
      </small>
      {!results.length && <p>{t('Nessun esercizio trovato', 'No exercises found')}</p>}
      {results.map(({ exercise: e, id: key, source }, i) => (
        <div className="line stack" key={key || i}>
          <div>
            <strong>{e.name}</strong>
            <small>{[e.focus, source, exerciseInfo(e, t)].filter(Boolean).join(' · ')}</small>
          </div>
          <div className="row wrap">
            <button
              onClick={() => {
                if (select) select(e)
                else {
                  close()
                  run({
                    workout: { id: id(), name: e.name, exercises: [e], category: null, programs: [] },
                  })
                }
              }}
            >
              {select ? <Plus /> : <Play />}
              {select ? t('Aggiungi', 'Add') : t('Avvia singolo', 'Start single')}
            </button>
            <button onClick={() => edit({ id: key || undefined, exercise: e })}>
              {key ? t('Modifica', 'Edit') : t('Salva in libreria', 'Save to library')}
            </button>
            {key && !select && (
              <button
                className="danger"
                onClick={() => {
                  if (removing === key) {
                    update({ library: db.library.filter((x) => x.id !== key) })
                    remove('')
                  } else remove(key)
                }}
              >
                {removing === key
                  ? t('Conferma eliminazione', 'Confirm deletion')
                  : t('Elimina', 'Delete')}
              </button>
            )}
          </div>
        </div>
      ))}
    </Modal>
  )
}

export function Sport() {
  const { db, t, update, run, task, notify } = useApp()
  const [editing, edit] = useState<Workout | null | undefined>(task === 'create' ? null : undefined)
  const [library, browse] = useState<Workout | null>()
  const [groups, organize] = useState(false)
  const [activity, log] = useState(task === 'activity')
  const [open, expand] = useState('')
  const [ex, setEx] = useState<{ w: Workout; i: number }>()
  const [plan, schedule] = useState<Workout>()
  const [cat, category] = useState(''),
    [prog, program] = useState('')
  const upload = useRef<HTMLInputElement>(null)
  const { workouts } = db
  const allPrograms = db.programs.filter((p) => !cat || p.category === cat)
  const filtered = workouts.filter(
    (w) =>
      (!cat || w.category === cat || allPrograms.some((p) => w.programs.includes(p.id))) &&
      (!prog || w.programs.includes(prog)),
  )
  function save(w: Workout) {
    update({
      workouts: workouts.find((x) => x.id === w.id)
        ? workouts.map((x) => (x.id === w.id ? w : x))
        : [w, ...workouts],
    })
    expand(w.id)
    edit(undefined)
  }
  function move(w: Workout, i: number, delta: number) {
    const copy = w.exercises.slice()
    copy.splice(i + delta, 0, ...copy.splice(i, 1))
    save({ ...w, exercises: copy })
  }
  async function loadFile(f: File) {
    try {
      const added = legacy(JSON.parse(await f.text()))
      if (!added.length) throw Error()
      if (
        confirm(t('Aggiungere questi allenamenti?', 'Add these workouts?') + ' (' + added.length + ')')
      ) {
        update({ workouts: [...added, ...workouts] })
        category('')
        program('')
      }
    } catch {
      notify(t('File allenamenti non valido', 'Invalid workouts file'))
    }
  }
  return (
    <>
      <Title>{t('Sport', 'Sport')}</Title>
      <QuickLog />
      <div className="actions">
        <button className="primary" onClick={() => edit(null)}>
          <Plus />
          {t('Crea allenamento', 'Create workout')}
        </button>
        <button onClick={() => log(true)}>
          <ListPlus />
          {t('Registra attività', 'Log activity')}
        </button>
        <button onClick={() => organize(true)}>
          <FolderTree />
          {t('Organizza', 'Organize')}
        </button>
      </div>
      <button onClick={() => browse(null)}>
        <Dumbbell />
        {t('Libreria esercizi', 'Exercise library')}
      </button>
      {library !== undefined && (
        <ExerciseLibrary
          close={() => browse(undefined)}
          select={
            library
              ? (e) => {
                  save({ ...library, exercises: [...library.exercises, e] })
                  browse(undefined)
                }
              : undefined
          }
        />
      )}
      <Agenda planner />
      <div className="row wrap">
        <h2>{t('I miei allenamenti', 'My workouts')}</h2>
        <div className="filters">
          <select
            aria-label={t('Categorie', 'Categories')}
            value={cat}
            onChange={(e) => {
              category(e.target.value)
              program('')
            }}
          >
            <option value="">{t('Tutte le categorie', 'All categories')}</option>
            {db.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            aria-label={t('Programmi', 'Programs')}
            value={prog}
            onChange={(e) => program(e.target.value)}
          >
            <option value="">{t('Tutti i programmi', 'All programs')}</option>
            {allPrograms.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      {!filtered.length && (
        <div className="card stack">
          <h3>
            {workouts.length
              ? t('Nessun risultato', 'No results')
              : t('Parti da una scheda pronta', 'Start from a template')}
          </h3>
          {!workouts.length && (
            <div className="row wrap">
              <div>
                <strong>{sample(t).name}</strong>
                <Stats w={sample(t)} />
              </div>
              <button
                onClick={() => {
                  save({ ...sample(t), id: id(), category: cat || null, programs: prog ? [prog] : [] })
                }}
              >
                <Copy />
                {t('Usa modello', 'Use template')}
              </button>
            </div>
          )}
        </div>
      )}
      {filtered.map((w) => {
        const expanded = w.id === open
        const groups = [
          db.categories.find((c) => c.id === w.category),
          ...db.programs.filter((p) => w.programs.includes(p.id)),
        ]
        return (
          <article className="card stack" key={w.id}>
            <div className="row">
              <button
                className="plain grow row"
                aria-expanded={expanded}
                onClick={() => expand(expanded ? '' : w.id)}
              >
                <div>
                  <small className="accent">
                    {groups
                      .filter(Boolean)
                      .map((g) => g?.name)
                      .join(' / ')}
                  </small>
                  <h2>{w.name}</h2>
                  <Stats w={w} />
                </div>
                <ChevronDown className={expanded ? 'rotate' : ''} />
              </button>
              <button
                className="primary"
                disabled={!w.exercises.length}
                onClick={() => run({ workout: w })}
              >
                <Play />
                {t('Avvia', 'Start')}
              </button>
            </div>
            {expanded && (
              <>
                <div className="actions routineTools">
                  <button
                    aria-label={t('Aggiungi esercizio', 'Add exercise')}
                    onClick={() => setEx({ w, i: -1 })}
                  >
                    <Plus />
                    <span>{t('Esercizio', 'Exercise')}</span>
                  </button>
                  <button
                    aria-label={t('Pianifica', 'Schedule')}
                    onClick={() => schedule(w)}
                    disabled={!w.exercises.length}
                  >
                    <CalendarPlus />
                    <span>{t('Pianifica', 'Schedule')}</span>
                  </button>
                  <button
                    className="icon"
                    aria-label={t('Modifica allenamento', 'Edit workout')}
                    onClick={() => edit(w)}
                  >
                    <Pencil />
                  </button>
                  <Remove
                    name={w.name}
                    action={() =>
                      update({
                        workouts: workouts.filter((x) => x.id !== w.id),
                        schedule: unlink(db, 'workout', w.id),
                      })
                    }
                  />
                </div>
                <button disabled={w.exercises.length >= 500} onClick={() => browse(w)}>
                  <ListPlus />
                  {t('Dalla libreria', 'From library')}
                </button>
                {w.exercises.map((e, i) => (
                  <div className="line row wrap exerciseRow" key={i}>
                    <div className="grow">
                      <h3>
                        {i + 1}. {e.name}
                      </h3>
                      <small>{exerciseInfo(e, t)}</small>
                      <small>{e.notes}</small>
                    </div>
                    <div className="actions">
                      {w.exercises.length > 1 && (
                        <>
                          <button
                            className="icon"
                            disabled={!i}
                            aria-label={t('Sposta su', 'Move up')}
                            onClick={() => move(w, i, -1)}
                          >
                            <ArrowUp />
                          </button>
                          <button
                            className="icon"
                            disabled={i === w.exercises.length - 1}
                            aria-label={t('Sposta giù', 'Move down')}
                            onClick={() => move(w, i, 1)}
                          >
                            <ArrowDown />
                          </button>
                        </>
                      )}
                      <button
                        className="icon"
                        aria-label={t('Modifica', 'Edit') + ' ' + e.name}
                        onClick={() => setEx({ w, i })}
                      >
                        <Pencil />
                      </button>
                      <Remove
                        name={e.name}
                        action={() => save({ ...w, exercises: w.exercises.filter((_, k) => i !== k) })}
                      />
                    </div>
                  </div>
                ))}
              </>
            )}
          </article>
        )
      })}
      <div className="actions">
        <button onClick={() => upload.current?.click()}>
          <Upload />
          {t('Importa allenamenti', 'Import workouts')}
        </button>
        <input
          hidden
          ref={upload}
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void loadFile(f)
            e.target.value = ''
          }}
        />
        <button
          onClick={() =>
            download(
              workouts.map(({ name, exercises }) => ({ name, exercises })),
              'workouts.json',
            )
          }
        >
          <Download />
          {t('Esporta allenamenti', 'Export workouts')}
        </button>
      </div>
      {groups && (
        <Groups
          close={() => {
            organize(false)
            category('')
            program('')
          }}
        />
      )}
      {activity && <Activity close={() => log(false)} />}
      {editing !== undefined && (
        <Modal
          title={
            editing ? t('Modifica allenamento', 'Edit workout') : t('Crea allenamento', 'Create workout')
          }
          close={() => edit(undefined)}
        >
          <Form
            onSave={(d) => {
              save({
                id: editing?.id ?? id(),
                name: val(d, 'name'),
                category: val(d, 'category') || null,
                programs: d.getAll('program').map(String),
                exercises: editing?.exercises ?? [],
              })
              category('')
              program('')
            }}
          >
            <Field name="name" label={t('Nome', 'Name')} defaultValue={editing?.name} />
            <Category value={editing ? editing.category : cat} />
            {db.programs.length > 0 && (
              <fieldset>
                <legend>{t('Programmi', 'Programs')}</legend>
                {db.programs.map((p) => (
                  <label className="check" key={p.id}>
                    <input
                      type="checkbox"
                      name="program"
                      value={p.id}
                      defaultChecked={editing ? editing.programs.includes(p.id) : p.id === prog}
                    />
                    {p.name}
                  </label>
                ))}
              </fieldset>
            )}
          </Form>
        </Modal>
      )}
      {ex && (
        <EditExercise
          item={ex.w.exercises[ex.i]}
          close={() => setEx(undefined)}
          save={(e) => {
            const entries = ex.w.exercises.slice()
            entries[ex.i < 0 ? entries.length : ex.i] = e
            save({ ...ex.w, exercises: entries })
            setEx(undefined)
          }}
        />
      )}
      {plan && <PlanEditor workout={plan.id} close={() => schedule(undefined)} />}
    </>
  )
}
