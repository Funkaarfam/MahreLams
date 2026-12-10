import * as React from "react"
import { ShoppingCart, Percent, Volume2, VolumeX, LogOut, Store } from "lucide-react"
import { supabase, configured } from "../lib/supabase"
import { useRoute, navigate } from "../lib/router"
import { chime, setSound, soundOn, unlockAudio } from "../lib/sound"
import CorbelDashboard, { CorbelStyles, type CorbelPalette, type CorbelTheme, type View } from "@/components/ui/corbel-sales-dashboard"
import { useCorbelData } from "./corbel-data"
import { LiveProvider } from "./live"
import { Btn, Field, inp, money } from "./ui"
import Overview from "./pages/Overview"
import Analytics from "./pages/Analytics"
import Orders from "./pages/Orders"
import OrderDetail from "./pages/OrderDetail"
import Products from "./pages/Products"
import ProductEdit from "./pages/ProductEdit"
import Discounts from "./pages/Discounts"

function useAuth() {
  const [s, setS] = React.useState<{ loading: boolean; session: any; isAdmin: boolean; email?: string }>({ loading: true, session: null, isAdmin: false })
  React.useEffect(() => {
    let on = true
    const check = async (session: any) => {
      if (!session) return on && setS({ loading: false, session: null, isAdmin: false })
      const { data } = await supabase.from("admins").select("user_id").eq("user_id", session.user.id).maybeSingle()
      on && setS({ loading: false, session, isAdmin: !!data, email: session.user.email })
    }
    supabase.auth.getSession().then(({ data }) => check(data.session))
    // never await Supabase calls directly inside this callback; defer them
    const { data: sub } = supabase.auth.onAuthStateChange((_e, sess) => { setTimeout(() => check(sess), 0) })
    return () => { on = false; sub.subscription.unsubscribe() }
  }, [])
  return s
}

const store = (k: string, d: string) => { try { return localStorage.getItem(k) ?? d } catch { return d } }
const save = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* private window */ } }

/** Sign-in and set-up screens wear the same look as the dashboard. */
const Shell = ({ children }: { children: React.ReactNode }) => (
  <div className="cb fixed inset-0 z-[200] grid place-items-center overflow-auto p-4" data-theme="light" data-palette="mono">
    <CorbelStyles />
    <div className="cb-mesh pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true"><i /><i /><i /></div>
    {children}
  </div>
)

function Setup() {
  return (
    <Shell><div className="cb-pane w-full max-w-lg rounded-[26px] p-6">
      <h1 className="text-lg font-bold">Connect Supabase</h1>
      <p className="mt-2 text-[13px] text-[var(--cb-muted)]">Create a <code>.env</code> file next to <code>package.json</code> with your project keys, then restart <code>npm run dev</code>.</p>
      <pre className="mt-3 overflow-x-auto rounded-xl bg-[var(--cb-well)] p-3 text-[12px]">{`VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co\nVITE_SUPABASE_ANON_KEY=YOUR-ANON-KEY`}</pre>
      <p className="mt-3 text-[13px] text-[var(--cb-muted)]">Full steps are in <code>SUPABASE_SETUP.md</code>.</p>
    </div></Shell>
  )
}

