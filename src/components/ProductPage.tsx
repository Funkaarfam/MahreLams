import * as React from "react"
import { ArrowLeft, Check, Minus, Plus, Truck, RotateCcw, MessageCircle } from "lucide-react"
import { useProducts } from "../lib/store"
import { pkr } from "../config"
import { useCart } from "../lib/cart"
import { navigate } from "../lib/router"
import { waLink } from "../lib/whatsapp"
import type { Product } from "../data/products"
import { ProductTile, swatch } from "./ProductTile"

export function ProductPage({ id }: { id: string }) {
  const { products, loading } = useProducts()
  const p = products.find((x) => x.id === id)
  if (loading && !p) return <section className="mx-auto max-w-xl px-3 pb-10 pt-32 text-center text-neutral-500">Loading…</section>
  if (!p) {
    return (
      <section className="mx-auto max-w-xl px-3 pb-10 pt-32 text-center">
        <div className="glass rounded-[2rem] px-6 py-16">
          <h1 className="text-2xl font-semibold tracking-tight">We couldn't find that product</h1>
          <button onClick={() => navigate("/shop")} className="btn btn-dark mt-6">Back to shop</button>
        </div>
      </section>
    )
  }
  return <Detail key={p.id} p={p} all={products} />
}

function Detail({ p, all }: { p: Product; all: Product[] }) {
  const { add } = useCart()
  const [img, setImg] = React.useState(0)
  const [size, setSize] = React.useState("")
  const [color, setColor] = React.useState(p.colors.length === 1 ? p.colors[0] : "")
  const [qty, setQty] = React.useState(1)
  const [err, setErr] = React.useState("")
  const [done, setDone] = React.useState(false)
  const related = all.filter((x) => x.id !== p.id).sort((a, b) => Number(b.category === p.category) - Number(a.category === p.category)).slice(0, 4)

  const submit = () => {
    if (!size) return setErr("Please select your size first.")
    if (!color) return setErr("Please select your color first.")
    add(p, size, color, qty)
    setDone(true)
    window.setTimeout(() => setDone(false), 1800)
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-3 pb-10 pt-24 md:px-5 md:pt-28">
      <button onClick={() => navigate("/shop")} className="chip inline-flex items-center gap-2"><ArrowLeft size={15} /> All products</button>

      <div className="mt-5 grid gap-4 md:grid-cols-2 md:gap-5">
        <div className="glass rounded-[2rem] p-3 md:rounded-[2.5rem] md:p-4">
          <img src={p.images[img] ?? ""} alt={p.name} className="aspect-[4/5] w-full rounded-[1.5rem] object-cover md:rounded-[2rem]" />
          <div className="mt-3 flex gap-2">
            {p.images.map((s, i) => (
              <button key={i} onClick={() => setImg(i)} aria-label={`Photo ${i + 1}`} className={`h-20 w-16 overflow-hidden rounded-2xl border-2 transition ${i === img ? "border-[#111]" : "border-transparent opacity-70 hover:opacity-100"}`}>
                <img src={s} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </div>

        <div className="glass flex flex-col rounded-[2rem] p-6 md:rounded-[2.5rem] md:p-10">
          <div className="flex items-center gap-2">
            <span className="chip pointer-events-none">{p.category}</span>
            {p.badge && <span className="rounded-full bg-[#111] px-3 py-1.5 text-xs font-medium text-white">{p.badge}</span>}
          </div>
          <h1 className="mt-5 text-3xl font-semibold tracking-tight md:text-5xl">{p.name}</h1>
          <p className="mt-4 flex items-baseline gap-3 text-2xl font-medium tabular-nums">
            {pkr(p.salePrice ?? p.price)}
            {p.salePrice && <span className="text-base text-neutral-400 line-through">{pkr(p.price)}</span>}
          </p>
          <p className="mt-5 leading-relaxed text-neutral-600">{p.description}</p>

          <p className="mt-8 text-sm font-medium">Size</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {p.sizes.map((s) => <button key={s} data-on={size === s} onClick={() => { setSize(s); setErr("") }} className="chip min-w-12 text-center">{s}</button>)}
          </div>

          <p className="mt-6 text-sm font-medium">Color{color && <span className="font-normal text-neutral-500"> — {color}</span>}</p>
          <div className="mt-3 flex flex-wrap gap-3">
            {p.colors.map((c) => (
              <button key={c} onClick={() => { setColor(c); setErr("") }} aria-label={c} title={c} className={`h-9 w-9 rounded-full border border-black/10 shadow-sm transition ${color === c ? "ring-2 ring-[#111] ring-offset-2 ring-offset-white" : "hover:scale-105"}`} style={{ background: swatch(c) }} />
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center rounded-full bg-black/5">
              <button className="rounded-full p-3.5 transition hover:bg-black/10" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Less"><Minus size={16} /></button>
              <span className="w-8 text-center font-medium tabular-nums">{qty}</span>
              <button className="rounded-full p-3.5 transition hover:bg-black/10" onClick={() => setQty(qty + 1)} aria-label="More"><Plus size={16} /></button>
            </div>
            <button disabled={!p.stock} onClick={submit} className="btn btn-dark flex-1 py-4">
              {!p.stock ? "Out of stock" : done ? <><Check size={16} /> Added to bag</> : "Add to bag"}
            </button>
          </div>
          {err && <p className="mt-4 text-sm font-medium text-red-700">{err}</p>}

          <a href={waLink(`Hello, I'm interested in the ${p.name}.`)} target="_blank" rel="noopener noreferrer" className="btn btn-glass mt-3"><MessageCircle size={16} />Ask about this piece</a>

          <div className="mt-8 grid gap-3 border-t border-black/5 pt-6 text-sm text-neutral-600 sm:grid-cols-2">
            <p className="flex items-center gap-2"><Truck size={16} /> Delivery across Pakistan</p>
            <p className="flex items-center gap-2"><RotateCcw size={16} /> Easy size exchanges</p>
          </div>
        </div>
      </div>

      {related.length > 0 && <><h2 className="mt-16 text-2xl font-semibold tracking-tight md:text-3xl">You may also like</h2>
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-[repeat(2,minmax(0,1fr))] md:gap-5 lg:grid-cols-[repeat(4,minmax(0,1fr))]">
        {related.map((r) => <div key={r.id} className="flex min-w-0"><ProductTile p={r} /></div>)}
      </div></>}
    </div>
  )
}
