import * as React from "react"
import { ShoppingCart, TriangleAlert } from "lucide-react"
import { supabase } from "../lib/supabase"
import { CONFIG } from "../config"
import { useLive, useOrdersChanged } from "./live"
import type { CorbelLive, Order, OrderStatus, Notice } from "@/components/ui/corbel-sales-dashboard"

/** Everything the Corbel dashboard shows, read from this shop's own Supabase data. */

const hue = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h }
const STATUS: OrderStatus[] = ["pending", "confirmed", "shipped", "delivered"]
const minsSince = (t: string) => Math.max(0, (Date.now() - new Date(t).getTime()) / 60000)
const arr12 = () => Array.from({ length: 12 }, () => 0)
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n))
const growth = (cur: number, prev: number) => (prev > 0 ? (cur - prev) / prev : 0)

function mapOrder(r: any): Order {
  const status = r.status as OrderStatus
  const reach = STATUS.indexOf(status)
  const placed = minsSince(r.created_at)
  const changed = minsSince(r.updated_at ?? r.created_at)
  const history = STATUS.slice(0, reach + 1).map((s, i) => ({
    status: s,
    ago: i === 0 ? placed : i === reach ? Math.min(changed, placed) : placed - (placed - Math.min(changed, placed)) * (i / reach),
    by: i === 0 ? "Checkout" : "Admin",
  }))
  return {
    key: r.id, id: `#${r.number}`, customer: r.customer_name, city: r.city, hue: hue(r.customer_name), channel: "online",
    payment: "Cash on delivery", paymentStatus: r.payment_status, status, placed, phone: r.phone, note: r.notes || undefined,
    total: Number(r.total), discount: Number(r.discount) || 0, discountCode: r.discount_code || undefined,
    address: `${r.address}, ${r.city}`, history,
    lines: (r.order_items ?? []).map((i: any) => ({ name: i.name, qty: i.qty, price: Number(i.price), hue: hue(i.name) })),
  }
}

