import type { Product as Dash, PerfumeDesign } from "../data/products"
import type { Product as Bottle } from "@/components/ui/product-shelf"

export const SHAPES: { id: PerfumeDesign["shape"]; label: string }[] = [
  { id: "perfume", label: "Classic flask" },
  { id: "mist", label: "Spray" },
  { id: "bottle", label: "Tall bottle" },
  { id: "dropper", label: "Attar dropper" },
]

export const BLANK_DESIGN: PerfumeDesign = {
  shape: "perfume", short: "", sub: "Eau de parfum", tagline: "",
  body: "#eeece8", cap: "#151515", label: "#eeece8", ink: "#1a1a1a", liquid: "#f1e2cd", glass: true,
  notes: "", ingredients: "", howTo: "",
}

/** A few starting looks so a new perfume never begins as a blank bottle. */
export const PRESETS: { name: string; d: Partial<PerfumeDesign> }[] = [
  { name: "Clear glass", d: { body: "#eeece8", cap: "#151515", label: "#eeece8", ink: "#1a1a1a", liquid: "#f1e2cd", glass: true } },
  { name: "Amber oud", d: { body: "#7a3f14", cap: "#141414", label: "#f6f2ea", ink: "#111111", liquid: "#b8752a", glass: true } },
  { name: "Rose", d: { body: "#f3dede", cap: "#b98a8a", label: "#fbf3f1", ink: "#5a3636", liquid: "#f0c7c7", glass: true } },
  { name: "Midnight", d: { body: "#1d2a3a", cap: "#c8a24a", label: "#1d2a3a", ink: "#f3ead8", liquid: "#3a5678", glass: true } },
  { name: "Matte white", d: { body: "#f3f1ec", cap: "#2b2b2b", label: "#f3f1ec", ink: "#1a1a1a", liquid: "#f3f1ec", glass: false } },
]

const list = (t: string) => t.split(/[,\n]/).map((x) => x.trim()).filter(Boolean)

/** Turns a dashboard product into a bottle for the perfume bar. */
export function toBottle(p: Dash): Bottle {
  const d = { ...BLANK_DESIGN, ...(p.design ?? {}) }
  const labels = p.sizes.length ? p.sizes : [""]
  const sizes = labels.map((label) => ({ label, price: p.sizePrices[label] ?? p.salePrice ?? p.price }))
  return {
    id: p.id, kind: d.shape, name: p.name, short: d.short || p.name, sub: d.sub || undefined, category: p.category,
    color: d.body, cap: d.cap, label: d.label, ink: d.ink, glass: d.glass, liquid: d.liquid,
    sizes, inStock: p.stock, badge: p.badge, image: p.images[0],
    tagline: d.tagline || undefined, description: p.description || undefined,
    notes: list(d.notes), ingredients: d.ingredients || undefined, howTo: d.howTo || undefined,
  }
}
