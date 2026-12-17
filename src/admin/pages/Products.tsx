import * as React from "react"
import { Plus, Search } from "lucide-react"
import { supabase } from "../../lib/supabase"
import { RACKS, rackOf } from "../../lib/racks"
import { Badge, Btn, Card, Empty, Page, Td, Th, inp, money } from "../ui"

export default function Products() {
  const [rows, setRows] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [q, setQ] = React.useState("")
  const [tab, setTab] = React.useState("all")
  React.useEffect(() => {
    supabase.from("products").select("*").neq("kind", "perfume").order("created_at", { ascending: false }).then(({ data }) => { setRows(data ?? []); setLoading(false) })
  }, [])
  const [err, setErr] = React.useState("")
  const assign = async (id: string, rack: string) => {
    setErr("")
    const { error } = await supabase.from("products").update({ rack: rack || null }).eq("id", id)
    if (error) return setErr("Rack not saved: " + error.message)
    setRows((all) => all.map((p) => (p.id === id ? { ...p, rack: rack || null } : p)))
  }
  const list = rows.filter((p) => (tab === "all" || p.status === tab) && (!q.trim() || `${p.name} ${p.category}`.toLowerCase().includes(q.toLowerCase())))
  return (
    <Page title="Products" actions={<Btn v="primary" onClick={() => (location.hash = "#/admin/products/new")}><Plus size={14} />Add product</Btn>}>
      <Card pad={false}>
        <div className="flex gap-1 border-b border-[var(--cb-line)] px-3 pt-2">
          {["all", "active", "draft"].map((s) => <button key={s} onClick={() => setTab(s)} className={`rounded-t-lg border-b-2 px-3 py-2 text-[13px] font-medium capitalize ${tab === s ? "border-[var(--cb-text)]" : "border-transparent text-[var(--cb-muted)]"}`}>{s}</button>)}
        </div>
        <div className="relative p-3"><Search size={14} className="absolute left-6 top-1/2 -translate-y-1/2 text-[var(--cb-faint)]" /><input className={inp + " !pl-8"} placeholder="Search products" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {err && <p role="alert" className="px-3 pb-2 text-[12px] text-[var(--cb-down)]">{err}</p>}
        {loading ? <p className="p-8 text-center text-[13px] text-[var(--cb-muted)]">Loading…</p> : !list.length ? (
          <Empty title={rows.length ? "No products match" : "Add your first product"} text={rows.length ? undefined : "Your store is empty. Add products with photos, sizes and colors and they appear on the website straight away."} action={!rows.length && <Btn v="primary" onClick={() => (location.hash = "#/admin/products/new")}>Add product</Btn>} />
        ) : (
          <div className="overflow-x-auto"><table className="w-full"><thead><tr><Th>Product</Th><Th>Status</Th><Th>Inventory</Th><Th>Category</Th><Th>Rack</Th><Th right>Price</Th></tr></thead><tbody>
            {list.map((p) => (
              <tr key={p.id} className="cursor-pointer hover:bg-[var(--cb-well)]" onClick={() => (location.hash = `#/admin/products/${p.id}`)}>
                <Td><div className="flex items-center gap-3">{p.images?.[0] ? <img src={p.images[0]} alt="" className="h-10 w-9 rounded-lg border border-[var(--cb-line)] object-cover" /> : <div className="h-10 w-9 rounded-lg bg-[var(--cb-well)]" />}<span className="font-medium">{p.name}</span></div></Td>
                <Td><Badge tone={p.status === "active" ? "green" : "gray"}>{p.status}</Badge></Td>
                <Td><Badge tone={p.stock ? "gray" : "red"}>{p.stock ? "In stock" : "Out of stock"}</Badge></Td>
                <Td>{p.category}</Td>
                <Td><select aria-label={`Rack for ${p.name}`} className={inp + " !w-auto"} value={p.rack ?? ""} onClick={(e) => e.stopPropagation()} onChange={(e) => assign(p.id, e.target.value)}>
                  <option value="">Auto: {RACKS.find((r) => r.id === rackOf(null, p.category))?.label ?? "none"}</option>
                  {RACKS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                  <option value="none">Not on a rack</option>
                </select></Td>
                <Td right>{p.sale_price != null && p.sale_price < p.price ? <><span className="mr-1 text-[var(--cb-faint)] line-through">{money(p.price)}</span>{money(p.sale_price)}</> : money(p.price)}</Td>
              </tr>))}
          </tbody></table></div>
        )}
      </Card>
    </Page>
  )
}
