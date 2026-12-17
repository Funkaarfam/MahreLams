import * as React from "react"
import { ImagePlus, Star, Trash2, X } from "lucide-react"
import { supabase } from "../../lib/supabase"
import { RACKS } from "../../lib/racks"
import { navigate } from "../../lib/router"
import { Btn, Card, Field, Page, Switch, inp } from "../ui"

const BUCKET = "product-images"
const blank = { name: "", description: "", category: "", collection: "", price: "", sale_price: "", images: [] as string[], sizes: [] as string[], colors: [] as string[], stock: true, badge: "", status: "active" }

export function Chips({ values, onChange, placeholder, quick }: { values: string[]; onChange: (v: string[]) => void; placeholder: string; quick?: string[] }) {
  const [t, setT] = React.useState("")
  const add = (v: string) => { v = v.trim(); if (v && !values.some((x) => x.toLowerCase() === v.toLowerCase())) onChange([...values, v]); setT("") }
  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[var(--cb-line-2)] bg-[var(--cb-surface)] p-1.5">
        {values.map((v) => <span key={v} className="inline-flex items-center gap-1 rounded-md bg-[var(--cb-well)] px-2 py-1 text-[12px]">{v}<button type="button" aria-label={`Remove ${v}`} onClick={() => onChange(values.filter((x) => x !== v))}><X size={11} /></button></span>)}
        <input value={t} onChange={(e) => setT(e.target.value)} placeholder={values.length ? "" : placeholder} className="min-w-24 flex-1 bg-transparent px-1 py-1 text-[13px] outline-none"
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(t) } else if (e.key === "Backspace" && !t) onChange(values.slice(0, -1)) }} onBlur={() => add(t)} />
      </div>
      {quick && <div className="mt-2 flex flex-wrap gap-1.5">{quick.filter((q) => !values.includes(q)).map((q) => <button key={q} type="button" onClick={() => add(q)} className="rounded-md border border-dashed border-[var(--cb-line-2)] px-2 py-0.5 text-[12px] text-[var(--cb-muted)] hover:bg-[var(--cb-well)]">+ {q}</button>)}</div>}
    </div>
  )
}

