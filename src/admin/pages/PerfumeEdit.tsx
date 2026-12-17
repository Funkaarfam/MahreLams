import * as React from "react"
import { ImagePlus, Plus, Trash2, X } from "lucide-react"
import { supabase } from "../../lib/supabase"
import { navigate } from "../../lib/router"
import { BLANK_DESIGN, PRESETS, SHAPES, toBottle } from "../../lib/perfumes"
import type { PerfumeDesign, Product } from "../../data/products"
import { Bottle } from "@/components/ui/product-shelf"
import { cn } from "@/lib/utils"
import { Btn, Card, Field, Page, Switch, inp, money } from "../ui"
import { Chips } from "./ProductEdit"

const BUCKET = "product-images"
type SizeRow = { label: string; price: string }
const DEFAULT_SIZES: SizeRow[] = [{ label: "50 ml", price: "" }]

function ColorPick({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center gap-2.5 rounded-xl border border-[var(--cb-line-2)] bg-[var(--cb-surface)] px-2.5 py-2 text-[13px]">
      <span className="relative h-7 w-7 shrink-0 overflow-hidden rounded-full ring-1 ring-black/15" style={{ background: value }}>
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label={label} />
      </span>
      <span className="min-w-0"><span className="block font-medium">{label}</span><span className="block text-[11px] uppercase text-[var(--cb-faint)]">{value}</span></span>
    </label>
  )
}

