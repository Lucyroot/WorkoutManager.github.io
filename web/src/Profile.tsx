import { Personal } from './Personal'
import { ageAt } from './analytics'
import { useRef, useState, lazy, Suspense } from 'react'
import {
  Target,
  UserRound,
  Calculator,
  Download,
  Upload,
  Cloud,
  HardDrive,
  Moon,
  Sun,
} from 'lucide-react'
import { parseBackup, maintenance, nutrients, available, currentPlan } from './model'
import { Form, Modal, n, NumberBox, Field, Title, useApp, useLabels, val } from './ui'
import { download } from './storage'
const Sync = lazy(() => import('./Sync'))
function CalculatorForm({ close }: { close: () => void }) {
  const { db, t, update, today } = useApp()
  const p = db.profile.personal
  const kg = db.measurements
    .filter((m) => m.day <= today)
    .sort((a, b) => a.day.localeCompare(b.day))
    .at(-1)?.kg
  const [result, set] = useState(0)
  return (
    <Modal title={t('Fabbisogno indicativo', 'Estimated energy needs')} close={close}>
      <p>
        {t(
          'Stima del mantenimento per adulti con formula Mifflin–St Jeor. Non adatta in gravidanza o allattamento. Le modifiche fatte qui non cambiano il profilo.',
          'Maintenance estimate for adults with the Mifflin–St Jeor equation. Not suitable during pregnancy or breastfeeding. Changes here do not affect your profile.',
        )}
      </p>
      <Form
        label={t('Calcola', 'Calculate')}
        onSave={(d) =>
          set(maintenance(n(d, 'kg'), n(d, 'cm'), n(d, 'age'), val(d, 'sex') === 'm', n(d, 'factor')))
        }
      >
        <div onChange={() => set(0)} className="stack">
          <div className="two">
            <NumberBox
              name="age"
              defaultValue={p?.born ? ageAt(p.born, today) : undefined}
              label={t('Età', 'Age')}
              min={18}
              max={100}
            />
            <label>
              {t('Sesso per la formula', 'Formula sex')}
              <select name="sex" defaultValue={p?.sex}>
                <option value="f">{t('Donna', 'Female')}</option>
                <option value="m">{t('Uomo', 'Male')}</option>
              </select>
            </label>
            <NumberBox
              name="kg"
              defaultValue={kg}
              step="any"
              min={30}
              max={350}
              label={t('Peso (kg)', 'Weight (kg)')}
            />
            <NumberBox
              name="cm"
              defaultValue={p?.cm}
              step="any"
              min={120}
              max={240}
              label={t('Altezza (cm)', 'Height (cm)')}
            />
          </div>
          <label>
            {t('Attività fisica', 'Activity level')}
            <select name="factor" defaultValue={p?.factor}>
              <option value="1.2">{t('Sedentaria', 'Sedentary')}</option>
              <option value="1.375">{t('Leggera', 'Light')}</option>
              <option value="1.55">{t('Moderata', 'Moderate')}</option>
              <option value="1.725">{t('Intensa', 'Very active')}</option>
              <option value="1.9">{t('Molto intensa', 'Extra active')}</option>
            </select>
          </label>
        </div>
      </Form>
      {result > 0 && (
        <>
          <h2>
            ≈ {result} kcal / {t('giorno', 'day')}
          </h2>
          <button
            onClick={() => {
              update({ profile: { ...db.profile, goals: { ...db.profile.goals, kcal: result } } })
              close()
            }}
          >
            {t('Usa come obiettivo calorico', 'Set as calorie goal')}
          </button>
        </>
      )}
    </Modal>
  )
}
export function Profile() {
  const { t, db, update, notify } = useApp()
  const p = db.profile,
    labels = useLabels(),
    upload = useRef<HTMLInputElement>(null)
  const [calc, show] = useState(false)
  const plan = currentPlan
  const change = (x: Partial<typeof p>) => update({ profile: { ...p, ...x } })
  const cloud = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)
  async function restore(file: File) {
    try {
      const restored = parseBackup(JSON.parse(await file.text()))
      if (
        !confirm(
          t(
            'Questo backup sostituirà tutti i dati locali. Continuare?',
            'This backup will replace all local data. Continue?',
          ),
        )
      )
        return
      download(db, 'before-restore.json')
      update(restored)
      notify(t('Backup caricato', 'Backup loaded'))
    } catch {
      notify(t('Backup non valido. Dati invariati.', 'Invalid backup. No changes made.'))
    }
  }
  return (
    <>
      <Title date={false}>{t('Profilo', 'Profile')}</Title>
      <div className="meals settings">
        <div className="stack">
          <section className="card stack">
            <div className="row">
              <h2>
                <UserRound />
                {t('Preferenze', 'Preferences')}
              </h2>
              <span className="tag">{plan}</span>
            </div>
            <label>
              {t('Lingua', 'Language')}
              <select value={p.lang} onChange={(e) => change({ lang: e.target.value as typeof p.lang })}>
                <option value="it">Italiano</option>
                <option value="en">English</option>
              </select>
            </label>
            <div className="seg">
              <button
                className={p.theme === 'dark' ? 'active' : ''}
                onClick={() => change({ theme: 'dark' })}
              >
                <Moon />
                {t('Scuro', 'Dark')}
              </button>
              <button
                className={p.theme === 'light' ? 'active' : ''}
                onClick={() => change({ theme: 'light' })}
              >
                <Sun />
                {t('Chiaro', 'Light')}
              </button>
            </div>
            <Form
              key={p.name}
              onSave={(d) => {
                change({ name: val(d, 'name') })
                notify(t('Profilo aggiornato', 'Profile updated'))
              }}
            >
              <Field
                label={t('Nome, facoltativo', 'Name, optional')}
                name="name"
                maxLength={50}
                defaultValue={p.name}
                required={false}
              />
            </Form>
            <Personal />
          </section>
          <section className="card stack">
            <h2>
              <HardDrive />
              {t('Dati sul dispositivo', 'On-device data')}
            </h2>
            <p>
              {t(
                'I dati restano in questo browser. Salva una copia prima di cancellarli o cambiare dispositivo. Il file contiene dati personali in chiaro.',
                'Data stays in this browser. Save a copy before clearing it or switching devices. The file contains unencrypted personal data.',
              )}
            </p>
            <button onClick={() => download(db)}>
              <Download />
              {t('Backup completo', 'Full backup')}
            </button>
            <button onClick={() => upload.current?.click()}>
              <Upload />
              {t('Ripristina backup', 'Restore backup')}
            </button>
            <input
              hidden
              type="file"
              ref={upload}
              accept=".json,application/json"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void restore(f)
                e.target.value = ''
              }}
            />
          </section>
        </div>
        <div className="stack">
          <section className="card stack">
            <h2>
              <Target />
              {t('Obiettivi', 'Goals')}
            </h2>
            <small>
              {t(
                'I valori iniziali sono esempi modificabili. Gli obiettivi dei macro sono indipendenti dalle calorie.',
                'Default targets are adjustable examples. Macro targets are independent of calories.',
              )}
            </small>
            <button onClick={() => show(true)}>
              <Calculator />
              {t('Stima fabbisogno', 'Estimate energy needs')}
            </button>
            <Form
              key={JSON.stringify([p.goals, p.water, p.weekly])}
              onSave={(d) => {
                change({
                  goals: { kcal: n(d, 'kcal'), p: n(d, 'p'), c: n(d, 'c'), f: n(d, 'f') },
                  water: n(d, 'water'),
                  weekly: n(d, 'weekly'),
                })
                notify(t('Obiettivi salvati', 'Goals saved'))
              }}
            >
              <div className="two">
                {nutrients.map((k) => (
                  <NumberBox
                    key={k}
                    label={k === 'kcal' ? t('Energia (kcal)', 'Energy (kcal)') : labels[k] + ' (g)'}
                    name={k}
                    defaultValue={p.goals[k]}
                    min={k === 'kcal' ? 1 : 0}
                  />
                ))}
                <NumberBox
                  label={t('Acqua (ml)', 'Water (ml)')}
                  name="water"
                  defaultValue={p.water}
                  min={1}
                />
                <NumberBox
                  label={t('Sessioni / sett.', 'Sessions / wk')}
                  name="weekly"
                  defaultValue={p.weekly}
                  min={1}
                  max={50}
                />
              </div>
            </Form>
          </section>
          {available('sync', plan) && (
            <section className="card stack">
              <h2>
                <Cloud />
                {t('Account facoltativo', 'Optional account')}
              </h2>
              {cloud ? (
                <Suspense fallback="…">
                  <Sync />
                </Suspense>
              ) : (
                <p>
                  {t(
                    'Modalità locale. La sincronizzazione cloud non è configurata su questa installazione. Per trasferire i dati usa il backup completo.',
                    'Local mode. Cloud sync is not configured on this installation. Use a full backup to transfer your data.',
                  )}
                </p>
              )}
            </section>
          )}
        </div>
      </div>
      {calc && <CalculatorForm close={() => show(false)} />}
    </>
  )
}
