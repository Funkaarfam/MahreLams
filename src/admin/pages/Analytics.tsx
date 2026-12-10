import * as React from "react"
import { supabase } from "../../lib/supabase"
import { Card, Page, Td, Th, countryName, flag, inp, timeAgo } from "../ui"
import { Chart, ShareBars } from "../charts"
import { useLive } from "../live"

const dayLabel = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })
const pageName = (p?: string) => !p || p === "#/" ? "Home" : p.startsWith("#/product") ? "Product page" : p.startsWith("#/shop") ? "Shop" : p.startsWith("#/search") ? "Search" : p

export default function Analytics() {
  const live = useLive()
  const [days, setDays] = React.useState(30)
  const [data, setData] = React.useState<any>(null)
  const [, tick] = React.useState(0)
  React.useEffect(() => { supabase.rpc("admin_dashboard", { p_days: days }).then(({ data }) => setData(data)) }, [days])
  React.useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 15000); return () => clearInterval(i) }, [])
  const daily: any[] = data?.daily ?? []
  const labels = daily.map((d) => dayLabel(d.day))

  return (
    <Page title="Analytics" actions={<select value={days} onChange={(e) => setDays(Number(e.target.value))} className={inp + " !w-auto"} aria-label="Date range"><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select>}>
      <Card title={<span className="flex items-center gap-2"><span className="h-2 w-2 animate-pulse rounded-full bg-[#29845a]" />Live visitors — {live.length} on the store now</span>} pad={false} className="mb-4">
        <div className="mt-3 overflow-x-auto"><table className="w-full"><thead><tr><Th>Location</Th><Th>Viewing</Th><Th>Device</Th><Th>On site for</Th></tr></thead><tbody>
          {live.map((v) => <tr key={v.id}><Td>{flag(v.country)} {countryName(v.country)}</Td><Td>{pageName(v.path)}</Td><Td className="capitalize">{v.device ?? "—"}</Td><Td>{v.t ? timeAgo(v.t).replace(" ago", "") : "—"}</Td></tr>)}
          {!live.length && <tr><Td className="text-[var(--cb-muted)]">Nobody is browsing right now.</Td><Td /><Td /><Td /></tr>}
        </tbody></table></div>
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Visitors per day"><Chart values={daily.map((d) => d.visitors)} labels={labels} format={(n) => `${n} visitors`} color="#2c6ecb" /></Card>
        <Card title="Page views per day"><Chart kind="bar" values={daily.map((d) => d.views)} labels={labels} format={(n) => `${n} views`} /></Card>
        <Card title="Visitors by country"><ShareBars rows={(data?.countries ?? []).map((c: any) => ({ label: <>{flag(c.country)} {countryName(c.country)}</>, value: c.visitors }))} /></Card>
        <Card title="Visitors by device"><ShareBars rows={(data?.devices ?? []).map((d: any) => ({ label: <span className="capitalize">{d.device}</span>, value: d.visitors }))} /></Card>
        <Card title="Top pages" className="lg:col-span-2"><ShareBars rows={(data?.pages ?? []).map((p: any) => ({ label: pageName(p.path), value: p.views }))} /></Card>
      </div>
    </Page>
  )
}
