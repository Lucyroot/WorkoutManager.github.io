import { useState } from 'react'
import { Play, ChevronRight, Dumbbell, ListPlus, Plus } from 'lucide-react'
import { Title, Modal, useApp } from './ui'
import { sample } from './model'
import { Stats, exerciseInfo, Activity } from './Sport'
import { Energy, Water, Week } from './Summary'
import { Landscape } from './Landscape'
export function Home() {
  const { t, db, go, day, run, today } = useApp()
  const [detail, show] = useState(false),
    [activity, log] = useState(false)
  const slots = db.schedule.filter((s) => s.day === day)
  const slot = slots[0]
  const personal = db.workouts.find((x) => (slot ? x.id === slot.workout : x.exercises.length > 0))
  const w = personal ?? sample(t)
  const start = () => {
    show(false)
    run({ workout: w, slot: slot?.id })
  }
  return (
    <>
      <Title>
        {day !== today
          ? t('Riepilogo', 'Daily overview')
          : db.profile.name
            ? t('Ciao, ', 'Hello, ') + db.profile.name
            : t('La mia giornata', 'My day')}
      </Title>
      <section className="hero">
        <Landscape />
        <div className="heroText">
          <div className="kicker">
            <Dumbbell />
            {slot
              ? t('In programma', 'Scheduled')
              : personal
                ? t('Dalla tua raccolta', 'From your library')
                : t('Allenamento suggerito', 'Suggested workout')}
          </div>
          <h2>{w.name}</h2>
          <Stats w={w} />
          <div className="actions">
            <button className="primary" onClick={start} disabled={!w.exercises.length}>
              <Play fill="currentColor" />
              {t('Inizia', 'Start')}
            </button>
            <button className="glass" onClick={() => show(true)}>
              {t('Dettagli', 'Details')}
              <ChevronRight />
            </button>
          </div>
        </div>
      </section>
      {slots.length > 1 && (
        <button className="link" onClick={() => go('sport')}>
          + {slots.length - 1} {t('in programma', 'scheduled')}
          <ChevronRight />
        </button>
      )}
      <div className="summary">
        <Energy add={() => go('nutrition', 'meal')} />
        <Water />
      </div>
      <Week home />
      <div className="actions">
        <button onClick={() => go('sport', 'create')}>
          <Plus />
          {t('Crea allenamento', 'Create workout')}
        </button>
        <button onClick={() => log(true)}>
          <ListPlus />
          {t('Registra attività', 'Log activity')}
        </button>
      </div>
      {detail && (
        <Modal title={w.name} close={() => show(false)}>
          {w.exercises.map((e, i) => (
            <div className="line" key={i}>
              <strong>
                {i + 1}. {e.name}
              </strong>
              <small>{exerciseInfo(e, t)}</small>
              <small>{e.notes}</small>
            </div>
          ))}
          <button className="primary" onClick={start} disabled={!w.exercises.length}>
            <Play />
            {t('Inizia', 'Start')}
          </button>
        </Modal>
      )}
      {activity && <Activity close={() => log(false)} />}
    </>
  )
}
