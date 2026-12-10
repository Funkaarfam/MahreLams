import * as React from "react"
import { supabase } from "../../lib/supabase"
import { Badge, Btn, Card, Page, Stat, Td, Th, countryName, flag, fmtShort, inp, money, statusTone } from "../ui"
import { Chart, ShareBars } from "../charts"
import { useLive, useOrdersChanged } from "../live"

const dayLabel = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })

export default function Overview() {
  const [days, setDays] = React.useState(30)
  const [data, setData] = React.useState<any>(null)
  const [recent, setRecent] = React.useState<any[]>([])
  const [err, setErr] = React.useState("")
  const live = useLive()

  const load = React.useCallback(async () => {
    const [a, b] = await Promise.all([
      supabase.rpc("admin_dashboard", { p_days: days }),
      supabase.from("orders").select("id,number,customer_name,total,status,country,created_at").order("created_at", { ascending: false }).limit(6),
    ])
    if (a.error) setErr(a.error.message); else { setErr(""); setData(a.data) }
    setRecent(b.data ?? [])
  }, [days])
  React.useEffect(() => { load() }, [load])
  useOrdersChanged(load)

  const t = data?.totals
  const daily: any[] = data?.daily ?? []
  const labels = daily.map((d) => dayLabel(d.day))
  const aov = t && t.orders ? t.revenue / t.orders : 0
  const conv = t && t.visitors ? (t.orders / t.visitors) * 100 : 0

  return (
    <Page title="Home" actions={
      <select value={days} onChange={(e) => setDays(Number(e.target.value))} className={inp + " !w-auto"} aria-label="Date range">
        <option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option>
      </select>}>
      {err && <p className="mb-4 rounded-lg bg-[#fed3d1] p-3 text-[13px] text-[var(--cb-down)]">{err} — did you run <code>supabase/schema.sql</code> and add yourself to <code>admins</code>?</p>}

      <Card pad={false} className="mb-4">
        <div className="grid grid-cols-2 divide-x divide-y divide-[var(--cb-line)] md:grid-cols-5 md:divide-y-0">
          <Stat label="Total sales" value={money(t?.revenue)} now={t?.revenue} prev={t?.prev_revenue} />
          <Stat label="Orders" value={String(t?.orders ?? 0)} now={t?.orders} prev={t?.prev_orders} />
          <Stat label="Visitors" value={String(t?.visitors ?? 0)} now={t?.visitors} prev={t?.prev_visitors} />
          <Stat label="Avg. order value" value={money(aov)} />
          <Stat label="Online right now" value={String(live.length)} live />
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Total sales over time"><Chart values={daily.map((d) => Number(d.revenue))} labels={labels} format={money} /></Card>
        <Card title="Orders over time"><Chart kind="bar" values={daily.map((d) => d.orders)} labels={labels} format={(n) => `${n} order${n === 1 ? "" : "s"}`} /></Card>
        <Card title="Visitors over time"><Chart values={daily.map((d) => d.visitors)} labels={labels} format={(n) => `${n} visitors`} color="#2c6ecb" /></Card>
        <Card title="Conversion"><p className="text-[28px] font-semibold tabular-nums">{conv.toFixed(1)}%</p><p className="mt-1 text-[13px] text-[var(--cb-muted)]">of visitors placed an order in this period.</p>
          <div className="mt-5"><p className="mb-2 text-[12px] font-medium text-[var(--cb-muted)]">Top visitor countries</p>
            <ShareBars rows={(data?.countries ?? []).slice(0, 5).map((c: any) => ({ label: <>{flag(c.country)} {countryName(c.country)}</>, value: c.visitors }))} /></div>
        </Card>

        <Card title="Recent orders" pad={false} actions={<a href="#/admin/orders" className="text-[13px] text-[var(--cb-primary-ink)] hover:underline">View all</a>}>
          <div className="mt-3 overflow-x-auto"><table className="w-full"><thead><tr><Th>Order</Th><Th>Customer</Th><Th>Status</Th><Th right>Total</Th></tr></thead><tbody>
            {recent.map((o) => (
              <tr key={o.id} className="cursor-pointer hover:bg-[var(--cb-well)]" onClick={() => (location.hash = `#/admin/orders/${o.id}`)}>
                <Td><span className="font-semibold">#{o.number}</span> <span className="text-[var(--cb-muted)]">{fmtShort(o.created_at)}</span></Td>
                <Td>{flag(o.country)} {o.customer_name}</Td><Td><Badge tone={statusTone(o.status)}>{o.status}</Badge></Td><Td right>{money(o.total)}</Td>
              </tr>))}
            {!recent.length && <tr><Td className="text-center text-[var(--cb-muted)]">No orders yet. They will appear here the moment someone orders.</Td><Td /><Td /><Td /></tr>}
          </tbody></table></div>
        </Card>
        <Card title="Top products">
          {(data?.top_products ?? []).length ? (
            <ul className="divide-y divide-[var(--cb-line)]">{data.top_products.map((p: any) => (
              <li key={p.name} className="flex justify-between py-2 text-[13px]"><span>{p.name} <span className="text-[var(--cb-muted)]">× {p.qty}</span></span><span className="tabular-nums">{money(p.revenue)}</span></li>))}</ul>
          ) : <p className="py-6 text-center text-[13px] text-[var(--cb-muted)]">No sales in this period.</p>}
        </Card>
      </div>
      <p className="mt-4 text-center text-[12px] text-[var(--cb-faint)]"><Btn v="plain" onClick={load}>Refresh</Btn></p>
    </Page>
  )
}
