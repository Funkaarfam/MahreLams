import * as React from "react"
import { MessageCircle, Phone, Printer, Trash2 } from "lucide-react"
import { supabase } from "../../lib/supabase"
import { navigate } from "../../lib/router"
import { Badge, Btn, Card, Page, countryName, flag, fmtDate, inp, money, statusTone, timeAgo, ORDER_STATUSES, PAYMENT_STATUSES } from "../ui"
import { useOrdersChanged } from "../live"

const Row = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <div className="flex justify-between gap-4 border-t border-[var(--cb-line)] py-2 text-[13px] first:border-0"><span className="shrink-0 text-[var(--cb-muted)]">{k}</span><span className="break-words text-right">{v || "—"}</span></div>
)

export default function OrderDetail({ id }: { id: string }) {
  const [o, setO] = React.useState<any>(null)
  const [missing, setMissing] = React.useState(false)
  const [note, setNote] = React.useState("")
  const [saved, setSaved] = React.useState("")
  const load = React.useCallback(async () => {
    const { data } = await supabase.from("orders").select("*, order_items(*)").eq("id", id).maybeSingle()
    if (!data) return setMissing(true)
    setO(data); setNote((n) => n || data.admin_note || "")
  }, [id])
  React.useEffect(() => { load() }, [load])
  useOrdersChanged(load)

  const flash = (m: string) => { setSaved(m); setTimeout(() => setSaved(""), 1800) }
  const patch = async (p: Record<string, any>) => {
    const { error } = await supabase.from("orders").update(p).eq("id", id)
    if (error) return alert(error.message)
    setO((x: any) => ({ ...x, ...p })); flash("Saved")
  }
  const del = async () => {
    if (!confirm(`Delete order #${o.number}? This cannot be undone.`)) return
    const { error } = await supabase.from("orders").delete().eq("id", id)
    if (error) return alert(error.message)
    navigate("/admin/orders")
  }

  if (missing) return <Page title="Order not found" back="#/admin/orders"><Card>That order does not exist.</Card></Page>
  if (!o) return <Page title="Loading…" back="#/admin/orders"><span /></Page>
  const phone = o.phone.replace(/[^\d+]/g, "")
  const wa = `https://wa.me/${phone.replace(/^\+/, "").replace(/^0/, "92")}?text=${encodeURIComponent(`Hello ${o.customer_name}, this is MEHRE LAMS about your order #${o.number}.`)}`
  const items: any[] = o.order_items ?? []

  return (
    <Page wide back="#/admin/orders" title={<span className="flex flex-wrap items-center gap-2">#{o.number} <Badge tone={statusTone(o.payment_status)}>{o.payment_status}</Badge> <Badge tone={statusTone(o.status)}>{o.status}</Badge></span>}
      actions={<>{saved && <span className="text-[12px] text-[var(--cb-up)]">{saved} ✓</span>}<Btn onClick={() => window.print()}><Printer size={14} />Print</Btn><Btn v="danger" onClick={del}><Trash2 size={14} />Delete</Btn></>}>
      <p className="-mt-2 mb-4 text-[13px] text-[var(--cb-muted)]">Placed {fmtDate(o.created_at)} ({timeAgo(o.created_at)})</p>
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Card title={`Items (${items.reduce((a, i) => a + i.qty, 0)})`}>
            <ul className="mt-2 divide-y divide-[var(--cb-line)]">{items.map((i) => (
              <li key={i.id} className="flex items-center gap-3 py-3">
                {i.image ? <img src={i.image} alt="" className="h-14 w-12 rounded-lg border border-[var(--cb-line)] object-cover" /> : <div className="h-14 w-12 rounded-lg bg-[var(--cb-well)]" />}
                <div className="min-w-0 flex-1 text-[13px]"><p className="font-semibold">{i.name}</p><p className="text-[var(--cb-muted)]">{[i.size && `Size ${i.size}`, i.color].filter(Boolean).join(" · ")}</p></div>
                <p className="text-[13px] tabular-nums text-[var(--cb-muted)]">{money(i.price)} × {i.qty}</p>
                <p className="w-24 text-right text-[13px] font-medium tabular-nums">{money(i.price * i.qty)}</p>
              </li>))}</ul>
          </Card>
          <Card title="Payment summary">
            <Row k="Subtotal" v={money(o.subtotal)} />
            {o.discount > 0 && <Row k={`Discount (${o.discount_code})`} v={`-${money(o.discount)}`} />}
            <Row k="Delivery" v="Cash on delivery" />
            <div className="flex justify-between border-t border-[var(--cb-line)] pt-3 text-[14px] font-semibold"><span>Total</span><span className="tabular-nums">{money(o.total)}</span></div>
          </Card>
          <Card title="Notes">
            {o.notes && <div className="mb-3 rounded-lg bg-[var(--cb-well)] p-3 text-[13px]"><p className="mb-1 text-[12px] font-medium text-[var(--cb-muted)]">Customer note</p>{o.notes}</div>}
            <textarea className={inp} rows={3} placeholder="Internal note (only you can see this)" value={note} onChange={(e) => setNote(e.target.value)} />
            <div className="mt-2 flex justify-end"><Btn onClick={() => patch({ admin_note: note })} disabled={note === o.admin_note}>Save note</Btn></div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="Status">
            <label className="block text-[12px] font-medium text-[var(--cb-muted)]">Order<select className={inp + " mt-1 capitalize"} value={o.status} onChange={(e) => patch({ status: e.target.value })}>{ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
            <label className="mt-3 block text-[12px] font-medium text-[var(--cb-muted)]">Payment<select className={inp + " mt-1 capitalize"} value={o.payment_status} onChange={(e) => patch({ payment_status: e.target.value })}>{PAYMENT_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
          </Card>
          <Card title="Customer">
            <p className="mt-1 text-[14px] font-semibold">{o.customer_name}</p>
            <p className="mt-2 text-[13px] text-[var(--cb-muted)]">{o.phone}</p>
            <div className="mt-2 flex gap-2"><a href={`tel:${phone}`} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--cb-line-2)] px-2.5 py-1 text-[13px] hover:bg-[var(--cb-well)]"><Phone size={13} />Call</a><a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--cb-line-2)] px-2.5 py-1 text-[13px] hover:bg-[var(--cb-well)]"><MessageCircle size={13} />WhatsApp</a></div>
            <p className="mt-4 text-[12px] font-medium text-[var(--cb-muted)]">Delivery address</p>
            <p className="text-[13px]">{o.address}<br />{o.city}</p>
          </Card>
          <Card title="Visitor details">
            <Row k="IP address" v={<code className="text-[12px]">{o.ip}</code>} />
            <Row k="Country" v={o.country ? `${flag(o.country)} ${countryName(o.country)}` : null} />
            <Row k="Device" v={<span className="capitalize">{o.device_type}</span>} />
            <Row k="Browser" v={o.browser} />
            <Row k="System" v={o.os} />
            <Row k="Came from" v={o.referrer} />
            <details className="mt-2 text-[12px] text-[var(--cb-muted)]"><summary className="cursor-pointer">User agent</summary><p className="mt-1 break-all">{o.user_agent}</p></details>
          </Card>
        </div>
      </div>
    </Page>
  )
}
