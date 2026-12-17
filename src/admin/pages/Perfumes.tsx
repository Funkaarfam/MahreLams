import * as React from "react"
import { ArrowLeft, ArrowRight, ExternalLink, Plus } from "lucide-react"
import { supabase } from "../../lib/supabase"
import { goTo } from "../../lib/router"
import { rowToProduct } from "../../lib/store"
import { toBottle } from "../../lib/perfumes"
import { Bottle } from "@/components/ui/product-shelf"
import { Badge, Btn, Card, Empty, Page, money } from "../ui"

/** Every perfume on the perfume bar, in shelf order. Click one to edit it. */
export default function Perfumes() {
  const [rows, setRows] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [err, setErr] = React.useState("")

  const load = React.useCallback(async () => {
    const { data, error } = await supabase.from("products").select("*").eq("kind", "perfume")
      .order("position", { ascending: true }).order("created_at", { ascending: false })
    if (error) setErr(/kind|column/i.test(error.message) ? "Run supabase/perfumes.sql once in the Supabase SQL editor to switch on perfumes." : error.message)
    setRows(data ?? []); setLoading(false)
  }, [])
  React.useEffect(() => { load() }, [load])

  // move a bottle one place along the shelf: renumber everything, then save what changed
  const move = async (i: number, dir: -1 | 1) => {
    const j = i + dir
    if (j < 0 || j >= rows.length) return
    const next = [...rows]; [next[i], next[j]] = [next[j], next[i]]
    const changed = next.map((r, k) => ({ r, k })).filter(({ r, k }) => r.position !== k)
    setRows(next.map((r, k) => ({ ...r, position: k })))
    await Promise.all(changed.map(({ r, k }) => supabase.from("products").update({ position: k }).eq("id", r.id)))
  }

  return (
    <Page title="Perfumes" actions={<>
      <Btn onClick={() => goTo("perfume-bar")}><ExternalLink size={14} />View perfume bar</Btn>
      <Btn v="primary" onClick={() => (location.hash = "#/admin/perfumes/new")}><Plus size={14} />Add perfume</Btn>
    </>}>
      {err && <p className="mb-4 rounded-xl bg-[var(--cb-down-soft)] p-3 text-[13px] text-[var(--cb-down)]">{err}</p>}
      {loading ? <p className="p-8 text-center text-[13px] text-[var(--cb-muted)]">Loading…</p> : !rows.length ? (
        <Card><Empty title="Your perfume bar is empty" text="Add a perfume, design its bottle and set its sizes and prices. It appears on the shelf on your website the moment you save." action={<Btn v="primary" onClick={() => (location.hash = "#/admin/perfumes/new")}><Plus size={14} />Add your first perfume</Btn>} /></Card>
      ) : (
        <>
          <p className="mb-3 text-[13px] text-[var(--cb-muted)]">Shown on the shelf from left to right. Use the arrows to change the order.</p>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {rows.map((r, i) => {
              const p = rowToProduct(r)
              const prices = p.sizes.map((s) => p.sizePrices[s] ?? p.price)
              const price = prices.length ? Math.min(...prices) : p.price
              return (
                <li key={r.id} className="cb-pane group overflow-hidden rounded-[22px]">
                  <a href={`#/admin/perfumes/${r.id}`} className="block">
                    <div className="grid h-44 place-items-end justify-center bg-[#f3f1ed] px-6 pt-4 [.cb[data-theme=dark]_&]:bg-[#d9d6d0]">
                      <Bottle p={toBottle(p)} className="h-full w-[88px] transition-transform duration-300 group-hover:-translate-y-1" />
                    </div>
                    <div className="p-3.5">
                      <p className="truncate text-[14px] font-semibold">{p.name}</p>
                      <p className="mt-0.5 text-[13px] text-[var(--cb-muted)]">{p.sizes.length > 1 ? "From " : ""}{money(price)}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <Badge tone={r.status === "active" ? "green" : "gray"}>{r.status === "active" ? "On shelf" : "Draft"}</Badge>
                        {!p.stock && <Badge tone="red">Sold out</Badge>}
                      </div>
                    </div>
                  </a>
                  <div className="flex items-center justify-between border-t border-[var(--cb-line)] px-2 py-1.5 text-[12px] text-[var(--cb-faint)]">
                    <button type="button" aria-label={`Move ${p.name} left`} disabled={i === 0} onClick={() => move(i, -1)} className="rounded-lg p-1.5 hover:bg-[var(--cb-well)] disabled:opacity-30"><ArrowLeft size={15} /></button>
                    <span>Place {i + 1}</span>
                    <button type="button" aria-label={`Move ${p.name} right`} disabled={i === rows.length - 1} onClick={() => move(i, 1)} className="rounded-lg p-1.5 hover:bg-[var(--cb-well)] disabled:opacity-30"><ArrowRight size={15} /></button>
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </Page>
  )
}
