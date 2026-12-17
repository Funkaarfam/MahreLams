import * as React from "react"
import { motion } from "framer-motion"
import { Search, X } from "lucide-react"
import type { Product } from "../data/products"
import { useProducts, usePerfumes } from "../lib/store"
import { goTo } from "../lib/router"
import { ProductTile } from "./ProductTile"

export function ShopPage({ focusSearch = false }: { focusSearch?: boolean }) {
  const { products: PRODUCTS, loading } = useProducts()
  const perfumes = usePerfumes().products
  const CATEGORIES = React.useMemo(() => ["All", ...Array.from(new Set(PRODUCTS.map((p) => p.category)))], [PRODUCTS])
  const [q, setQ] = React.useState("")
  const [cat, setCat] = React.useState<string>("All")
  const [sort, setSort] = React.useState("featured")
  const input = React.useRef<HTMLInputElement>(null)
  React.useEffect(() => { if (focusSearch) input.current?.focus() }, [focusSearch])

  const list = React.useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean)
    let l = PRODUCTS.filter((p) => {
      if (cat !== "All" && p.category !== cat) return false
      const hay = [p.name, p.category, p.description, p.badge ?? "", ...p.colors].join(" ").toLowerCase()
      return terms.every((t) => hay.includes(t))
    })
    const price = (p: Product) => p.salePrice ?? p.price
    if (sort === "low") l = [...l].sort((a, b) => price(a) - price(b))
    if (sort === "high") l = [...l].sort((a, b) => price(b) - price(a))
    if (sort === "newest") l = [...l].sort((a, b) => Number(b.badge === "NEW") - Number(a.badge === "NEW"))
    return l
  }, [q, cat, sort, PRODUCTS])

  return (
    <section className="mx-auto w-full max-w-7xl px-3 pb-10 pt-24 md:px-5 md:pt-28">
      <h1 className="text-4xl font-semibold tracking-tight md:text-6xl">Shop</h1>
      <p className="mt-3 text-neutral-600">Everything we make, in one place.</p>

      {perfumes.length > 0 && (
        <button type="button" onClick={() => goTo("perfume-bar")} className="glass mt-6 flex w-full items-center justify-between gap-3 rounded-[1.5rem] px-5 py-4 text-left transition hover:-translate-y-0.5">
          <span><span className="block font-semibold tracking-tight">Looking for a fragrance?</span><span className="block text-sm text-neutral-600">Visit the perfume bar — {perfumes.length} {perfumes.length === 1 ? "scent" : "scents"}.</span></span>
          <span aria-hidden className="text-xl">→</span>
        </button>
      )}

      <div className="glass mt-8 flex items-center gap-3 rounded-full py-2 pl-5 pr-2">
        <Search size={18} className="shrink-0 text-neutral-500" />
        <input
          ref={input}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search hoodies, shirts, black…"
          aria-label="Search products"
          className="min-w-0 flex-1 bg-transparent py-2 text-[15px] outline-none placeholder:text-neutral-400"
        />
        {q && (
          <button onClick={() => { setQ(""); input.current?.focus() }} aria-label="Clear search" className="grid h-9 w-9 place-items-center rounded-full bg-black/5 transition hover:bg-black/10">
            <X size={16} />
          </button>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => <button key={c} onClick={() => setCat(c)} data-on={cat === c} className="chip">{c}</button>)}
        </div>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort products" className="chip pr-3 outline-none">
          <option value="featured">Featured</option><option value="newest">Newest</option>
          <option value="low">Price: Low to High</option><option value="high">Price: High to Low</option>
        </select>
      </div>

      <p className="mt-6 text-sm text-neutral-500">{loading ? "Loading…" : <>{list.length} {list.length === 1 ? "product" : "products"}</>}{q && <> for “{q}”</>}</p>

      {!loading && PRODUCTS.length === 0 ? (
        <div className="glass mt-4 rounded-[2rem] px-6 py-16 text-center"><p className="text-xl font-semibold tracking-tight">New pieces are on the way.</p><p className="mt-2 text-neutral-600">Check back soon.</p></div>
      ) : !loading && list.length === 0 ? (
        <div className="glass mt-4 rounded-[2rem] px-6 py-16 text-center">
          <p className="text-xl font-semibold tracking-tight">Nothing matched your search</p>
          <p className="mt-2 text-neutral-600">Try a different word or clear the filters.</p>
          <button onClick={() => { setQ(""); setCat("All") }} className="btn btn-dark mt-6">Clear search</button>
        </div>
      ) : (
        <motion.div layout className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-[repeat(2,minmax(0,1fr))] md:gap-5 lg:grid-cols-[repeat(3,minmax(0,1fr))] xl:grid-cols-[repeat(4,minmax(0,1fr))]">
          {list.map((p) => (
            <motion.div layout key={p.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex min-w-0">
              <ProductTile p={p} />
            </motion.div>
          ))}
        </motion.div>
      )}
    </section>
  )
}
