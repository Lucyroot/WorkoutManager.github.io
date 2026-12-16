import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const click = (p: Page, name: string) => button(p, name).click()
const nav = (p: Page, name: string) => p.locator('nav').getByText(name, { exact: true }).click()
const fill = (p: Page, name: string, value: string) => p.getByLabel(name, { exact: true }).fill(value)
const save = (p: Page) => p.locator('dialog').getByText('Salva', { exact: true }).click()
const backup = async (p: Page) => {
  const dl = p.waitForEvent('download')
  await click(p, 'Backup completo')
  return JSON.parse(await readFile(await (await dl).path(), 'utf8'))
}
const legacy = [
  {
    name: 'Mercoledì',
    exercises: [{ name: 'Plank', preparationTime: 1, exerciseTime: 2, restTime: 1, cycles: 1 }],
  },
]
test.beforeEach(async ({ page }) => {
  page.setDefaultTimeout(4500)
  page.on('pageerror', (err) => {
    throw err
  })
  page.on('dialog', (d) => d.accept())
})
test('legacy migration once, timed player, history, import and export', async ({ page: p }) => {
  await p.addInitScript((data) => localStorage.setItem('workouts', JSON.stringify(data)), legacy)
  await p.goto('/')
  await expect(p.locator('.hero h2')).toHaveText('Mercoledì')
  await click(p, 'Inizia')
  await click(p, 'Pausa')
  await p.waitForTimeout(1200)
  await expect(p.locator('.clock')).toHaveText('1')
  await click(p, 'Riprendi')
  await expect(p.locator('dialog')).toHaveCount(0, { timeout: 7000 })
  await nav(p, 'Progressi')
  await expect(p.getByText('Mercoledì')).toBeVisible()
  await p.reload()
  await nav(p, 'Sport')
  await expect(p.locator('article')).toHaveCount(1)
  const download = p.waitForEvent('download')
  await click(p, 'Esporta allenamenti')
  const file = await (await download).path()
  await p.locator('input[type=file]').setInputFiles(file)
  await expect(p.locator('article')).toHaveCount(2)
  expect(await p.evaluate(() => JSON.parse(localStorage.workouts))).toEqual(legacy)
  await p.locator('article').first().getByRole('button', { name: 'Avvia' }).click()
  await click(p, 'Esci')
  await expect(p.getByRole('dialog', { name: 'Uscire dall’allenamento?' })).toBeVisible()
  await click(p, 'Esci')
  await expect(p.locator('dialog')).toHaveCount(0)
})
test('both exit controls work in a preview that blocks native confirmations', async ({ page: p }) => {
  await p.setViewportSize({ width: 320, height: 640 })
  await p.route('**/preview', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<meta name="viewport" content="width=device-width">
        <iframe width="300" height="590" sandbox="allow-scripts allow-same-origin" src="/"></iframe>`,
    }),
  )
  await p.goto('/preview')
  const app = p.frameLocator('iframe')
  const tap = (name: string) => app.getByRole('button', { name, exact: true }).tap()
  const confirmation = app.getByRole('dialog', { name: 'Uscire dall’allenamento?' })
  await tap('Inizia')
  await tap('Esci')
  await expect(confirmation).toBeVisible()
  await p.waitForTimeout(1200)
  await tap('Annulla')
  await expect(app.locator('.clock')).toHaveText('10')
  await expect(app.locator('.clock')).toHaveText('9')
  await tap('Esci')
  await expect(confirmation).toBeVisible()
  await tap('Esci')
  await expect(app.locator('dialog')).toHaveCount(0)

  await tap('Cambia tema')
  await tap('Inizia')
  await tap('Pausa')
  await tap('Chiudi')
  await expect(confirmation).toBeVisible()
  await tap('Annulla')
  await expect(app.getByRole('button', { name: 'Riprendi' })).toBeVisible()
  await tap('Chiudi')
  await expect(confirmation).toBeVisible()
  await tap('Esci')
  await expect(app.locator('dialog')).toHaveCount(0)
  await app.getByRole('navigation').getByRole('button', { name: 'Progressi' }).tap()
  await expect(app.getByText('Nessuna attività registrata.')).toBeVisible()
})
test('group, program, workout, scheduled manual set and progress', async ({ page: p }) => {
  await p.goto('/')
  await nav(p, 'Sport')
  await click(p, 'Organizza')
  await fill(p, 'Nome', 'Nuoto')
  await click(p, 'Crea')
  await click(p, 'Programmi')
  await fill(p, 'Nome', 'Resistenza')
  await p.getByRole('combobox', { name: 'Categoria', exact: true }).selectOption({ label: 'Nuoto' })
  await click(p, 'Crea')
  await click(p, 'Chiudi')
  await click(p, 'Crea allenamento')
  await fill(p, 'Nome', 'Vasche')
  await p.getByRole('checkbox', { name: 'Resistenza' }).check()
  await save(p)
  await click(p, 'Aggiungi esercizio')
  await fill(p, 'Esercizio', 'Stile libero')
  await click(p, 'A ripetizioni')
  await expect(p.locator('dialog input[name=preparationTime], dialog input[name=restTime]')).toHaveCount(
    0,
  )
  await fill(p, 'Ripetizioni', '10')
  await expect(p.getByLabel('Durata (s)')).toHaveCount(0)
  await fill(p, 'Serie', '2')
  await save(p)
  await p.getByLabel('Categorie', { exact: true }).selectOption({ label: 'Nuoto' })
  await click(p, 'Pianifica')
  await p.locator('dialog button.primary').click()
  await click(p, 'Avvia Vasche')
  await expect(p.locator('.clock')).toHaveCount(0)
  await click(p, 'Serie fatta')
  await click(p, 'Esercizio fatto')
  await expect(p.getByText('In programma')).toHaveCount(0)
  await nav(p, 'Progressi')
  await expect(p.getByText('Vasche')).toBeVisible()
  await click(p, 'Aggiungi misura')
  await fill(p, 'Peso (kg)', '72.5')
  await save(p)
  await expect(p.getByText('72.5 kg', { exact: true })).toBeVisible()
  await nav(p, 'Profilo')
  const db = await backup(p)
  expect(db.sessions[0].exercises[0].reps).toBe(10)
  expect(db.workouts[0].programs).toEqual([db.programs[0].id])
})
test('offline catalog, recipe, meal, water, backup/restore, language', async ({ page: p, context }) => {
  await p.goto('/')
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await context.setOffline(true)
  await p.reload()
  await click(p, '+ 250 ml')
  await nav(p, 'Alimentazione')
  await click(p, 'Nuovo piatto')
  await fill(p, 'Nome piatto', 'Frullato')
  await click(p, 'Aggiungi ingrediente')
  await fill(p, 'Cerca alimento', 'banana')
  await p.locator('.results button').first().click()
  await fill(p, 'Quantità (g)', '200')
  await save(p)
  await fill(p, 'Peso finale (g), facoltativo', '200')
  await save(p)
  await click(p, 'Aggiungi Colazione')
  await fill(p, 'Cerca alimento', 'Frullato')
  await p.locator('.results button').first().click()
  await save(p)
  await expect(p.locator('.ring strong')).toHaveText('89')
  await nav(p, 'Profilo')
  const db = await backup(p)
  expect(db.drinks[0].ml).toBe(250)
  expect(db.foods[0].ingredients).toHaveLength(1)
  await p.getByLabel('Lingua').selectOption('en')
  await click(p, 'Light')
  await expect(p.locator('main')).toHaveAttribute('aria-busy', 'false')
  await p.reload()
  await nav(p, 'Profile')
  await expect(p.locator('html')).toHaveAttribute('data-theme', 'light')
  await p
    .locator('input[type=file]')
    .setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  await expect(p.getByRole('status')).toContainText('Invalid backup')
  await p.locator('input[type=file]').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(db)),
  })
  await expect(p.locator('html')).toHaveAttribute('lang', 'it')
  await nav(p, 'Home')
  await expect(p.locator('.ring strong')).toHaveText('89')
})
test('custom code, barcode lookup with simulated response and local reuse', async ({ page: p }) => {
  await p.route('https://world.openfoodfacts.org/**', (r) =>
    r.fulfill({
      json: {
        product: {
          product_name: 'Yogurt test',
          nutriments: { 'energy-kcal_100g': 80, proteins_100g: 7, carbohydrates_100g: 6, fat_100g: 3 },
        },
      },
    }),
  )
  await p.goto('/')
  await nav(p, 'Alimentazione')
  await click(p, 'Scansiona')
  await fill(p, 'Codice a barre', '8000000000002')
  await click(p, 'Cerca su Open Food Facts')
  await expect(p.getByLabel('Nome alimento')).toHaveValue('Yogurt test')
  await save(p)
  await save(p)
  await expect(p.locator('.ring strong')).toHaveText('80')
  await click(p, 'Scansiona')
  await fill(p, 'Codice a barre', '8000000000002')
  await click(p, 'Yogurt test')
  await save(p)
  await expect(p.locator('.ring strong')).toHaveText('160')
})
test('mobile and desktop layouts and local date navigation', async ({ page: p }) => {
  await p.goto('/')
  await click(p, '+ 500 ml')
  await click(p, 'Giorno precedente')
  await expect(p.locator('.waterLevel strong')).toHaveText('0')
  await click(p, 'Oggi')
  await expect(p.locator('.waterLevel strong')).toHaveText('500')
  for (const width of [320, 360, 390, 430, 768, 881, 960, 1280]) {
    await p.setViewportSize({ width, height: width === 768 ? 375 : 810 })
    for (const name of ['Sport', 'Alimentazione', 'Progressi', 'Profilo', 'Home']) {
      await nav(p, name)
      expect(await p.evaluate(() => document.documentElement.scrollWidth), name + ' ' + width).toBe(
        width,
      )
    }
  }
})
test('ZXing reads an EAN-13 in a simulated camera stream', async ({ page: p }) => {
  await p.addInitScript(() => {
    // 4006381333931, EAN-13. A real decoder reads the bars from a video element.
    const left = [
      '0001101',
      '0011001',
      '0010011',
      '0111101',
      '0100011',
      '0110001',
      '0101111',
      '0111011',
      '0110111',
      '0001011',
    ]
    const complement = (s: string) => Array.from(s, (b) => (b === '1' ? '0' : '1')).join('')
    const code = '4006381333931'
    const canvas = document.createElement('canvas')
    canvas.width = 600
    canvas.height = 300
    const c = canvas.getContext('2d')!
    let bits = '101'
    for (let i = 1; i <= 6; i++) {
      const v = left[Number(code[i])]
      bits += 'LGLLGG'[i - 1] === 'L' ? v : complement(v).split('').reverse().join('')
    }
    bits += '01010'
    for (let i = 7; i <= 12; i++) bits += complement(left[Number(code[i])])
    bits += '101'
    navigator.mediaDevices.getUserMedia = async () => {
      const stream = canvas.captureStream(10)
      const interval = setInterval(() => {
        if (!stream.active) {
          clearInterval(interval)
          return
        }
        c.fillStyle = '#fff'
        c.fillRect(0, 0, 600, 300)
        c.fillStyle = '#000'
        Array.from(bits, (b, i) => {
          if (b === '1') c.fillRect(62 + i * 5, 32, 5, 220)
        })
      }, 100)
      return stream
    }
  })
  await p.goto('/')
  await nav(p, 'Alimentazione')
  await click(p, 'Scansiona')
  await click(p, 'Apri fotocamera')
  await expect(p.getByLabel('Codice a barre')).toHaveValue('4006381333931', { timeout: 8000 })
  await expect(p.locator('video')).toHaveCount(0)
})
test('conflicting tabs never overwrite, account estimate, activity and goals', async ({
  page: p,
  context,
}) => {
  await p.goto('/')
  await nav(p, 'Profilo')
  const other = await context.newPage()
  await other.goto('/')
  await expect(other.locator('h1')).toBeVisible()
  await click(p, 'Stima fabbisogno')
  await fill(p, 'Età', '25')
  await fill(p, 'Altezza (cm)', '165')
  await fill(p, 'Peso (kg)', '60')
  await click(p, 'Calcola')
  await click(p, 'Usa come obiettivo calorico')
  await nav(p, 'Home')
  await expect(p.locator('.ring')).toContainText('1614')
  await click(p, 'Registra attività')
  await fill(p, 'Attività', 'Arrampicata')
  await fill(p, 'Durata (min)', '60')
  await save(p)
  await expect(p.locator('.weekSummary')).toContainText('60 min')
  await expect(p.locator('main')).toHaveAttribute('aria-busy', 'false')
  await click(other, '+ 250 ml')
  await expect(other.getByRole('alert')).toBeVisible()
  await p.reload()
  await expect(p.locator('.waterLevel strong')).toHaveText('0')
})
test('damaged legacy archive requires opt-in and keeps original rows', async ({ page: p }) => {
  await p.addInitScript(
    (data) => localStorage.setItem('workouts', JSON.stringify(data)),
    [...legacy, { name: 'bad' }],
  )
  await p.goto('/')
  await click(p, 'Continua con le schede valide')
  await expect(p.locator('.hero h2')).toHaveText('Mercoledì')
  expect(await p.evaluate(() => JSON.parse(localStorage.workouts))).toHaveLength(2)
})
test('edit and reorder exercises, then remove a workout without affecting another', async ({
  page: p,
}) => {
  await p.goto('/')
  await nav(p, 'Sport')
  await click(p, 'Usa modello')
  await click(p, 'Modifica Squat')
  await fill(p, 'Carico (kg)', '14.5')
  await fill(p, 'Note', 'Controllo')
  await save(p)
  await button(p, 'Sposta su').nth(1).click()
  await expect(p.locator('.exerciseRow').first()).toContainText('14.5 kg')
  await click(p, 'Elimina Squat')
  await expect(p.locator('.exerciseRow')).toHaveCount(5)
  await click(p, 'Crea allenamento')
  await fill(p, 'Nome', 'Nuova')
  await save(p)
  await click(p, 'Elimina Nuova')
  await expect(p.locator('article')).toHaveCount(1)
  await expect(p.locator('main')).toHaveAttribute('aria-busy', 'false')
  await p.reload()
  await click(p, 'Dettagli')
  await expect(p.locator('dialog')).not.toContainText('Squat')
})
test('weekly options, changing one day and deleting a series preserve completed activity', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 320, height: 740 })
  await p.goto('/')
  await click(p, 'Cambia tema')
  await nav(p, 'Sport')
  await click(p, 'Nuovo piano')
  const choose = (name: string, value: string) =>
    p.getByRole('combobox', { name, exact: true }).selectOption(value)
  await choose('Cosa vuoi fare?', 'mix')
  await fill(p, 'Nome', 'Cardio')
  await p.locator('textarea').fill('Nuoto, Bici')
  await choose('Ripeti', 'weekly')
  await click(p, 'Pianifica')
  await nav(p, 'Home')
  await click(p, 'Scegli')
  await p.locator('dialog button').filter({ hasText: 'Bici' }).click()
  await expect(p.locator('main')).toHaveAttribute('aria-busy', 'false')
  await p.reload()
  await click(p, 'Registra Bici')
  await fill(p, 'Durata (min)', '30')
  await save(p)
  await expect(p.locator('.agenda')).toContainText('Bici')
  await expect(p.locator('.agenda')).not.toContainText('Cardio')
  await nav(p, 'Sport')
  await click(p, 'Settimana successiva')
  await click(p, 'Gestisci Cardio')
  await click(p, 'Modifica solo questa data')
  await choose('Cosa vuoi fare?', 'rest')
  await save(p)
  await expect(p.locator('.agenda')).toContainText('Riposo')
  await click(p, 'Settimana successiva')
  await click(p, 'Gestisci Cardio')
  await click(p, 'Elimina')
  await click(p, 'Elimina tutta la serie')
  await click(p, 'Oggi')
  await expect(p.locator('.agenda')).toContainText('Bici')
  await expect(p.locator('.agenda')).not.toContainText('Cardio')
  await click(p, 'Settimana precedente')
  await expect(p.locator('.agenda')).toContainText('Nessuna attività svolta')
})
test('a recurring category can be completed directly from the library and edited as a series', async ({
  page: p,
}) => {
  await p.goto('/')
  await nav(p, 'Sport')
  await click(p, 'Organizza')
  await fill(p, 'Nome', 'Braccia')
  await click(p, 'Crea')
  await click(p, 'Chiudi')
  await p.getByLabel('Categorie', { exact: true }).selectOption({ label: 'Braccia' })
  await click(p, 'Crea allenamento')
  await fill(p, 'Nome', 'Trazioni')
  await save(p)
  await click(p, 'Aggiungi esercizio')
  await fill(p, 'Esercizio', 'Presa larga')
  await click(p, 'Libero')
  await save(p)
  await click(p, 'Nuovo piano')
  const choose = (name: string, value: string) =>
    p.getByRole('combobox', { name, exact: true }).selectOption(value)
  await choose('Cosa vuoi fare?', 'category')
  await choose('Ripeti', 'weekly')
  await p.locator('dialog button.primary').click()
  await expect(p.locator('.agenda')).toContainText('Braccia')
  await p.locator('article').getByRole('button', { name: 'Avvia', exact: true }).click()
  await click(p, 'Esercizio fatto')
  await expect(p.locator('.agendaItem')).toHaveCount(0)
  await click(p, 'Settimana successiva')
  await click(p, 'Gestisci Braccia')
  await click(p, 'Modifica tutta la serie')
  await choose('Come scegliere', 'rotation')
  await save(p)
  await expect(p.locator('.agendaItem')).toContainText('Trazioni')
  await expect(p.locator('.agendaItem')).toContainText('Rotazione')
  await click(p, 'Oggi')
  await expect(p.locator('.agenda')).toContainText('Trazioni')
})

test('reuse a single exercise, extend today only', async ({ page: p }) => {
  await p.setViewportSize({ width: 320, height: 680 })
  await p.goto('/')
  await click(p, 'Cambia tema')
  await nav(p, 'Sport')
  await click(p, 'Libreria esercizi')
  await click(p, 'Nuovo esercizio')
  await click(p, 'Libero')
  await fill(p, 'Esercizio', 'Cobra')
  await fill(p, 'Obiettivo o gruppo', 'Apertura petto')
  await save(p)
  await fill(p, 'Cerca per nome o obiettivo', 'petto')
  await click(p, 'Avvia singolo')
  await click(p, 'Esercizio fatto')
  await click(p, 'Crea allenamento')
  await fill(p, 'Nome', 'Yoga')
  await save(p)
  await click(p, 'Dalla libreria')
  await click(p, 'Aggiungi')
  await p.locator('article').getByRole('button', { name: 'Avvia', exact: true }).click()
  await click(p, '+ Solo per oggi')
  await click(p, 'Nuovo esercizio')
  await click(p, 'Libero')
  await fill(p, 'Esercizio', 'Affondi')
  await save(p)
  await click(p, 'Esercizio fatto')
  await expect(p.locator('.player h2')).toContainText('Affondi')
  await click(p, 'Esercizio fatto')
  await nav(p, 'Profilo')
  const db = await backup(p)
  expect(db.library).toHaveLength(2)
  expect(db.workouts[0].exercises).toHaveLength(1)
  expect(db.sessions[1].exercises).toHaveLength(2)
})
test('new ingredient without losing the dish draft', async ({ page: p }) => {
  await p.goto('/')
  await nav(p, 'Alimentazione')
  await click(p, 'Nuovo piatto')
  await fill(p, 'Nome piatto', 'Piatto misto')
  await click(p, 'Aggiungi ingrediente')
  await fill(p, 'Cerca alimento', 'banana')
  await p.locator('.results button').first().click()
  await save(p)
  await p.locator('dialog').getByRole('button', { name: 'Crea alimento', exact: true }).click()
  await fill(p, 'Nome alimento', 'Crema')
  for (const name of ['kcal', 'p', 'c', 'f'])
    await p.locator('dialog input[name="' + name + '"]').fill(name === 'kcal' ? '100' : '5')
  await save(p)
  await save(p)
  await click(p, 'Modifica quantità Crema')
  await fill(p, 'Quantità (g)', '50')
  await save(p)
  await save(p)
  await nav(p, 'Profilo')
  const db = await backup(p)
  expect(db.foods[0].name).toBe('Piatto misto')
  expect(db.foods[0].yield).toBe(150)
  expect(db.foods[1].name).toBe('Crema')
})

test('log a scheduled sheet plus squat sets from home as one session', async ({ page: p }) => {
  await p.setViewportSize({ width: 320, height: 640 })
  await p.addInitScript((data) => localStorage.setItem('workouts', JSON.stringify(data)), legacy)
  await p.goto('/')
  await nav(p, 'Sport')
  await p.locator('article').getByText('Mercoledì', { exact: true }).click()
  await click(p, 'Pianifica')
  await p.locator('dialog button.primary').click()
  await nav(p, 'Home')
  await expect(p.locator('.agenda .landscape svg')).toBeVisible()
  await click(p, 'Fatto')
  await expect(p.locator('.agendaItem')).toHaveCount(0)
  await expect(p.locator('dialog')).toHaveCount(0)
  await click(p, 'Annulla fatto')
  await expect(p.locator('.agendaItem')).toHaveCount(1)
  await click(p, 'Già fatto oggi')
  await p.locator('.quickOption').filter({ hasText: 'In programma oggi' }).click()
  await fill(p, 'Cerca o scrivi un esercizio', 'Squat 3x10')
  await expect(p.locator('dialog')).toContainText('Squat 3 × 10')
  expect(await p.locator('dialog').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await click(p, 'Registra oggi')
  await expect(p.locator('.agendaItem')).toHaveCount(0)
  await expect(p.locator('.agenda')).toContainText('Mercoledì + Squat 3 × 10')
  await expect(p.locator('.agenda')).not.toContainText('0 s')
  for (const width of [320, 1374]) {
    await p.setViewportSize({ width, height: 900 })
    await expect(p.locator('.agenda .landscape svg')).toBeVisible()
    await expect(p.locator('.agenda')).toContainText('Attività svolte')
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await click(p, 'Cambia tema')
  }
  await nav(p, 'Profilo')
  const db = await backup(p)
  expect(db.sessions).toHaveLength(1)
  expect(db.sessions[0].slot).toBeTruthy()
  expect(db.sessions[0].workoutId).toBe(db.workouts[0].id)
  expect(db.sessions[0].exercises[1]).toMatchObject({ name: 'Squat', cycles: 3, reps: 10 })
  expect(db.workouts[0].exercises).toHaveLength(1)
})

test('quick log standalone sets, reuse recent exercises and cancel', async ({ page: p }) => {
  await p.goto('/')
  await click(p, 'Cambia tema')
  await nav(p, 'Sport')
  await click(p, 'Già fatto oggi')
  const field = 'Cerca o scrivi un esercizio'
  await fill(p, field, 'Squat 0x10')
  await expect(button(p, 'Registra oggi')).toBeDisabled()
  await fill(p, field, 'Squat 3x10 42,5kg')
  await click(p, 'Altro esercizio')
  await fill(p, field, 'Affondi 2x8')
  await fill(p, 'Minuti (facoltativi)', '20')
  await click(p, 'Registra oggi')
  await click(p, 'Già fatto oggi')
  await click(p, 'Squat 3 × 10 42.5 kg')
  await click(p, 'Rimuovi Squat')
  await expect(button(p, 'Registra oggi')).toBeDisabled()
  await click(p, 'Chiudi')
  await nav(p, 'Profilo')
  const db = await backup(p)
  expect(db.sessions).toHaveLength(1)
  expect(db.sessions[0].seconds).toBe(1200)
  expect(db.sessions[0].exercises).toHaveLength(2)
  expect(db.sessions[0].exercises[0].kg).toBe(42.5)
})

test('personal details, per-set results, custom metrics and progress exports offline', async ({
  page: p,
  context,
}) => {
  await p.setViewportSize({ width: 320, height: 680 })
  await p.goto('/')
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await p.reload()
  await context.setOffline(true)
  await nav(p, 'Profilo')
  await click(p, 'Dati fisici e obiettivi')
  await fill(p, 'Data di nascita', '1990-01-01')
  await fill(p, 'Altezza (cm)', '180')
  await fill(p, 'Peso obiettivo (kg)', '73')
  await p.locator('dialog select[name=factor]').selectOption('1.55')
  await p.getByLabel('Forza', { exact: true }).check()
  await save(p)
  await click(p, 'Stima fabbisogno')
  await expect(p.getByLabel('Altezza (cm)')).toHaveValue('180')
  await expect(p.locator('dialog select[name=factor]')).toHaveValue('1.55')
  await click(p, 'Chiudi')
  await nav(p, 'Home')
  await click(p, 'Già fatto oggi')
  await fill(p, 'Cerca o scrivi un esercizio', 'Squat 3x10 40kg')
  await click(p, 'Registra oggi')
  await click(p, 'Serie e sensazioni')
  await p.locator('input[name="0-1r"]').fill('8')
  await p.locator('input[name="0-1k"]').fill('50')
  await p.locator('input[name="0-1e"]').fill('9')
  await fill(p, 'Fatica muscolare', '7')
  await fill(p, 'Sforzo', '8')
  await fill(p, 'Gruppi muscolari', 'Gambe')
  await p.locator('dialog select').selectOption('gym')
  await click(p, 'Parametro personalizzato')
  await fill(p, 'Parametro', 'Salti')
  await fill(p, 'Valore', '15')
  await save(p)
  await expect(p.locator('main')).toHaveAttribute('aria-busy', 'false')
  await p.reload()
  await nav(p, 'Progressi')
  await click(p, 'Corpo')
  await click(p, 'Aggiungi misura')
  await fill(p, 'Peso (kg)', '75')
  await fill(p, 'Braccio (cm)', '35')
  await save(p)
  await click(p, 'Prestazioni')
  await expect(p.locator('.insightGrid')).toContainText('1200 kg')
  await expect(p.locator('main')).toContainText('Salti')
  await click(p, 'Previsioni')
  await expect(p.locator('main')).toContainText('Dati insufficienti')
  const excel = p.waitForEvent('download')
  await click(p, 'Esporta periodo · Excel')
  const file = await excel
  expect(file.suggestedFilename()).toMatch(/xlsx$/)
  expect((await readFile(await file.path())).subarray(0, 2).toString()).toBe('PK')
  const csv = p.waitForEvent('download')
  await click(p, 'Esporta periodo · CSV')
  expect(await readFile(await (await csv).path(), 'utf8')).toContain('"8";"50";"0";"9"')
  await nav(p, 'Profilo')
  const db = await backup(p)
  expect(db.profile.personal.targets).toEqual(['strength'])
  expect(db.measurements[0].arms).toBe(35)
  expect(db.sessions[0].exercises[0].sets[1]).toMatchObject({ reps: 8, kg: 50, effort: 9 })
  expect(db.sessions[0].metrics[0].name).toBe('Salti')
})

test('date filters, bilingual projections and missing diary days', async ({ page: p }) => {
  await p.goto('/')
  await nav(p, 'Profilo')
  const db = await backup(p)
  const date = (i: number) => new Date(Date.UTC(2025, 9, i)).toISOString().slice(0, 10)
  for (let i = 0; i < 5; i++) {
    const day = date(1 + i * 7)
    db.measurements.push({ id: 'm' + i, day, kg: 80 - i * 0.5, waist: 0 })
    db.sessions.push({
      id: 's' + i,
      day,
      name: 'Gym',
      seconds: 1200,
      km: 0,
      notes: '',
      exercises: [
        {
          name: 'Press',
          cycles: 2,
          exerciseTime: 0,
          preparationTime: 0,
          restTime: 0,
          kg: 50 + i,
          reps: 8,
        },
      ],
    })
  }
  db.drinks = [{ id: 'd', day: date(29), ml: 500 }]
  db.profile.lang = 'en'
  db.profile.theme = 'light'
  await p.locator('input[type=file]').setInputFiles({
    name: 'demo.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(db)),
  })
  await nav(p, 'Progress')
  await fill(p, 'Date', date(29))
  await expect(p.locator('main')).toContainText('500 / 2000 ml')
  await click(p, 'Forecasts')
  await expect(p.locator('main')).toContainText('75 – 77 kg')
  await expect(p.locator('main')).toContainText('55.5 – 60.5 kg')
  await p.getByLabel('Period', { exact: true }).selectOption('7')
  await expect(p.locator('main')).toContainText('Insufficient')
  await p.getByLabel('Period', { exact: true }).selectOption('0')
  for (const w of [320, 1280]) {
    await p.setViewportSize({ width: w, height: 820 })
    for (const tab of ['Overview', 'Body', 'Performance', 'Nutrition', 'Forecasts']) {
      await p.locator('.progressTabs').getByText(tab, { exact: true }).click()
      expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    }
  }
})

test('climbing metrics and meal totals only use logged days', async ({ page: p }) => {
  await p.goto('/')
  await click(p, 'Registra attività')
  await fill(p, 'Attività', 'Arrampicata')
  await fill(p, 'Durata (min)', '90')
  await save(p)
  await click(p, 'Serie e sensazioni')
  await fill(p, 'Grado', '6a')
  await fill(p, 'Tentativi', '8')
  await fill(p, 'Vie completate', '5')
  await fill(p, 'Tempo attivo min', '30')
  await save(p)
  await nav(p, 'Progressi')
  await click(p, 'Prestazioni')
  await expect(p.locator('main')).toContainText('6a')
  await expect(p.locator('main')).toContainText('Vie completate')
  await p.locator('.progressTabs').getByText('Alimentazione').click()
  await expect(p.locator('main')).toContainText('Nessun pasto registrato')
  await nav(p, 'Profilo')
  const db = await backup(p)
  expect(db.sessions[0].sport).toBe('climb')
  expect(db.sessions[0].metrics.map((m: { value: number }) => m.value)).toEqual([8, 5, 30])
})

test('home shortcut uses local time, allows overrides, opens the diary and logs a workout without a timer', async ({
  page: p,
}) => {
  await p.clock.setFixedTime(new Date(2026, 2, 23, 13, 30))
  await p.goto('/')
  await click(p, 'Fatto')
  await expect(p.locator('.agenda')).toContainText('Circuito total body')
  await expect(p.locator('dialog')).toHaveCount(0)
  await click(p, 'Aggiungi pasto')
  const type = p.locator('dialog select').first()
  await expect(type).toHaveValue('lunch')
  await type.selectOption('dinner')
  await fill(p, 'Cerca alimento', 'banana')
  await p.locator('.results button').first().click()
  await expect(type).toHaveValue('dinner')
  await save(p)
  await nav(p, 'Home')
  await p.locator('.ring').click()
  await expect(p.locator('.meals section').filter({ hasText: 'Cena' })).toContainText(/banana/i)
  await p.clock.setFixedTime(new Date(2026, 2, 23, 17, 30))
  await click(p, 'Aggiungi pasto')
  await expect(type).toHaveValue('snack')
  await p.keyboard.press('Escape')
  await nav(p, 'Profilo')
  const db = await backup(p)
  expect(db.sessions).toHaveLength(1)
  expect(db.sessions[0]).toMatchObject({ seconds: 0, markedDone: true })
  expect(db.logs[0].meal).toBe('dinner')
})

test('learn lunch, opt into estimates, skip, adjust, undo and replace with a manual meal', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 320, height: 700 })
  await p.clock.setFixedTime(new Date(2026, 2, 23, 13, 30))
  await p.goto('/')
  await nav(p, 'Profilo')
  const db = await backup(p)
  db.logs = [1, 2, 3, 4].map((i) => ({
    id: 'day' + i,
    day: '2026-03-0' + i,
    name: 'Pane',
    grams: 100,
    meal: 'lunch',
    values: { kcal: 240, p: 9, c: 43, f: 3 },
  }))
  await p.locator('input[type=file]').setInputFiles({
    name: 'diary.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(db)),
  })
  await expect(p.locator('main')).toHaveAttribute('aria-busy', 'false')
  await nav(p, 'Home')
  await click(p, 'Configura automazione')
  await expect(p.getByRole('combobox', { name: 'Registrazione' })).toHaveValue('auto')
  await click(p, 'Salva abitudine')
  const estimate = p.locator('.energy .estimate')
  await expect(estimate).toContainText('+240 kcal')
  await expect(p.locator('.ring strong')).toHaveText('0')
  await click(p, 'Salta Pranzo')
  await expect(estimate).toHaveCount(0)
  await click(p, 'Ripristina')
  await expect(estimate).toContainText('+240 kcal')
  await p.locator('.habitRow summary').click()
  await click(p, 'Modifica porzioni')
  await fill(p, 'Pane (g)', '50')
  await click(p, 'Conferma pasto')
  await expect(p.locator('.ring strong')).toHaveText('120')
  await expect(estimate).toHaveCount(0)
  await click(p, 'Annulla conferma')
  await expect(estimate).toContainText('+240 kcal')
  await click(p, 'Cambia tema')
  expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await click(p, 'Aggiungi pasto')
  await fill(p, 'Cerca alimento', 'banana')
  await p.locator('.results button').first().click()
  await save(p)
  await expect(estimate).toHaveCount(0)
  await nav(p, 'Profilo')
  const current = await backup(p)
  expect(current.mealMarks).toEqual([])
  expect(current.mealHabits[0].items[0].grams).toBe(100)
  expect(current.logs).toHaveLength(5)
  expect(current.logs.at(-1)).toMatchObject({ day: '2026-03-23', meal: 'lunch' })
})
test('manual habit stays in Add meal while assisted meals can be confirmed together offline', async ({
  page: p,
  context,
}) => {
  await p.clock.setFixedTime(new Date(2026, 2, 23, 13, 30))
  await p.goto('/')
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await context.setOffline(true)
  await nav(p, 'Profilo')
  const db = await backup(p)
  db.profile.lang = 'en'
  db.profile.theme = 'light'
  db.mealHabits = ['lunch', 'dinner', 'breakfast'].map((meal) => ({
    id: meal,
    meal,
    weekdays: [0],
    mode: meal === 'lunch' ? 'manual' : 'assisted',
    items: [{ name: 'Toast', grams: 100, values: { kcal: 100, p: 1, c: 2, f: 3 } }],
  }))
  await p.locator('input[type=file]').setInputFiles({
    name: 'diary.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(db)),
  })
  await expect(p.locator('html')).toHaveAttribute('lang', 'en')
  await nav(p, 'Home')
  await expect(p.locator('.habitRow')).toHaveCount(2)
  await click(p, 'Confirm all meals (2)')
  await expect(p.locator('.ring strong')).toHaveText('200')
  await click(p, 'Undo confirmation')
  await expect(p.locator('.ring strong')).toHaveText('0')
  await click(p, 'Confirm all meals (2)')
  await click(p, 'Add meal')
  await p.getByRole('button', { name: /Log usual meal/ }).click()
  await expect(p.locator('.ring strong')).toHaveText('300')
  await expect(p.locator('main')).toHaveAttribute('aria-busy', 'false')
  await p.reload()
  await expect(p.locator('.ring strong')).toHaveText('300')
  await expect(p.locator('.habitRow')).toHaveCount(0)
})

test('compose a mixed workout offline, edit one copy and recalculate active kcal from actual sets', async ({
  page: p,
  context,
}) => {
  await p.setViewportSize({ width: 320, height: 680 })
  await p.goto('/')
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await context.setOffline(true)
  await p.reload()
  await nav(p, 'Progressi')
  await click(p, 'Corpo')
  await click(p, 'Aggiungi misura')
  await fill(p, 'Peso (kg)', '80')
  await save(p)
  await nav(p, 'Sport')
  await click(p, 'Crea allenamento')
  await fill(p, 'Nome', 'Equilibrio')
  await click(p, 'Scegli esercizi')
  await p.locator('.movementPick').first().click()
  const category = p.getByLabel('Categoria esercizi')
  await category.selectOption('yoga')
  await fill(p, 'Cerca nel catalogo', 'chest opening')
  await p.locator('.movementPick').filter({ hasText: 'Cobra pose' }).click()
  await click(p, 'Azzera filtri')
  await category.selectOption('physio')
  const first = p.locator('.movementPick').first()
  await expect(first).toContainText('Libero')
  await expect(first).not.toContainText('kcal')
  await first.click()
  expect(
    await p
      .locator('dialog')
      .last()
      .evaluate((d) => d.scrollWidth <= d.clientWidth),
  ).toBe(true)
  await click(p, 'Aggiungi alla scheda (3)')
  await expect(p.locator('input[name=name]')).toHaveValue('Equilibrio')
  await click(p, 'Modifica Squat')
  await p.locator('.estimateOptions summary').click()
  await fill(p, 'Secondi per ripetizione', '4')
  await p.getByRole('dialog', { name: 'Modifica esercizio' }).getByText('Salva', { exact: true }).click()
  await expect(p.locator('dialog .expenditure')).toContainText('Stima parziale · 2/3')
  await click(p, 'Salva')
  await expect(p.locator('article .exerciseRow')).toHaveCount(3)
  await expect(p.locator('article .exerciseRow').first()).toContainText('4 s/rip.')
  await nav(p, 'Home')
  await click(p, 'Fatto')
  await expect(p.locator('.agenda .expenditure summary')).toContainText('≈ 6 kcal')
  await click(p, 'Serie e sensazioni')
  await p.locator('.setEditor summary').first().click()
  await fill(p, 'Secondi per ripetizione', '2')
  await p.locator('input[name="0-0r"]').fill('5')
  await save(p)
  await expect(p.locator('.agenda .expenditure summary')).toContainText('≈ 3 kcal')
  await nav(p, 'Profilo')
  const db = await backup(p)
  expect(db.workouts[0].exercises[0].secondsPerRep).toBe(4)
  expect(db.sessions[0].exercises[0].secondsPerRep).toBe(2)
  expect(db.library).toHaveLength(0)
})

test('bilingual catalog keeps selections when adding a custom exercise inside the workout draft', async ({
  page: p,
}) => {
  await p.goto('/')
  await nav(p, 'Profilo')
  await p.getByLabel('Lingua').selectOption('en')
  await click(p, 'Light')
  await nav(p, 'Sport')
  await click(p, 'Create workout')
  await fill(p, 'Name', 'Wall')
  await click(p, 'Choose exercises')
  await p.getByLabel('Exercise category').selectOption('climb')
  await fill(p, 'Search catalog', 'traverso')
  await p.locator('.movementPick').filter({ hasText: 'Easy climbing traverse' }).click()
  await click(p, 'New exercise')
  await fill(p, 'Exercise', 'Foot drill')
  await click(p, 'Freeform')
  await p.getByRole('dialog', { name: 'Add exercise' }).getByText('Save', { exact: true }).click()
  await expect(p.locator('dialog')).toContainText('1. Easy climbing traverse')
  await expect(p.locator('dialog')).toContainText('2. Foot drill')
  await click(p, 'Save')
  await expect(p.locator('article')).toContainText('Progress → Body')
  await click(p, 'From library')
  await click(p, 'Catalog · 100')
  await p.getByLabel('Exercise category').selectOption('ski')
  await p.locator('.movementPick').filter({ hasText: 'Slalom' }).click()
  await click(p, 'Add to workout (1)')
  await expect(p.locator('article .exerciseRow')).toHaveCount(3)
  for (const width of [320, 390, 1280]) {
    await p.setViewportSize({ width, height: 800 })
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})