export default function PerfumeEdit({ id }: { id: string }) {
  const isNew = id === "new"
  const [name, setName] = React.useState("")
  const [description, setDescription] = React.useState("")
  const [sizes, setSizes] = React.useState<SizeRow[]>(DEFAULT_SIZES)
  const [d, setD] = React.useState<PerfumeDesign>({ ...BLANK_DESIGN })
  const [images, setImages] = React.useState<string[]>([])
  const [status, setStatus] = React.useState("active")
  const [stock, setStock] = React.useState(true)
  const [badge, setBadge] = React.useState("")
  const [position, setPosition] = React.useState<number | null>(null)
  const [loading, setLoading] = React.useState(!isNew)
  const [busy, setBusy] = React.useState(false)
  const [up, setUp] = React.useState(false)
  const [msg, setMsg] = React.useState("")
  const set = (p: Partial<PerfumeDesign>) => setD((x) => ({ ...x, ...p }))

  React.useEffect(() => {
    if (isNew) return
    supabase.from("products").select("*").eq("id", id).maybeSingle().then(({ data }) => {
      if (data) {
        setName(data.name); setDescription(data.description ?? ""); setImages(data.images ?? []); setStatus(data.status); setStock(!!data.stock)
        setBadge(data.badge ?? ""); setPosition(data.position)
        setD({ ...BLANK_DESIGN, ...(data.design ?? {}) })
        const sp = data.size_prices ?? {}
        const labels: string[] = data.sizes?.length ? data.sizes : DEFAULT_SIZES.map((s) => s.label)
        setSizes(labels.map((label) => ({ label, price: String(sp[label] ?? data.price ?? "") })))
      }
      setLoading(false)
    })
  }, [id, isNew])

  // what the shelf will show, drawn live from the form
  const preview = React.useMemo(() => {
    const sizePrices: Record<string, number> = {}
    for (const s of sizes) if (s.label.trim() && Number(s.price) >= 0 && s.price !== "") sizePrices[s.label.trim()] = Number(s.price)
    const labels = sizes.map((s) => s.label.trim()).filter(Boolean)
    const p: Product = {
      id: "preview", name: name || "Perfume name", category: "Perfume", collection: "", description, price: 0,
      images, sizes: labels, colors: [], stock, badge: badge || undefined, kind: "perfume", design: d, sizePrices,
    }
    return toBottle(p)
  }, [name, description, sizes, d, images, stock, badge])
  const lowest = Math.min(...preview.sizes.map((s) => s.price))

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
    setImages((x) => [...x, ...urls]); setUp(false)
  }

  const save = async () => {
    setMsg("")
    if (!name.trim()) return setMsg("Add the perfume's name.")
    const rows = sizes.map((s) => ({ label: s.label.trim().slice(0, 20), price: s.price.trim() === "" ? NaN : Number(s.price) })).filter((s) => s.label || !Number.isNaN(s.price))
    if (!rows.length) return setMsg("Add at least one size with a price.")
    if (rows.some((s) => !s.label)) return setMsg("Every size needs a name, like 50 ml.")
    if (rows.some((s) => !Number.isFinite(s.price) || s.price < 0)) return setMsg("Every size needs a valid price.")
    if (new Set(rows.map((s) => s.label.toLowerCase())).size !== rows.length) return setMsg("Two sizes have the same name.")
    const size_prices = Object.fromEntries(rows.map((s) => [s.label, s.price]))
    setBusy(true)
    let pos = position
    if (pos == null) {
      const { data } = await supabase.from("products").select("position").eq("kind", "perfume").order("position", { ascending: false }).limit(1)
      pos = data?.length ? Number(data[0].position) + 1 : 0
    }
    const row = {
      kind: "perfume", name: name.trim(), description, category: "Perfume", collection: "", price: Math.min(...rows.map((s) => s.price)), sale_price: null,
      images, sizes: rows.map((s) => s.label), colors: [] as string[], size_prices, stock, badge: badge.trim() || null, status,
      design: { ...d, short: d.short.trim() || name.trim() }, position: pos,
    }
    if (isNew) {
      const { data, error } = await supabase.from("products").insert(row).select("id").single()
      setBusy(false)
      if (error) return setMsg(/kind|design|size_prices|column/i.test(error.message) ? "Run supabase/perfumes.sql once in the Supabase SQL editor first." : error.message)
      navigate(`/admin/perfumes/${data.id}`)
    } else {
      const { error } = await supabase.from("products").update(row).eq("id", id)
      setBusy(false)
      setMsg(error ? error.message : "Saved ✓")
    }
  }

  const del = async () => {
    if (!confirm(`Delete "${name}"? It leaves the perfume bar. Past orders keep their details.`)) return
    const { error } = await supabase.from("products").delete().eq("id", id)
    if (error) return setMsg(error.message)
    const names = images.filter((u) => u.includes(`/${BUCKET}/`)).map((u) => decodeURIComponent(u.split(`/${BUCKET}/`)[1]))
    if (names.length) await supabase.storage.from(BUCKET).remove(names)
    navigate("/admin/perfumes")
  }

  if (loading) return <Page title="Loading…" back="#/admin/perfumes"><span /></Page>
  const usesPhoto = images.length > 0
  const label = (txt: string, hint?: string) => ({ label: txt, hint })

  return (
    <Page wide back="#/admin/perfumes" title={isNew ? "Add perfume" : name || "Edit perfume"}
      actions={<>{msg && <span role="status" className={`text-[12px] ${msg.endsWith("✓") ? "text-[var(--cb-up)]" : "text-[var(--cb-down)]"}`}>{msg}</span>}{!isNew && <Btn v="danger" onClick={del}><Trash2 size={14} />Delete</Btn>}<Btn v="primary" onClick={save} disabled={busy || up}>{busy ? "Saving…" : "Save"}</Btn></>}>
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Card title="Perfume">
            <div className="mt-3 space-y-4">
              <Field {...label("Name")}><input className={inp} value={name} onChange={(e) => setName(e.target.value)} placeholder="Oud Royale" /></Field>
              <Field {...label("One-line tagline", "Shown under the name on the product page.")}><input className={inp} value={d.tagline} onChange={(e) => set({ tagline: e.target.value })} placeholder="Smoke, amber and rose." maxLength={90} /></Field>
              <Field {...label("Description")}><textarea className={inp} rows={4} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
              <Field {...label("Scent notes", "Press Enter after each note.")}>
                <Chips values={d.notes.split(",").map((x) => x.trim()).filter(Boolean)} onChange={(v) => set({ notes: v.join(", ") })} placeholder="Oud, Amber, Rose…" quick={["Oud", "Musk", "Amber", "Rose", "Vanilla", "Sandalwood", "Jasmine", "Citrus"]} />
              </Field>
            </div>
          </Card>

          <Card title="Sizes and prices">
            <div className="mt-3 space-y-2.5">
              {sizes.map((s, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input className={inp + " !w-32"} aria-label="Size name" value={s.label} maxLength={20} placeholder="50 ml" onChange={(e) => setSizes(sizes.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)))} />
                  <div className="relative flex-1"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[12px] text-[var(--cb-faint)]">PKR</span>
                    <input className={inp + " !pl-11"} aria-label={`Price for ${s.label || "size"}`} inputMode="decimal" value={s.price} placeholder="6500" onChange={(e) => setSizes(sizes.map((x, k) => (k === i ? { ...x, price: e.target.value.replace(/[^\d.]/g, "") } : x)))} /></div>
                  <button type="button" aria-label="Remove size" disabled={sizes.length === 1} onClick={() => setSizes(sizes.filter((_, k) => k !== i))} className="rounded-lg p-2 text-[var(--cb-muted)] hover:bg-[var(--cb-well)] disabled:opacity-30"><X size={15} /></button>
                </div>
              ))}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Btn onClick={() => setSizes([...sizes, { label: "", price: "" }])}><Plus size={13} />Add size</Btn>
                {["30 ml", "50 ml", "100 ml"].filter((q) => !sizes.some((s) => s.label === q)).map((q) => <button key={q} type="button" onClick={() => setSizes([...sizes.filter((s) => s.label || s.price), { label: q, price: "" }])} className="rounded-md border border-dashed border-[var(--cb-line-2)] px-2 py-1 text-[12px] text-[var(--cb-muted)] hover:bg-[var(--cb-well)]">+ {q}</button>)}
              </div>
              <p className="text-[12px] text-[var(--cb-muted)]">Customers pick a size; the price you set here is what they are charged. The first size is the one shown first.</p>
            </div>
          </Card>

          <Card title="Bottle">
            <div className="mt-3 space-y-5">
              {usesPhoto && <p className="rounded-lg bg-[var(--cb-well)] p-3 text-[12.5px] text-[var(--cb-muted)]">Your photo is shown on the shelf instead of the drawn bottle. Remove the photo below to use the drawn bottle again.</p>}
              <div className={cn("space-y-5", usesPhoto && "opacity-50")}>
                <div>
                  <p className="mb-2 text-[13px] font-medium">Shape</p>
                  <div className="flex flex-wrap gap-2">{SHAPES.map((sh) => (
                    <button key={sh.id} type="button" aria-pressed={d.shape === sh.id} onClick={() => set({ shape: sh.id })}
                      className={cn("rounded-full border px-3.5 py-1.5 text-[13px] font-semibold", d.shape === sh.id ? "border-[var(--cb-text)] bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "border-[var(--cb-line-2)] text-[var(--cb-muted)] hover:bg-[var(--cb-well)]")}>{sh.label}</button>))}</div>
                </div>
                <div>
                  <p className="mb-2 text-[13px] font-medium">Quick looks</p>
                  <div className="flex flex-wrap gap-2">{PRESETS.map((pr) => (
                    <button key={pr.name} type="button" onClick={() => set(pr.d)} className="flex items-center gap-2 rounded-full border border-[var(--cb-line-2)] px-3 py-1.5 text-[13px] hover:bg-[var(--cb-well)]">
                      <i className="h-3.5 w-3.5 rounded-full ring-1 ring-black/15" style={{ background: pr.d.liquid }} /><i className="-ml-3 h-3.5 w-3.5 rounded-full ring-1 ring-black/15" style={{ background: pr.d.cap }} />{pr.name}</button>))}</div>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <ColorPick label="Glass or body" value={d.body} onChange={(v) => set({ body: v })} />
                  <ColorPick label="Perfume inside" value={d.liquid} onChange={(v) => set({ liquid: v })} />
                  <ColorPick label="Cap" value={d.cap} onChange={(v) => set({ cap: v })} />
                  <ColorPick label="Printed text" value={d.ink} onChange={(v) => set({ ink: v })} />
                  {(d.shape === "bottle" || d.shape === "dropper") && <ColorPick label="Paper label" value={d.label} onChange={(v) => set({ label: v })} />}
                </div>
                <div className="flex items-center justify-between text-[13px]"><span><span className="block font-medium">See-through glass</span><span className="text-[12px] text-[var(--cb-muted)]">Shows the perfume inside the bottle.</span></span><Switch on={d.glass} onChange={(v) => set({ glass: v })} label="See-through glass" /></div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field {...label("Name printed on the bottle", "Leave empty to use the name.")}><input className={inp} value={d.short} onChange={(e) => set({ short: e.target.value })} placeholder={name || "Oud Royale"} maxLength={28} /></Field>
                  <Field {...label("Second line")}><input className={inp} value={d.sub} onChange={(e) => set({ sub: e.target.value })} placeholder="Eau de parfum" maxLength={28} /></Field>
                </div>
              </div>
            </div>
          </Card>

          <Card title="Photo (optional)">
            <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
              {images.map((u, i) => (
                <div key={u} className="group relative aspect-[4/5] overflow-hidden rounded-lg border border-[var(--cb-line)]">
                  <img src={u} alt="" className="h-full w-full object-cover" />
                  {i === 0 && <span className="absolute left-1.5 top-1.5 rounded-md bg-[var(--cb-pill)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--cb-on-pill)]">On shelf</span>}
                  <button type="button" aria-label="Remove photo" onClick={() => setImages(images.filter((_, k) => k !== i))} className="absolute bottom-1.5 right-1.5 rounded-md bg-[var(--cb-surface)]/90 p-1 opacity-0 transition group-hover:opacity-100 focus:opacity-100"><Trash2 size={13} /></button>
                </div>))}
              <label className="grid aspect-[4/5] cursor-pointer place-items-center rounded-lg border border-dashed border-[var(--cb-line-2)] text-center text-[12px] text-[var(--cb-muted)] hover:bg-[var(--cb-well)]">
                <span><ImagePlus className="mx-auto mb-1" size={20} />{up ? "Uploading…" : "Add photo"}</span>
                <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { upload(e.target.files); e.target.value = "" }} />
              </label>
            </div>
            <p className="mt-2 text-[12px] text-[var(--cb-muted)]">A bottle photo on a plain white or light background looks best. The first photo replaces the drawn bottle on the shelf.</p>
          </Card>

          <Card title="More details (optional)">
            <div className="mt-3 space-y-4">
              <Field {...label("Ingredients")}><textarea className={inp} rows={2} value={d.ingredients} onChange={(e) => set({ ingredients: e.target.value })} /></Field>
              <Field {...label("How to use")}><textarea className={inp} rows={2} value={d.howTo} onChange={(e) => set({ howTo: e.target.value })} placeholder="Spray on pulse points." /></Field>
            </div>
          </Card>
        </div>

        <div className="space-y-4 lg:sticky lg:top-0 lg:self-start">
          <Card title="On the shelf">
            <div className="mt-3 overflow-hidden rounded-xl bg-[#f3f1ed] pt-5 text-[#111] [.cb[data-theme=dark]_&]:bg-[#d9d6d0]">
              <div className="grid h-52 place-items-end justify-center px-6"><Bottle p={preview} className="h-full w-[132px]" /></div>
              <div aria-hidden className="relative -mt-[2px] h-[10px] bg-[linear-gradient(to_bottom,#ffffff,#e6e6ea)]" />
              <div className="px-3 pb-4 pt-3 text-center"><p className="truncate text-[14px] font-medium">{name || "Perfume name"}</p><p className="text-[13px] text-[#6f6a64]">{preview.sizes.length > 1 ? "From " : ""}{money(Number.isFinite(lowest) ? lowest : 0)}</p></div>
            </div>
          </Card>
          <Card title="Status">
            <select className={inp + " mt-3"} value={status} onChange={(e) => setStatus(e.target.value)}><option value="active">On the shelf</option><option value="draft">Draft — hidden</option></select>
            <div className="mt-4 flex items-center justify-between text-[13px]"><span>In stock</span><Switch on={stock} onChange={setStock} label="In stock" /></div>
            <div className="mt-4"><Field {...label("Badge", "Small label on the product page, like NEW.")}><input className={inp} list="pbadges" value={badge} onChange={(e) => setBadge(e.target.value)} placeholder="NEW" maxLength={16} /><datalist id="pbadges">{["NEW", "BESTSELLER", "LIMITED"].map((b) => <option key={b} value={b} />)}</datalist></Field></div>
          </Card>
        </div>
      </div>
    </Page>
  )
}