function Login({ denied, onOut }: { denied?: boolean; onOut: () => void }) {
  const [email, setEmail] = React.useState("")
  const [pw, setPw] = React.useState("")
  const [err, setErr] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(""); unlockAudio()
    const { error } = await supabase.auth.signInWithPassword({ email, password: pw })
    if (error) setErr(error.message)
    setBusy(false)
  }
  return (
    <Shell>
      <form onSubmit={go} className="cb-pane w-full max-w-sm space-y-4 rounded-[26px] p-6">
        <div className="flex items-center gap-2.5"><span className="grid h-10 w-10 place-items-center rounded-[13px] bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"><Store size={18} /></span><div><p className="text-[16px] font-bold tracking-[-0.02em]">MEHRE LAMS</p><p className="text-[12px] text-[var(--cb-muted)]">Admin</p></div></div>
        {denied && <p className="rounded-xl bg-[var(--cb-down-soft)] p-3 text-[13px] text-[var(--cb-down)]">This account is signed in but is not an admin. Add it to the <code>admins</code> table (see SUPABASE_SETUP.md).</p>}
        <Field label="Email"><input className={inp} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Password"><input className={inp} type="password" required autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
        {err && <p className="text-[13px] text-[var(--cb-down)]">{err}</p>}
        <Btn v="primary" type="submit" disabled={busy} className="w-full !py-2.5">{busy ? "Signing in…" : "Sign in"}</Btn>
        {denied && <Btn className="w-full" onClick={onOut}>Sign out</Btn>}
        <a href="#/" className="block text-center text-[12px] text-[var(--cb-muted)] hover:underline">← Back to store</a>
      </form>
    </Shell>
  )
}

/** Which dashboard page each admin address opens, and back. */
const VIEW_OF: Record<string, View> = { home: "dashboard", orders: "orders", products: "products", analytics: "analytics", discounts: "automations" }
const PATH_OF: Partial<Record<View, string>> = { dashboard: "/admin/", orders: "/admin/orders", products: "/admin/products", analytics: "/admin/analytics", automations: "/admin/discounts" }

