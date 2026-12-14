import { parseBackup, type DB } from './model'
const encoder = new TextEncoder()
function encode(bytes: Uint8Array) {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(binary)
}
const decode = (str: string) => Uint8Array.from(atob(str), (x) => x.charCodeAt(0))
async function keyFor(password: string, salt: Uint8Array<ArrayBuffer>) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveKey',
  ])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}
export async function seal(db: DB, password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12))
  const bytes = encoder.encode(JSON.stringify(parseBackup(db)))
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await keyFor(password, salt),
    bytes,
  )
  return ['wm1', encode(salt), encode(iv), encode(new Uint8Array(ciphertext))].join('.')
}
export async function openVault(blob: string, password: string) {
  const [version, salt, iv, data] = blob.split('.')
  if (version !== 'wm1') throw Error('version')
  const bytes = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: decode(iv) },
    await keyFor(password, decode(salt)),
    decode(data),
  )
  return parseBackup(JSON.parse(new TextDecoder().decode(bytes)))
}
