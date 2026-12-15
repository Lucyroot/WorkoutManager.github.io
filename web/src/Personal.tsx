import { useState } from 'react'
import { ageAt } from './analytics'
import { useApp, Modal, Form, Field, NumberBox, n, val } from './ui'
import type { T } from './model'
export const targets = (t: T) => ({
  loss: t('Dimagrimento', 'Weight loss'),
  muscle: t('Massa muscolare', 'Muscle gain'),
  maintain: t('Mantenimento', 'Maintenance'),
  strength: t('Forza', 'Strength'),
  endurance: t('Resistenza', 'Endurance'),
  mobility: t('Mobilità', 'Mobility'),
  sport: t('Prestazione sportiva', 'Sport performance'),
  health: t('Benessere', 'Wellbeing'),
})
export function Personal() {
  const { t, db, update, today } = useApp()
  const [open, show] = useState(false)
  const p = db.profile.personal
  const [birth, setBirth] = useState(p?.born ?? '')
  const selects = [
    ['sex', t('Sesso per la formula', 'Formula sex'), { f: t('Donna', 'Female'), m: t('Uomo', 'Male') }],
    [
      'factor',
      t('Stile di vita', 'Lifestyle'),
      {
        '1.2': t('Sedentario', 'Sedentary'),
        '1.375': t('Leggermente attivo', 'Lightly active'),
        '1.55': t('Moderatamente attivo', 'Moderately active'),
        '1.725': t('Attivo', 'Active'),
        '1.9': t('Molto attivo', 'Very active'),
      },
    ],
    [
      'work',
      t('Lavoro', 'Work'),
      {
        desk: t('Da seduto', 'Desk'),
        standing: t('In piedi', 'Standing'),
        physical: t('Fisico', 'Physical'),
        mixed: t('Misto', 'Mixed'),
      },
    ],
    [
      'experience',
      t('Esperienza sportiva', 'Experience'),
      {
        beginner: t('Inizio ora', 'Beginner'),
        intermediate: t('Intermedia', 'Intermediate'),
        advanced: t('Avanzata', 'Advanced'),
      },
    ],
  ] as const
  return (
    <>
      <button
        onClick={() => {
          setBirth(p?.born ?? '')
          show(true)
        }}
      >
        {t('Dati fisici e obiettivi', 'Body profile and goals')}
      </button>
      {open && (
        <Modal title={t('Profilo sportivo', 'Training profile')} close={() => show(false)}>
          <small>
            {t(
              'Tutto facoltativo. Peso e circonferenze si aggiornano in Progressi. Questi dati sono inclusi nel backup.',
              'All optional. Log weight and measurements in Progress. These details are included in backups.',
            )}
          </small>
          <Form
            onSave={(d) => {
              const sex = val(d, 'sex')
              update({
                profile: {
                  ...db.profile,
                  personal: {
                    born: birth || undefined,
                    sex: sex === 'm' || sex === 'f' ? sex : undefined,
                    cm: n(d, 'cm') || undefined,
                    targetKg: n(d, 'targetKg') || undefined,
                    factor: n(d, 'factor') || undefined,
                    work: val(d, 'work') || undefined,
                    experience: val(d, 'experience') || undefined,
                    targets: (Object.keys(targets(t)) as (keyof ReturnType<typeof targets>)[]).filter(
                      (key) => d.getAll('target').includes(key),
                    ),
                  },
                },
              })
              show(false)
            }}
          >
            <Field
              type="date"
              label={t('Data di nascita', 'Date of birth')}
              value={birth}
              onChange={(e) => setBirth(e.target.value)}
              min="1900-01-01"
              max={today}
              required={false}
            />
            {birth && (
              <small>
                {ageAt(birth, today)} {t('anni', 'years')}
              </small>
            )}
            <div className="two">
              <NumberBox
                label={t('Altezza (cm)', 'Height (cm)')}
                name="cm"
                step="any"
                min={40}
                max={280}
                required={false}
                defaultValue={p?.cm}
              />
              <NumberBox
                label={t('Peso obiettivo (kg)', 'Target weight (kg)')}
                name="targetKg"
                step="any"
                min={1}
                max={700}
                required={false}
                defaultValue={p?.targetKg}
              />
            </div>
            {selects.map(([key, label, options]) => (
              <label key={key}>
                {label}
                <select name={key} defaultValue={p?.[key] ?? ''}>
                  <option value="">—</option>
                  {Object.entries(options).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <fieldset>
              <legend>{t('Obiettivi personali', 'Personal goals')}</legend>
              {Object.entries(targets(t)).map(([key, l]) => (
                <label className="check" key={key}>
                  <input
                    type="checkbox"
                    name="target"
                    value={key}
                    defaultChecked={p?.targets.includes(key as keyof ReturnType<typeof targets>)}
                  />
                  {l}
                </label>
              ))}
            </fieldset>
          </Form>
        </Modal>
      )}
    </>
  )
}
