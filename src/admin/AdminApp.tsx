import * as React from "react"
import { BarChart3, Droplet, ExternalLink, LayoutDashboard, LogOut, Moon, Percent, Shirt, ShoppingCart, Store, Sun, UserCog, Volume2, VolumeX, type LucideIcon } from "lucide-react"
import { supabase, configured } from "../lib/supabase"
import { useRoute, navigate } from "../lib/router"
import { chime, setSound, soundOn, unlockAudio } from "../lib/sound"
import { CorbelStyles } from "@/components/ui/corbel-sales-dashboard"
import { cn } from "@/lib/utils"
import { LiveProvider, useLive, useOrdersChanged } from "./live"
import { ProfileProvider, useProfile } from "./profile"
import { Avatar, Btn, Field, inp, money } from "./ui"
import Overview from "./pages/Overview"
import Analytics from "./pages/Analytics"
import Orders from "./pages/Orders"
import OrderDetail from "./pages/OrderDetail"
import Products from "./pages/Products"
import ProductEdit from "./pages/ProductEdit"
import Perfumes from "./pages/Perfumes"
import PerfumeEdit from "./pages/PerfumeEdit"
import Discounts from "./pages/Discounts"
import ProfilePage from "./pages/Profile"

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

type NavItem = { id: string; label: string; icon: LucideIcon; to: string; badge?: number }

