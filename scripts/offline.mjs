import { readdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const files = (await readdir('dist', { recursive: true, withFileTypes: true }))
  .filter((e) => e.isFile() && e.name !== 'sw.js')
  .map((e) => e.parentPath + '/' + e.name)
  .sort()
const hash = createHash('sha256')
for (const file of files) hash.update(file).update(await readFile(file))
const manifest = files.map((f) => f.replace(/^dist\//, './'))
const template = await readFile('scripts/worker.js', 'utf8')
await writeFile(
  'dist/sw.js',
  template
    .replace('__HASH__', hash.digest('hex').slice(0, 16))
    .replace('__FILES__', JSON.stringify(manifest)),
)
