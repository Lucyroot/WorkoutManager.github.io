import type { Exercise } from './model'
export const stages = ['preparationTime', 'exerciseTime', 'restTime'] as const
export type Cursor = { index: number; set: number; stage: 0 | 1 | 2 }
export function next(items: Exercise[], current?: Cursor): Cursor | undefined {
  const a: Cursor = current ? { ...current } : { index: 0, set: 1, stage: 0 }
  for (;;) {
    if (current) {
      if (a.stage === 0) a.stage = 1
      else if (a.stage === 1) a.stage = 2
      else {
        a.stage = 0
        if (++a.set > items[a.index].cycles) {
          a.index++
          a.set = 1
        }
      }
    }
    if (!items[a.index]) return
    if (a.stage === 1 || items[a.index][stages[a.stage]] > 0) return a
    current = a
  }
}
let audio: AudioContext | undefined
export function soundOn() {
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume().catch(() => {})
  } catch {
    /* Keep the visual timer available when audio is unavailable. */
  }
}
export function beep(count: number) {
  if (!audio || audio.state !== 'running') return
  for (let i = 0; i < count; i++) {
    const osc = audio.createOscillator(),
      gain = audio.createGain()
    const at = audio.currentTime + i * 0.27
    osc.connect(gain)
    gain.connect(audio.destination)
    osc.frequency.value = 960
    gain.gain.setValueAtTime(0.32, at)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.24)
    osc.start(at)
    osc.stop(at + 0.25)
  }
}
