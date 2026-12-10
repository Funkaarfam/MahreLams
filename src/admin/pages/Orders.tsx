import * as React from "react"
import { Search } from "lucide-react"
import { supabase } from "../../lib/supabase"
import { Badge, Card, Empty, Page, Td, Th, flag, fmtShort, inp, money, statusTone, ORDER_STATUSES } from "../ui"
import { useOrdersChanged } from "../live"
import { cn } from "@/lib/utils"

export default function Orders() {
  const [rows, setRows] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [tab, setTab] = React.useState("all")
  const [q, setQ] = React.useState("")
  const load = React.useCallback(async () => {
    const { data } = await supabase.from("orders").select("*, order_items(qty)").order("created_at", { ascending: false }).limit(500)
    setRows(data ?? []); setLoading(false)
  }, [])
  React.useEffect(() => { load() }, [load])
  useOrdersChanged(load)

  const count = (s: string) => (s === "all" ? rows.length : rows.filter((r) => r.status === s).length)
  const list = rows.filter((r) => (tab === "all" || r.status === tab) &&
    (!q.trim() || `${r.number} ${r.customer_name} ${r.phone} ${r.city}`.toLowerCase().includes(q.trim().toLowerCase().replace("#", ""))))

  return (
    <Page title="Orders">
      <Card pad={false}>
        <div className="flex flex-wrap items-center gap-1 border-b border-[var(--cb-line)] px-3 pt-2">
          {["all", ...ORDER_STATUSES].map((s) => (
            <button key={s} onClick={() => setTab(s)} className={cn("rounded-t-lg border-b-2 px-3 py-2 text-[13px] font-medium capitalize", tab === s ? "border-[var(--cb-text)] text-[var(--cb-text)]" : "border-transparent text-[var(--cb-muted)] hover:text-[var(--cb-text)]")}>{s} <span className="text-[var(--cb-faint)]">{count(s)}</span></button>
          ))}
        </div>
        <div className="relative p-3"><Search size={14} className="absolute left-6 top-1/2 -translate-y-1/2 text-[var(--cb-faint)]" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by order #, name, phone or city" className={inp + " !pl-8"} /></div>
        {loading ? <p className="p-8 text-center text-[13px] text-[var(--cb-muted)]">Loading…</p> : list.length === 0 ? <Empty title={rows.length ? "No orders match" : "No orders yet"} text={rows.length ? "Try a different filter or search." : "Orders placed on your store show up here instantly, with a sound alert."} /> : (
          <div className="overflow-x-auto"><table className="w-full"><thead><tr><Th>Order</Th><Th>Date</Th><Th>Customer</Th><Th>Payment</Th><Th>Status</Th><Th right>Items</Th><Th right>Total</Th></tr></thead><tbody>
            {list.map((o) => (
              <tr key={o.id} className="cursor-pointer hover:bg-[var(--cb-well)]" onClick={() => (location.hash = `#/admin/orders/${o.id}`)}>
                <Td className="font-semibold">#{o.number}</Td><Td>{fmtShort(o.created_at)}</Td>
                <Td>{flag(o.country)} {o.customer_name} <span className="text-[var(--cb-faint)]">· {o.city}</span></Td>
                <Td><Badge tone={statusTone(o.payment_status)}>{o.payment_status}</Badge></Td>
                <Td><Badge tone={statusTone(o.status)}>{o.status}</Badge></Td>
                <Td right>{(o.order_items ?? []).reduce((a: number, i: any) => a + i.qty, 0)}</Td><Td right>{money(o.total)}</Td>
              </tr>))}
          </tbody></table></div>
        )}
      </Card>
    </Page>
  )
}
