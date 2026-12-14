// GitHub Pages serves the root of main directly. Only replace files listed in the previous release.
import { readFile, copyFile, mkdir, readdir, unlink, writeFile } from 'node:fs/promises'
await mkdir('assets', { recursive: true })
const manifest = 'scripts/pages-files.json'
const old = JSON.parse(await readFile(manifest, 'utf8').catch(() => '[]'))
const files = (await readdir('dist', { recursive: true, withFileTypes: true }))
  .filter((f) => f.isFile())
  .map((f) => (f.parentPath + '/' + f.name).slice('dist/'.length))
  .sort()
for (const path of files) await copyFile('dist/' + path, path)
for (const path of old)
  if (/^assets\/[\w.-]+$/.test(path) && !files.includes(path))
    await unlink(path).catch((e) => {
      if (e.code !== 'ENOENT') throw e
    })
await writeFile(manifest, JSON.stringify(files, null, 2) + '\n')