function Layout({ page, id, email }: { page: string; id?: string; email?: string }) {
  const [sound, setS] = React.useState(soundOn())
  const [toast, setToast] = React.useState<{ text: string; href: string } | null>(null)
  const [settings, setSettings] = React.useState(false)
  const [theme, setTheme] = React.useState<CorbelTheme>(() => (store("ml-admin-theme", "light") === "dark" ? "dark" : "light"))
  const [palette, setPalette] = React.useState<CorbelPalette>(() => {
    const p = store("ml-admin-palette", "mono")
    return (["mono", "pastel", "ocean", "sage"] as const).find((x) => x === p) ?? "mono"
  })

  // unlock audio on the first click anywhere (browser rule)
  React.useEffect(() => {
    const u = () => unlockAudio()
    window.addEventListener("pointerdown", u, { once: true })
    return () => window.removeEventListener("pointerdown", u)
  }, [])

  // new-order alerts: sound + toast + desktop notification, on every admin page
  React.useEffect(() => {
    let timer: number
    const ch = supabase.channel("admin-orders").on("postgres_changes", { event: "*", schema: "public", table: "orders" }, (p: any) => {
      window.dispatchEvent(new CustomEvent("wah:orders", { detail: p }))
      if (p.eventType !== "INSERT") return
      const o = p.new
      chime()
      setToast({ text: `New order #${o.number} · ${money(o.total)} · ${o.customer_name}`, href: `#/admin/orders/${o.id}` })
      window.clearTimeout(timer); timer = window.setTimeout(() => setToast(null), 8000)
      if (document.hidden && "Notification" in window && Notification.permission === "granted") {
        const n = new Notification(`New order #${o.number}`, { body: `${money(o.total)} from ${o.customer_name}` })
        n.onclick = () => { window.focus(); navigate(`/admin/orders/${o.id}`) }
      }
    }).subscribe()
    return () => { window.clearTimeout(timer); supabase.removeChannel(ch) }
  }, [])

  const toggleSound = () => {
    const next = !sound
    setS(next); setSound(next)
    if (next) {
      unlockAudio(); chime(true)
      if ("Notification" in window && Notification.permission === "default") Notification.requestPermission()
    }
  }

  const openOrder = React.useCallback((o: { key?: string }) => { if (o.key) navigate(`/admin/orders/${o.key}`) }, [])
  const { data, err } = useCorbelData(openOrder, email)
  const name = (email ?? "Admin").split("@")[0].replace(/[._-]+/g, " ")
  const ownerName = name.replace(/\b\w/g, (c) => c.toUpperCase())
  const withTeam = data && { ...data, team: [{ initials: ownerName.slice(0, 2).toUpperCase(), name: ownerName, hue: 206 }], dockExtras: (
    <>
      <span className="mx-2.5 my-1 h-px w-auto bg-white/15 max-lg:hidden" aria-hidden="true" />
      <a href="#/" className="cb-dock-btn max-lg:hidden" aria-label="View store" title="View store"><Store size={18} aria-hidden="true" /></a>
      <button type="button" onClick={toggleSound} aria-pressed={sound} className="cb-dock-btn max-lg:hidden" aria-label={sound ? "New-order sound is on" : "New-order sound is off"} title={sound ? "New-order sound is ON" : "New-order sound is OFF"}>
        {sound ? <Volume2 size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}
      </button>
      <button type="button" onClick={() => supabase.auth.signOut()} className="cb-dock-btn" aria-label="Sign out" title="Sign out"><LogOut size={18} aria-hidden="true" /></button>
    </>
  ) }

  const view: View = settings ? "settings" : VIEW_OF[page] ?? "dashboard"
  const onView = (v: View) => {
    if (v === "settings") { setSettings(true); return }
    setSettings(false)
    const to = PATH_OF[v]
    if (to) navigate(to)
  }

  const pages = {
    ...(id && page === "orders" ? { orders: <OrderDetail key={id} id={id} /> } : {}),
    products: id && page === "products" ? <ProductEdit key={id} id={id} /> : <Products />,
    analytics: <Analytics />,
    automations: <Discounts />,
  }

  return (
    <div className="fixed inset-0 z-[200] overflow-auto">
      {err && <p className="fixed left-1/2 top-3 z-[500] w-[min(560px,92vw)] -translate-x-1/2 rounded-2xl bg-[#fed3d1] p-3 text-[13px] text-[#8e1f0b] shadow-lg">{err} — run <code>supabase/corbel.sql</code> once in the Supabase SQL editor, and make sure you are in the <code>admins</code> table.</p>}
      {withTeam ? (
        <CorbelDashboard
          data={withTeam}
          storeName="Mehre Lams"
          ownerName={ownerName}
          palette={palette}
          theme={theme}
          view={view}
          onViewChange={onView}
          onThemeChange={(t) => { setTheme(t); save("ml-admin-theme", t) }}
          onPaletteChange={(p) => { setPalette(p); save("ml-admin-palette", p) }}
          tabs={["dashboard", "orders", "products", "analytics", "automations"]}
          labels={{ automations: "Discounts" }}
          icons={{ automations: Percent }}
          pages={pages}
        />
      ) : (
        <Shell>{err ? <p className="max-w-md text-center text-[13px] text-[#8e1f0b]">{err}</p> : <p className="text-[13px] text-[var(--cb-muted)]">Loading…</p>}</Shell>
      )}
      {toast && (
        <a href={toast.href} onClick={() => setToast(null)} className="fixed bottom-24 right-5 z-[400] flex max-w-sm items-center gap-3 rounded-full bg-[#14202a] py-2.5 pl-2.5 pr-5 text-[13.5px] font-semibold text-white shadow-2xl lg:bottom-5">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-[#a7e1ca] text-[#14202a]"><ShoppingCart size={15} /></span>{toast.text}
        </a>
      )}
    </div>
  )
}

export default function AdminApp() {
  const route = useRoute()
  const auth = useAuth()
  if (!configured) return <Setup />
  if (auth.loading) return <Shell><p className="text-[13px] text-[var(--cb-muted)]">Loading…</p></Shell>
  if (!auth.session || !auth.isAdmin) return <Login denied={!!auth.session && !auth.isAdmin} onOut={() => supabase.auth.signOut()} />
  const r = route.name === "admin" ? route : { page: "home", id: undefined }
  return <LiveProvider><Layout page={r.page} id={r.id} email={auth.email} /></LiveProvider>
}