function Layout({ page, id }: { page: string; id?: string }) {
  const pr = useProfile()
  const live = useLive()
  const [sound, setS] = React.useState(soundOn())
  const [toast, setToast] = React.useState<{ text: string; href: string } | null>(null)
  const [open, setOpen] = React.useState(0)
  const [theme, setTheme] = React.useState<"light" | "dark">(() => (store("ml-admin-theme", "light") === "dark" ? "dark" : "light"))
  const [palette, setPalette] = React.useState<string>(() => {
    const p = store("ml-admin-palette", "mono")
    return ["mono", "pastel", "ocean", "sage"].find((x) => x === p) ?? "mono"
  })

  // unlock audio on the first click anywhere (browser rule)
  React.useEffect(() => {
    const u = () => unlockAudio()
    window.addEventListener("pointerdown", u, { once: true })
    return () => window.removeEventListener("pointerdown", u)
  }, [])

  // how many orders still need a first look (the badge on Orders)
  const countOpen = React.useCallback(async () => {
    const { count } = await supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "pending")
    setOpen(count ?? 0)
  }, [])
  React.useEffect(() => { countOpen() }, [countOpen, page])
  useOrdersChanged(countOpen)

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
  const onTheme = (t: "light" | "dark") => { setTheme(t); save("ml-admin-theme", t) }
  const onPalette = (p: string) => { setPalette(p); save("ml-admin-palette", p) }

  const groups: { title: string; items: NavItem[] }[] = [
    { title: "Store", items: [
      { id: "home", label: "Overview", icon: LayoutDashboard, to: "/admin/" },
      { id: "orders", label: "Orders", icon: ShoppingCart, to: "/admin/orders", badge: open },
    ] },
    { title: "Catalog", items: [
      { id: "products", label: "Clothing", icon: Shirt, to: "/admin/products" },
      { id: "perfumes", label: "Perfumes", icon: Droplet, to: "/admin/perfumes" },
      { id: "discounts", label: "Discounts", icon: Percent, to: "/admin/discounts" },
    ] },
    { title: "Insights", items: [{ id: "analytics", label: "Analytics", icon: BarChart3, to: "/admin/analytics" }] },
  ]
  const all = groups.flatMap((g) => g.items)

  const body =
    page === "orders" ? (id ? <OrderDetail key={id} id={id} /> : <Orders />)
    : page === "products" ? (id ? <ProductEdit key={id} id={id} /> : <Products />)
    : page === "perfumes" ? (id ? <PerfumeEdit key={id} id={id} /> : <Perfumes />)
    : page === "discounts" ? <Discounts />
    : page === "analytics" ? <Analytics />
    : page === "profile" ? <ProfilePage prefs={{ theme, onTheme, palette, onPalette, sound, onSound: toggleSound }} />
    : <Overview />

  const Brand = (
    <a href="#/admin/" className="flex min-w-0 items-center gap-2.5" aria-label={`${pr.storeName} dashboard`}>
      <span className="grid h-10 w-10 flex-none place-items-center rounded-[13px] bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"><Store size={18} /></span>
      <span className="grid min-w-0 leading-[1.2]"><b className="truncate text-[16px] font-bold tracking-[-0.02em]">{pr.storeName}</b><small className="text-[12px] text-[var(--cb-muted)]">Dashboard</small></span>
    </a>
  )
  const onProfile = page === "profile"

  return (
    <div className="cb fixed inset-0 z-[200] overflow-hidden" data-theme={theme} data-palette={palette}>
      <CorbelStyles />
      <div className="cb-mesh pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true"><i /><i /><i /></div>
      <div className="flex h-full">
        {/* sidebar: every page by name */}
        <aside className="hidden w-[244px] shrink-0 flex-col gap-5 p-4 lg:flex" aria-label="Dashboard menu">
          <div className="px-1 pt-1">{Brand}</div>
          <nav className="flex-1 space-y-5 overflow-y-auto" aria-label="Pages">
            {groups.map((g) => (
              <div key={g.title}>
                <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--cb-faint)]">{g.title}</p>
                <ul className="space-y-0.5">{g.items.map((it) => {
                  const on = page === it.id
                  return (
                    <li key={it.id}>
                      <a href={`#${it.to}`} aria-current={on ? "page" : undefined}
                        className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-semibold transition-colors", on ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "text-[var(--cb-muted)] hover:bg-[var(--cb-well)] hover:text-[var(--cb-text)]")}>
                        <it.icon size={18} aria-hidden="true" />{it.label}
                        {!!it.badge && <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-[var(--cb-coral)] px-1.5 text-[11px] font-bold text-[#14202a]">{it.badge}</span>}
                      </a>
                    </li>
                  )
                })}</ul>
              </div>
            ))}
          </nav>
          <div className="space-y-1">
            <a href="#/admin/profile" aria-current={onProfile ? "page" : undefined}
              className={cn("cb-pane flex items-center gap-3 rounded-2xl p-2.5 transition", onProfile && "ring-2 ring-[var(--cb-text)]")}>
              <Avatar name={pr.name} src={pr.profile.avatar_url} size={40} />
              <span className="min-w-0 flex-1 leading-tight"><b className="block truncate text-[13.5px]">{pr.name}</b><small className="block truncate text-[12px] text-[var(--cb-muted)]">{pr.profile.role_title || "Edit profile"}</small></span>
              <UserCog size={16} className="text-[var(--cb-faint)]" aria-hidden="true" />
            </a>
            <div className="flex gap-1 px-1">
              <a href="#/" className="flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-[12.5px] font-semibold text-[var(--cb-muted)] hover:bg-[var(--cb-well)]"><ExternalLink size={14} />View store</a>
              <button type="button" onClick={() => supabase.auth.signOut()} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-[12.5px] font-semibold text-[var(--cb-muted)] hover:bg-[var(--cb-well)]"><LogOut size={14} />Sign out</button>
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* top bar */}
          <header className="flex items-center justify-between gap-3 px-4 pb-2 pt-3 sm:px-6 lg:px-8 lg:pb-3 lg:pt-5">
            <div className="lg:hidden">{Brand}</div>
            <div className="hidden lg:block" />
            <div className="flex items-center gap-2">
              <span className="inline-flex h-9 items-center gap-2 rounded-full bg-[var(--cb-glass-2)] px-3 text-[13px] font-semibold shadow-[inset_0_0_0_1px_var(--cb-line)]" title="People on your store right now">
                <span className="h-2 w-2 rounded-full bg-[#29845a]" />{live.length}<span className="font-medium text-[var(--cb-muted)] max-sm:hidden">online</span>
              </span>
              <button type="button" onClick={toggleSound} aria-pressed={sound} aria-label={sound ? "New-order sound is on" : "New-order sound is off"} title={sound ? "New-order sound: on" : "New-order sound: off"} className="grid h-9 w-9 place-items-center rounded-full bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-line)] hover:bg-[var(--cb-glass-3)]">
                {sound ? <Volume2 size={16} /> : <VolumeX size={16} />}
              </button>
              <button type="button" onClick={() => onTheme(theme === "dark" ? "light" : "dark")} aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} title="Light / dark" className="grid h-9 w-9 place-items-center rounded-full bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-line)] hover:bg-[var(--cb-glass-3)]">
                {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
              </button>
              <a href="#/admin/profile" aria-label="Your profile" title="Your profile" className="rounded-full lg:hidden"><Avatar name={pr.name} src={pr.profile.avatar_url} size={36} /></a>
            </div>
          </header>

          {/* phones and tablets: the same pages as a scrolling row */}
          <nav className="cb-scroll flex gap-1.5 overflow-x-auto px-4 pb-2 sm:px-6 lg:hidden" aria-label="Pages">
            {all.map((it) => (
              <a key={it.id} href={`#${it.to}`} aria-current={page === it.id ? "page" : undefined}
                className={cn("flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-semibold", page === it.id ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "bg-[var(--cb-glass-2)] text-[var(--cb-muted)]")}>
                <it.icon size={15} aria-hidden="true" />{it.label}{!!it.badge && <span className="rounded-full bg-[var(--cb-coral)] px-1.5 text-[11px] font-bold text-[#14202a]">{it.badge}</span>}
              </a>
            ))}
          </nav>

          <main className="cb-scroll min-w-0 flex-1 overflow-y-auto px-4 pb-16 pt-2 sm:px-6 lg:px-8">
            {body}
          </main>
        </div>
      </div>
      {toast && (
        <a href={toast.href} onClick={() => setToast(null)} className="fixed bottom-5 right-5 z-[400] flex max-w-sm items-center gap-3 rounded-full bg-[#14202a] py-2.5 pl-2.5 pr-5 text-[13.5px] font-semibold text-white shadow-2xl">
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
  return (
    <LiveProvider>
      <ProfileProvider userId={auth.session.user.id} email={auth.email}>
        <Layout page={r.page} id={r.id} />
      </ProfileProvider>
    </LiveProvider>
  )
}