export function useCorbelData(onOpenOrder: (o: Order) => void, email?: string) {
  const [raw, setRaw] = React.useState<any>(null)
  const [orderRows, setOrderRows] = React.useState<any[]>([])
  const [soldOut, setSoldOut] = React.useState<any[]>([])
  const [err, setErr] = React.useState("")
  const live = useLive()

  const load = React.useCallback(async () => {
    const [a, b, c] = await Promise.all([
      supabase.rpc("admin_corbel"),
      supabase.from("orders").select("*, order_items(name,qty,price)").neq("status", "cancelled").order("created_at", { ascending: false }).limit(300),
      supabase.from("products").select("name,updated_at").eq("stock", false).eq("status", "active").order("updated_at", { ascending: false }).limit(2),
    ])
    if (a.error) setErr(a.error.message); else { setErr(""); setRaw(a.data) }
    setOrderRows(b.data ?? [])
    setSoldOut(c.data ?? [])
  }, [])
  React.useEffect(() => { load() }, [load])
  useOrdersChanged(load)

  const advance = React.useCallback(async (o: Order, next: OrderStatus) => {
    if (!o.key) return
    const { error } = await supabase.from("orders").update({ status: next }).eq("id", o.key)
    if (error) alert(error.message)
    load()
  }, [load])

  const data = React.useMemo<CorbelLive | undefined>(() => {
    if (!raw) return undefined
    const year: number = raw.year, month: number = raw.month
    const rev = { cur: arr12(), prev: arr12() }, cnt = { cur: arr12(), prev: arr12() }
    for (const m of raw.monthly ?? []) {
      const k = m.y === year ? "cur" : "prev"
      rev[k][m.m - 1] = Number(m.revenue) / 1000
      cnt[k][m.m - 1] = Number(m.orders)
    }
    const heat = [0, 1, 2, 3].map(() => [0, 0, 0, 0, 0, 0, 0])
    for (const h of raw.heat ?? []) if (heat[h.part]) heat[h.part][h.dow - 1] = Number(h.visits)
    const labelOf = (d: string) => ({ mobile: "Mobile", desktop: "Desktop", tablet: "Tablet" } as Record<string, string>)[d] ?? "Other"
    const parts: { label: string; value: number }[] = []
    for (const d of raw.devices ?? []) {
      const label = labelOf(d.device), hit = parts.find((p) => p.label === label)
      if (hit) hit.value += Number(d.visitors); else parts.push({ label, value: Number(d.visitors) })
    }
    const visitsTotal = Number(raw.visitors_30)
    const revCur = rev.cur[month] ?? 0, revPrev = month > 0 ? rev.cur[month - 1] ?? 0 : rev.prev[11] ?? 0
    const ordCur = cnt.cur[month] ?? 0, ordPrev = month > 0 ? cnt.cur[month - 1] ?? 0 : cnt.prev[11] ?? 0
    const conv = raw.visitors_cur > 0 ? ordCur / raw.visitors_cur : 0
    const convPrev = raw.visitors_prev > 0 ? ordPrev / raw.visitors_prev : 0
    const ratio = (c: number, p: number) => (p > 0 ? clamp(c / p, 0, 1.4) : c > 0 ? 1.4 : 0)
    const score = ordCur === 0 && ordPrev === 0 ? 0 : Math.round(((ratio(revCur, revPrev) + ratio(ordCur, ordPrev) + ratio(conv, convPrev || conv)) / 3 / 1.4) * 100)
    const g = growth(revCur, revPrev)
    const note: [string, string] = ordCur === 0 && ordPrev === 0
      ? ["No sales yet", "Orders will count towards your score the moment someone checks out."]
      : g >= 0
        ? ["Ahead of last month", `Revenue is up ${Math.round(g * 100)}% on last month, from ${ordCur} order${ordCur === 1 ? "" : "s"} so far.`]
        : ["Behind last month", `Revenue is down ${Math.round(-g * 100)}% on last month so far, from ${ordCur} order${ordCur === 1 ? "" : "s"}.`]
    const d10: any[] = raw.daily10 ?? []
    const rates = d10.map((d) => (d.visitors > 0 ? d.orders / d.visitors : 0))
    const top = Math.max(...rates, 0.0001)
    const eq = Array.from({ length: 10 }, (_, i) => clamp((rates[rates.length - 10 + i] ?? 0) / top, 0.04, 1))
    const orders = orderRows.map(mapOrder)
    const notices: Notice[] = [
      ...orders.slice(0, 3).map((o, i) => ({ id: `o${o.key}`, icon: ShoppingCart, text: `New order ${o.id} from ${o.customer}`, ago: o.placed + i * 0 })),
      ...soldOut.map((p, i) => ({ id: `p${p.name}${i}`, icon: TriangleAlert, text: `${p.name} is marked out of stock`, ago: minsSince(p.updated_at) })),
    ].sort((a, b) => a.ago - b.ago)
    const unitsCur = Number(raw.units_cur), unitsPrev = Number(raw.units_prev)
    return {
      currency: CONFIG.CURRENCY + " ", year, month, revenue: rev, ordersByMonth: cnt, heat,
      visits: { total: visitsTotal, delta: growth(visitsTotal, Number(raw.visitors_30_prev)), label: "Visitors", parts: parts.length ? parts : [{ label: "No visits yet", value: 0 }] },
      kpi: {
        active: Number(raw.active_total), activeD: growth(Number(raw.active_cur), Number(raw.active_prev)),
        units: unitsCur, unitsD: growth(unitsCur, unitsPrev), conv, convD: conv - convPrev, score, scoreD: 0, note,
      },
      unitTarget: Math.max(unitsPrev, 1), eq, live: live.length, orders, notices, email,
      tagline: "Online store", onAdvance: advance, onOpenOrder,
    }
  }, [raw, orderRows, soldOut, live.length, advance, onOpenOrder, email])

  return { data, err, reload: load }
}