export default function ProductEdit({ id }: { id: string }) {
  const isNew = id === "new"
  const [f, setF] = React.useState<any>(blank)
  const [loading, setLoading] = React.useState(!isNew)
  const [cats, setCats] = React.useState<string[]>([])
  const [busy, setBusy] = React.useState(false)
  const [up, setUp] = React.useState(false)
  const [msg, setMsg] = React.useState("")
  const set = (p: Record<string, any>) => setF((x: any) => ({ ...x, ...p }))

  React.useEffect(() => {
    supabase.from("products").select("category").neq("kind", "perfume").then(({ data }) => setCats(Array.from(new Set((data ?? []).map((r: any) => r.category).filter(Boolean)))))
    if (isNew) return
    supabase.from("products").select("*").eq("id", id).maybeSingle().then(({ data }) => {
      if (data) setF({ ...data, price: String(data.price), sale_price: data.sale_price ?? "", badge: data.badge ?? "" })
      setLoading(false)
    })
  }, [id, isNew])

  const upload = async (files: FileList | null) => {
    if (!files?.length) return
    setUp(true); setMsg("")
    const urls: string[] = []
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) { setMsg("Only image files are allowed."); continue }
      if (file.size > 8 * 1024 * 1024) { setMsg(`${file.name} is over 8 MB.`); continue }
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "")
      const path = `${crypto.randomUUID()}.${ext}`
      const { error } = await supabase.storage.from(BUCKET).upload(path, file, { cacheControl: "31536000", contentType: file.type })
      if (error) { setMsg("Upload failed: " + error.message); continue }
      urls.push(supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl)
    }
    setF((x: any) => ({ ...x, images: [...x.images, ...urls] }))
    setUp(false)
  }
  const cover = (i: number) => set({ images: [f.images[i], ...f.images.filter((_: any, k: number) => k !== i)] })

  const save = async () => {
    setMsg("")
    const price = Number(f.price)
    if (!f.name.trim()) return setMsg("Add a title.")
    if (!Number.isFinite(price) || price < 0 || f.price === "") return setMsg("Enter a valid price.")
    const sale = f.sale_price === "" ? null : Number(f.sale_price)
    if (sale != null && (!Number.isFinite(sale) || sale < 0 || sale >= price)) return setMsg("Sale price must be lower than the price.")
    setBusy(true)
    const row = { name: f.name.trim(), description: f.description, category: f.category.trim() || "General", collection: f.collection.trim(), price, sale_price: sale, images: f.images, sizes: f.sizes, colors: f.colors, stock: f.stock, badge: f.badge.trim() || null, status: f.status, ...("rack" in f ? { rack: f.rack || null } : {}) }
    if (isNew) {
      const { data, error } = await supabase.from("products").insert(row).select("id").single()
      setBusy(false)
      if (error) return setMsg(error.message)
      navigate(`/admin/products/${data.id}`)
    } else {
      const { error } = await supabase.from("products").update(row).eq("id", id)
      setBusy(false)
      setMsg(error ? error.message : "Saved ✓")
    }
  }
  const del = async () => {
    if (!confirm(`Delete "${f.name}"? Past orders keep their details, but the product disappears from the store.`)) return
    const { error } = await supabase.from("products").delete().eq("id", id)
    if (error) return setMsg(error.message)
    const names = (f.images as string[]).filter((u) => u.includes(`/${BUCKET}/`)).map((u) => decodeURIComponent(u.split(`/${BUCKET}/`)[1]))
    if (names.length) await supabase.storage.from(BUCKET).remove(names)
    navigate("/admin/products")
  }

  if (loading) return <Page title="Loading…" back="#/admin/products"><span /></Page>
  return (
    <Page wide back="#/admin/products" title={isNew ? "Add product" : f.name || "Edit product"}
      actions={<>{msg && <span className={`text-[12px] ${msg.endsWith("✓") ? "text-[var(--cb-up)]" : "text-[var(--cb-down)]"}`}>{msg}</span>}{!isNew && <Btn v="danger" onClick={del}><Trash2 size={14} />Delete</Btn>}<Btn v="primary" onClick={save} disabled={busy || up}>{busy ? "Saving…" : "Save"}</Btn></>}>
      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="space-y-4">
          <Card>
            <div className="space-y-4">
              <Field label="Title"><input className={inp} value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Essential Oversized Tee" /></Field>
              <Field label="Description"><textarea className={inp} rows={5} value={f.description} onChange={(e) => set({ description: e.target.value })} /></Field>
            </div>
          </Card>
          <Card title="Media">
            <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
              {f.images.map((u: string, i: number) => (
                <div key={u} className="group relative aspect-[4/5] overflow-hidden rounded-lg border border-[var(--cb-line)]">
                  <img src={u} alt="" className="h-full w-full object-cover" />
                  {i === 0 && <span className="absolute left-1.5 top-1.5 rounded-md bg-[var(--cb-pill)] px-1.5 py-0.5 text-[11px] font-medium text-white">Cover</span>}
                  <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-gradient-to-t from-black/60 to-transparent p-1.5 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
                    {i > 0 && <button type="button" title="Make cover" aria-label="Make cover" onClick={() => cover(i)} className="rounded-md bg-[var(--cb-surface)]/90 p-1"><Star size={13} /></button>}
                    <button type="button" title="Remove" aria-label="Remove image" onClick={() => set({ images: f.images.filter((_: any, k: number) => k !== i) })} className="rounded-md bg-[var(--cb-surface)]/90 p-1"><Trash2 size={13} /></button>
                  </div>
                </div>))}
              <label className="grid aspect-[4/5] cursor-pointer place-items-center rounded-lg border border-dashed border-[var(--cb-line-2)] text-center text-[12px] text-[var(--cb-muted)] hover:bg-[var(--cb-well)]">
                <span><ImagePlus className="mx-auto mb-1" size={20} />{up ? "Uploading…" : "Add images"}</span>
                <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { upload(e.target.files); e.target.value = "" }} />
              </label>
            </div>
            <p className="mt-2 text-[12px] text-[var(--cb-muted)]">The first image is the cover. Hover an image to make it the cover or remove it.</p>
          </Card>
          <Card title="Pricing">
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <Field label="Price (PKR)"><input className={inp} inputMode="decimal" value={f.price} onChange={(e) => set({ price: e.target.value })} placeholder="2499" /></Field>
              <Field label="Sale price (optional)" hint="Shows the price struck through with a discount badge."><input className={inp} inputMode="decimal" value={f.sale_price} onChange={(e) => set({ sale_price: e.target.value })} /></Field>
            </div>
          </Card>
          <Card title="Variants">
            <div className="mt-3 space-y-4">
              <Field label="Sizes"><Chips values={f.sizes} onChange={(v) => set({ sizes: v })} placeholder="Type a size and press Enter" quick={["XS", "S", "M", "L", "XL", "XXL", "28", "30", "32", "34", "36"]} /></Field>
              <Field label="Colors" hint="Use plain color names (Black, Navy, Olive) or hex codes like #ff0000."><Chips values={f.colors} onChange={(v) => set({ colors: v })} placeholder="Type a color and press Enter" quick={["Black", "White", "Navy", "Olive", "Grey", "Beige"]} /></Field>
            </div>
          </Card>
        </div>
        <div className="space-y-4">
          <Card title="Status">
            <select className={inp + " mt-3"} value={f.status} onChange={(e) => set({ status: e.target.value })}><option value="active">Active — visible on the store</option><option value="draft">Draft — hidden</option></select>
            <div className="mt-4 flex items-center justify-between text-[13px]"><span>In stock</span><Switch on={f.stock} onChange={(v) => set({ stock: v })} label="In stock" /></div>
          </Card>
          <Card title="Organization">
            <div className="mt-3 space-y-3">
              <Field label="Rack" hint="Which home page rack this product hangs on.">
                <select className={inp} value={f.rack ?? ""} onChange={(e) => set({ rack: e.target.value })}>
                  <option value="">Automatic (from category)</option>
                  {RACKS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                  <option value="none">Not on a rack</option>
                </select>
              </Field>
              <Field label="Category">
                <input className={inp} list="cats" value={f.category} onChange={(e) => set({ category: e.target.value })} placeholder="Tees" />
                <datalist id="cats">{cats.map((c) => <option key={c} value={c} />)}</datalist>
              </Field>
              <Field label="Collection"><input className={inp} value={f.collection} onChange={(e) => set({ collection: e.target.value })} placeholder="Winter 2026" /></Field>
              <Field label="Badge" hint="Small label on the product card."><input className={inp} list="badges" value={f.badge} onChange={(e) => set({ badge: e.target.value })} placeholder="NEW" /><datalist id="badges">{["NEW", "BESTSELLER", "SALE", "LIMITED"].map((b) => <option key={b} value={b} />)}</datalist></Field>
            </div>
          </Card>
        </div>
      </div>
    </Page>
  )
}
