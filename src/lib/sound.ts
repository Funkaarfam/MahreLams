let ctx: AudioContext | null = null
const KEY = "wah-sound"

export const soundOn = () => { try { return localStorage.getItem(KEY) !== "off" } catch { return true } }
export const setSound = (on: boolean) => { try { localStorage.setItem(KEY, on ? "on" : "off") } catch {} }

/** Browsers only allow audio after a click/tap, so we unlock it on the first interaction. */
export function unlockAudio() {
  try {
    const AC = window.AudioContext || (window as any).webkitAudioContext
    ctx = ctx || new AC()
    if (ctx.state === "suspended") ctx.resume()
  } catch {}
}

/** A short two-note "cha-ching" chime. */
export function chime(force = false) {
  if (!force && !soundOn()) return
  try {
    unlockAudio()
    if (!ctx) return
    const t0 = ctx.currentTime
    ;[[880, 0], [1318.5, 0.14], [1760, 0.3]].forEach(([f, d]) => {
      const o = ctx!.createOscillator(), g = ctx!.createGain()
      o.type = "sine"; o.frequency.value = f
      g.gain.setValueAtTime(0.0001, t0 + d)
      g.gain.exponentialRampToValueAtTime(0.35, t0 + d + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.55)
      o.connect(g); g.connect(ctx!.destination)
      o.start(t0 + d); o.stop(t0 + d + 0.6)
    })
  } catch {}
}
