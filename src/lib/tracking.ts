import { supabase, configured } from "./supabase"
import { parseDevice } from "./device"

const visitorId = (() => {
  try {
    let s = localStorage.getItem("wah-vid")
    if (!s) { s = crypto.randomUUID(); localStorage.setItem("wah-vid", s) }
    return s
  } catch { return Math.random().toString(36).slice(2) + Date.now().toString(36) }
})()

let ch: any = null
let ready = false
let current = "#/"
let last = ""
let lastAt = 0
const payload = () => ({ path: current, device: parseDevice().device_type, t: Date.now() })

function join() {
  if (ch || !configured) return
  ch = supabase.channel("visitors", { config: { presence: { key: visitorId } } })
  ch.subscribe((st: string) => { if (st === "SUBSCRIBED") { ready = true; ch.track(payload()) } })
}

/** Call on every storefront page change: keeps the "live visitors" count and logs a page view. */
export function trackPage(path: string) {
  if (!configured) return
  current = path
  join()
  if (ready) ch.track(payload())
  const now = Date.now()
  if (path === last && now - lastAt < 1500) return
  last = path; lastAt = now
  supabase.rpc("track_view", { p_session: visitorId, p_path: path, p_device: { ...parseDevice(), referrer: document.referrer } }).then(() => {}, () => {})
}

export function stopTracking() {
  if (ch) { supabase.removeChannel(ch); ch = null; ready = false }
}
