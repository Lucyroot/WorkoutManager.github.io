import { Done } from './Done'
import { Habits } from './Habits'
import { QuickLog } from './QuickLog'
import { useState } from 'react'
import { Play, ChevronRight, Dumbbell, ListPlus, Plus } from 'lucide-react'
import { Title, Modal, useApp } from './ui'
import { sample } from './model'
import { Stats, exerciseInfo } from './Sport'
import { Energy, Water, Week } from './Summary'
import { Activity } from './Activity'
import { Agenda } from './Agenda'
import { occurrences } from './planning'
import { Landscape } from './Landscape'
export function Home() {
  const { t, db, go, day, run, today } = useApp()
  const [detail, show] = useState(false),
    [activity, log] = useState(false)
  const suggest =
    day === today &&
    !db.pausedDays.includes(day) &&
    !occurrences(db, day, today).length &&
    !db.sessions.some((s) => s.day === day)
  const personal = db.workouts.find((x) => x.exercises.length)
  const w = personal ?? sample(t)
  const start = () => {
    show(false)
    run({ workout: w })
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

      {suggest ? (
        <section className="hero">
          <Landscape />
          <div className="heroText">
            <div className="kicker">
              <Dumbbell />
              {personal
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
              <Done workout={w} hero />
              <button className="glass" onClick={() => show(true)}>
                {t('Dettagli', 'Details')}
                <ChevronRight />
              </button>
            </div>
          </div>
        </section>
      ) : (
        <Agenda />
      )}
      <div className="actions homeShortcuts">
        <QuickLog />
        <button
          className="icon"
          aria-label={t('Crea allenamento', 'Create workout')}
          title={t('Crea allenamento', 'Create workout')}
          onClick={() => go('sport', 'create')}
        >
          <Plus />
        </button>
        <button aria-label={t('Registra attività', 'Log activity')} onClick={() => log(true)}>
          <ListPlus />
          {t('Attività', 'Activity')}
        </button>
      </div>
      <div className="summary homeDay">
        <Energy open={() => go('nutrition')} add={() => go('nutrition', 'meal')} />
        <Habits home />
      </div>
      <Water compact />
      <Week home />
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
