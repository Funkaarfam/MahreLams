import * as React from "react"
import { supabase } from "../lib/supabase"

export type LiveVisitor = { id: string; path?: string; device?: string; t?: number; country?: string | null }
const LiveCtx = React.createContext<LiveVisitor[]>([])
export const useLive = () => React.useContext(LiveCtx)

/** Everyone currently browsing the store (Supabase Realtime presence), enriched with their country. */
export function LiveProvider({ children }: { children: React.ReactNode }) {
  const [list, setList] = React.useState<LiveVisitor[]>([])
  const [countries, setCountries] = React.useState<Record<string, string | null>>({})

  React.useEffect(() => {
    const ch = supabase.channel("visitors")
    ch.on("presence", { event: "sync" }, () => {
      const st = ch.presenceState() as Record<string, any[]>
      setList(Object.entries(st).map(([id, metas]) => ({ id, ...(metas[metas.length - 1] || {}) })))
    }).subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [])

  const ids = list.map((v) => v.id).sort().join(",")
  React.useEffect(() => {
    if (!ids) return
    let on = true
    supabase.from("page_views").select("session,country,created_at").in("session", ids.split(",")).order("created_at", { ascending: false }).limit(300)
      .then(({ data }) => {
        if (!on || !data) return
        const m: Record<string, string | null> = {}
        data.forEach((r: any) => { if (!(r.session in m)) m[r.session] = r.country })
        setCountries(m)
      })
    return () => { on = false }
  }, [ids])

  const merged = React.useMemo(() => list.map((v) => ({ ...v, country: countries[v.id] ?? null })), [list, countries])
  return <LiveCtx.Provider value={merged}>{children}</LiveCtx.Provider>
}

/** Run `fn` whenever an order is created or changed anywhere. */
export function useOrdersChanged(fn: () => void) {
  const ref = React.useRef(fn)
  ref.current = fn
  React.useEffect(() => {
    const h = () => ref.current()
    window.addEventListener("wah:orders", h)
    return () => window.removeEventListener("wah:orders", h)
  }, [])
}
