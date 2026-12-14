import { createClient } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { Field, Form, useApp, val } from './ui'
import { download } from './storage'
import { openVault, seal } from './vault'
const client = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, {
  auth: { persistSession: false, detectSessionInUrl: false },
})
type Version = { revision: number; created_at: string }
export default function Sync() {
  const { db, t, notify, update } = useApp()
  const [user, set] = useState(''),
    [email, to] = useState(''),
    [password, key] = useState('')
  const [history, list] = useState<Version[]>()
  const [busy, wait] = useState(false)
  async function attempt(action: () => Promise<void>) {
    wait(true)
    try {
      await action()
    } catch {
      notify(
        t(
          'Operazione non riuscita. Controlla rete, codice, versione e passphrase.',
          'Action failed. Check connection, code, version and passphrase.',
        ),
      )
    } finally {
      wait(false)
    }
  }
  async function refresh() {
    const { data, error } = await client
      .from('wm_snapshots')
      .select('revision,created_at')
      .order('revision', { ascending: false })
      .limit(5)
    if (error) throw error
    list(data)
  }
  useEffect(() => {
    let alive = true
    client.auth.getUser().then(({ data }) => {
      if (alive && data.user) {
        set(data.user.id)
        to(data.user.email ?? '')
        void attempt(refresh)
      }
    })
    return () => {
      alive = false
    }
  }, [])
  if (!user)
    return (
      <>
        <small>
          {t(
            'Solo su richiesta. Supabase riceverà email e copie cifrate. La sessione termina alla chiusura o ricarica.',
            'On demand only. Supabase will receive your email and encrypted snapshots. Reload or close to end the session.',
          )}
        </small>
        {email ? (
          <>
            <div>{email}</div>
            <Form
              disabled={busy}
              label={t('Accedi', 'Sign in')}
              onSave={(d) =>
                void attempt(async () => {
                  const { data, error } = await client.auth.verifyOtp({
                    email,
                    token: val(d, 'code'),
                    type: 'email',
                  })
                  if (error || !data.user) throw error
                  set(data.user.id)
                  await refresh()
                })
              }
            >
              <Field name="code" inputMode="numeric" label={t('Codice via email', 'Email code')} />
            </Form>
            <button onClick={() => to('')} disabled={busy}>
              {t('Cambia email', 'Change email')}
            </button>
          </>
        ) : (
          <Form
            disabled={busy}
            label={t('Richiedi codice', 'Send sign-in code')}
            onSave={(d) =>
              void attempt(async () => {
                const email = val(d, 'email')
                const { error } = await client.auth.signInWithOtp({ email })
                if (error) throw error
                to(email)
              })
            }
          >
            <Field name="email" type="email" label="Email" />
          </Form>
        )}
      </>
    )
  const upload = async () => {
    if (
      !history ||
      !confirm(
        t(
          'Salvare sul cloud una nuova copia completa di questo dispositivo?',
          'Save a complete new copy from this device to the cloud?',
        ),
      )
    )
      return
    const { error } = await client
      .from('wm_snapshots')
      .insert({
        owner: user,
        revision: (history[0]?.revision ?? 0) + 1,
        ciphertext: await seal(db, password),
      })
    await refresh()
    if (error) throw error
    notify(t('Copia cifrata salvata', 'Encrypted copy saved'))
  }
  const pull = async (revision: number) => {
    const { data, error } = await client
      .from('wm_snapshots')
      .select('ciphertext')
      .eq('revision', revision)
      .single()
    if (error) throw error
    const copy = await openVault(data.ciphertext, password)
    if (
      confirm(
        t(
          'Sostituire tutti i dati locali con questa copia? Verrà scaricato un backup locale in chiaro.',
          'Replace all local data with this snapshot? An unencrypted local backup will download.',
        ),
      )
    ) {
      download(db, 'before-sync.json')
      update(copy)
    }
  }
  return (
    <>
      <strong>{email}</strong>
      <small>
        {t(
          'Sincronizzazione manuale. Scarica la versione desiderata prima di modificare su un altro dispositivo. Le copie non si uniscono. Conserva la passphrase, non è recuperabile.',
          'Manual sync. Download the desired version before editing on another device. Snapshots do not merge. Keep your passphrase safe, it cannot be recovered.',
        )}
      </small>
      <Field
        label={t('Passphrase (min. 12 caratteri)', 'Passphrase (min. 12 characters)')}
        type="password"
        autoComplete="off"
        value={password}
        onChange={(e) => key(e.target.value)}
      />
      <button disabled={busy || password.length < 12 || !history} onClick={() => void attempt(upload)}>
        {t('Salva copia sul cloud', 'Upload snapshot')}
      </button>
      <button disabled={busy} onClick={() => void attempt(refresh)}>
        {t('Aggiorna elenco', 'Refresh list')}
      </button>
      {history?.map((h) => (
        <button
          key={h.revision}
          disabled={busy || password.length < 12}
          onClick={() => void attempt(() => pull(h.revision))}
        >
          {t('Ripristina', 'Restore')} #{h.revision} ·{' '}
          {new Date(h.created_at).toLocaleString(db.profile.lang)}
        </button>
      ))}
      <button
        disabled={busy}
        onClick={() =>
          void attempt(async () => {
            if (!confirm(t('Eliminare tutte le copie cloud?', 'Delete all cloud copies?'))) return
            const { error } = await client.from('wm_snapshots').delete().eq('owner', user)
            if (error) throw error
            await refresh()
          })
        }
      >
        {t('Elimina copie cloud', 'Delete cloud copies')}
      </button>
      <button
        disabled={busy}
        onClick={() =>
          void attempt(async () => {
            await client.auth.signOut({ scope: 'local' })
            set('')
            to('')
            key('')
            list(undefined)
          })
        }
      >
        {t('Disconnetti', 'Sign out')}
      </button>
    </>
  )
}
