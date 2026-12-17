import * as React from "react"
import { supabase, configured } from "./supabase"
import type { Product } from "../data/products"

export const rowToProduct = (r: any): Product => ({
  id: r.id, name: r.name, category: r.category, collection: r.collection ?? "", description: r.description ?? "",
  price: Number(r.price),
  salePrice: r.sale_price != null && Number(r.sale_price) < Number(r.price) ? Number(r.sale_price) : undefined,
  images: r.images ?? [], sizes: r.sizes ?? [], colors: r.colors ?? [], stock: !!r.stock, badge: r.badge || undefined, rack: r.rack ?? undefined,
  kind: r.kind === "perfume" ? "perfume" : "apparel", design: r.design ?? undefined,
  sizePrices: Object.fromEntries(Object.entries(r.size_prices ?? {}).map(([k, v]) => [k, Number(v)])),
})

let cache: Product[] | null = null
let pending: Promise<Product[]> | null = null

export async function loadProducts(force = false): Promise<Product[]> {
  if (!configured) return []
  if (cache && !force) return cache
  if (!pending) {
    pending = (async () => {
      const { data, error } = await supabase.from("products").select("*").eq("status", "active")
        .order("position", { ascending: true }).order("created_at", { ascending: false })
      pending = null
      if (error) throw error
      cache = (data ?? []).map(rowToProduct)
      return cache
    })()
  }
  return pending
}

/** All active products from Supabase: clothing and perfumes together. */
export function useAllProducts() {
  const [products, setProducts] = React.useState<Product[]>(cache ?? [])
  const [loading, setLoading] = React.useState(!cache && configured)
  const [error, setError] = React.useState("")
  React.useEffect(() => {
    let on = true
    loadProducts(true).then((p) => { if (on) { setProducts(p); setLoading(false) } })
      .catch((e) => { if (on) { setError(String(e?.message || e)); setLoading(false) } })
    return () => { on = false }
  }, [])
  return { products, loading, error }
}

/** The clothing only (perfumes have their own bar on the home page). */
export function useProducts() {
  const r = useAllProducts()
  const products = React.useMemo(() => r.products.filter((p) => p.kind !== "perfume"), [r.products])
  return { ...r, products }
}

/** The perfumes only, in the order set in the dashboard. */
export function usePerfumes() {
  const r = useAllProducts()
  const products = React.useMemo(() => r.products.filter((p) => p.kind === "perfume"), [r.products])
  return { ...r, products }
}
