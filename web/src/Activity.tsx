import { matchSlot } from './planning'
import { useApp, Modal, Form, n, val, Field, NumberBox } from './ui'
import { id } from './model'
export function Activity({
  close,
  planned,
}: {
  close: () => void
  planned?: { name: string; slot: string }
}) {
  const { t, db, update, day, today, notify } = useApp()
  return (
    <Modal title={t('Registra attività', 'Log activity')} close={close}>
      <Form
        onSave={(d) => {
          update({
            sessions: [
              ...db.sessions,
              {
                id: id(),
                day: val(d, 'day'),
                slot: planned?.slot ?? matchSlot(db, val(d, 'day'), 'a:' + val(d, 'name')),
                name: val(d, 'name'),
                seconds: n(d, 'time') * 60,
                km: n(d, 'km'),
                notes: val(d, 'notes'),
                exercises: [],
              },
            ],
          })
          close()
          notify(t('Attività registrata', 'Activity logged'))
        }}
      >
        <Field
          label={t('Attività', 'Activity')}
          name="name"
          defaultValue={planned?.name}
          placeholder={t('Nuoto', 'Swimming')}
        />
        <Field
          label={t('Data', 'Date')}
          type="date"
          name="day"
          max={today}
          min={planned ? today : undefined}
          defaultValue={day > today ? today : day}
        />
        <div className="two">
          <NumberBox name="time" min={1} max={1440} label={t('Durata (min)', 'Duration (min)')} />
          <NumberBox name="km" step="any" label={t('Distanza (km)', 'Distance (km)')} required={false} />
        </div>
        <label>
          {t('Note', 'Notes')}
          <textarea name="notes" maxLength={4000} />
        </label>
      </Form>
    </Modal>
  )
}
