import * as React from "react"
import { Plus, Trash2 } from "lucide-react"
import { supabase } from "../../lib/supabase"
import { Badge, Btn, Card, Empty, Field, Modal, Page, Switch, Td, Th, fmtShort, inp, money } from "../ui"

const blank = { id: "", code: "", type: "percent", value: "", min_subtotal: "0", usage_limit: "", expires_at: "", active: true }
const toLocalInput = (iso?: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date(iso).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "")

export default function Discounts() {
  const [rows, setRows] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [f, setF] = React.useState<any | null>(null)
  const [err, setErr] = React.useState("")
  const load = React.useCallback(async () => {
    const { data } = await supabase.from("discount_codes").select("*").order("created_at", { ascending: false })
    setRows(data ?? []); setLoading(false)
  }, [])
  React.useEffect(() => { load() }, [load])

  const save = async () => {
    setErr("")
    const value = Number(f.value)
    if (!/^[A-Z0-9_-]{3,24}$/.test(f.code.trim().toUpperCase())) return setErr("Code must be 3–24 letters, numbers, - or _.")
    if (!(value > 0) || (f.type === "percent" && value > 100)) return setErr(f.type === "percent" ? "Percent must be between 1 and 100." : "Enter an amount above 0.")
    const row = { code: f.code.trim().toUpperCase(), type: f.type, value, min_subtotal: Number(f.min_subtotal) || 0, usage_limit: f.usage_limit === "" ? null : Number(f.usage_limit), expires_at: f.expires_at ? new Date(f.expires_at).toISOString() : null, active: f.active }
    const { error } = f.id ? await supabase.from("discount_codes").update(row).eq("id", f.id) : await supabase.from("discount_codes").insert(row)
    if (error) return setErr(error.code === "23505" ? "That code already exists." : error.message)
    setF(null); load()
  }
  const toggle = async (r: any) => { await supabase.from("discount_codes").update({ active: !r.active }).eq("id", r.id); load() }
  const del = async (r: any) => { if (confirm(`Delete code ${r.code}?`)) { await supabase.from("discount_codes").delete().eq("id", r.id); load() } }
  const status = (r: any) => !r.active ? <Badge>Off</Badge> : r.expires_at && new Date(r.expires_at) < new Date() ? <Badge tone="red">Expired</Badge> : r.usage_limit != null && r.used >= r.usage_limit ? <Badge tone="amber">Used up</Badge> : <Badge tone="green">Active</Badge>

  return (
    <Page title="Discounts" actions={<Btn v="primary" onClick={() => { setErr(""); setF(blank) }}><Plus size={14} />Create discount</Btn>}>
      <Card pad={false}>
        {loading ? <p className="p-8 text-center text-[13px] text-[var(--cb-muted)]">Loading…</p> : !rows.length ? <Empty title="No discount codes yet" text="Create a code like WINTER10 and customers can enter it at checkout." /> : (
          <div className="overflow-x-auto"><table className="w-full"><thead><tr><Th>Code</Th><Th>Status</Th><Th>Discount</Th><Th>Minimum</Th><Th right>Used</Th><Th>Expires</Th><Th /></tr></thead><tbody>
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-[var(--cb-well)]">
                <Td><button className="font-semibold hover:underline" onClick={() => { setErr(""); setF({ ...r, value: String(r.value), min_subtotal: String(r.min_subtotal), usage_limit: r.usage_limit ?? "", expires_at: toLocalInput(r.expires_at) }) }}>{r.code}</button></Td>
                <Td>{status(r)}</Td>
                <Td>{r.type === "percent" ? `${Number(r.value)}% off` : `${money(r.value)} off`}</Td>
                <Td>{Number(r.min_subtotal) ? money(r.min_subtotal) : "—"}</Td>
                <Td right>{r.used}{r.usage_limit != null && ` / ${r.usage_limit}`}</Td>
                <Td>{r.expires_at ? fmtShort(r.expires_at) : "Never"}</Td>
                <Td right><div className="flex items-center justify-end gap-3"><Switch on={r.active} onChange={() => toggle(r)} label={`Toggle ${r.code}`} /><button aria-label={`Delete ${r.code}`} onClick={() => del(r)} className="text-[var(--cb-faint)] hover:text-[var(--cb-down)]"><Trash2 size={15} /></button></div></Td>
              </tr>))}
          </tbody></table></div>
        )}
      </Card>
      {f && (
        <Modal title={f.id ? "Edit discount" : "Create discount"} onClose={() => setF(null)} footer={<><Btn onClick={() => setF(null)}>Cancel</Btn><Btn v="primary" onClick={save}>Save</Btn></>}>
          <Field label="Code"><input className={inp + " uppercase"} value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} placeholder="WINTER10" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Type"><select className={inp} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="percent">Percentage</option><option value="fixed">Fixed amount</option></select></Field>
            <Field label={f.type === "percent" ? "Percent off" : "Amount off (PKR)"}><input className={inp} inputMode="decimal" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Minimum spend (PKR)"><input className={inp} inputMode="decimal" value={f.min_subtotal} onChange={(e) => setF({ ...f, min_subtotal: e.target.value })} /></Field>
            <Field label="Usage limit" hint="Blank = unlimited"><input className={inp} inputMode="numeric" value={f.usage_limit} onChange={(e) => setF({ ...f, usage_limit: e.target.value })} /></Field>
          </div>
          <Field label="Expires (optional)"><input className={inp} type="datetime-local" value={f.expires_at} onChange={(e) => setF({ ...f, expires_at: e.target.value })} /></Field>
          <div className="flex items-center justify-between text-[13px]"><span>Active</span><Switch on={f.active} onChange={(v) => setF({ ...f, active: v })} label="Active" /></div>
          {err && <p className="text-[13px] text-[var(--cb-down)]">{err}</p>}
        </Modal>
      )}
    </Page>
  )
}
