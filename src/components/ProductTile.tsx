import { ProductCard, type ProductVariantGroup } from "@/components/ui/product-card"
import type { Product } from "../data/products"
import { useCart } from "../lib/cart"
import { navigate } from "../lib/router"

export const SWATCH: Record<string, string> = {
  White: "#ffffff", Black: "#111111", Charcoal: "#36454f", Olive: "#556b2f",
  "Warm Gray": "#9a948a", "Off-white": "#f1ede4",
}

/** Known colour names, otherwise any valid CSS colour (red, navy, #ff0000), otherwise grey. */
export const swatch = (name: string) => SWATCH[name] ?? (typeof CSS !== "undefined" && CSS.supports("color", name) ? name : "#cccccc")

export const variantsOf = (p: Product): ProductVariantGroup[] => [
  { name: "Size", options: p.sizes.map((v) => ({ value: v, label: v })) },
  { name: "Color", options: p.colors.map((v) => ({ value: v, label: v, swatch: swatch(v) })) },
]

/** A product card that opens the full product page when you click it. Size, colour and the cart button still work in place. */
export function ProductTile({ p }: { p: Product }) {
  const { add } = useCart()
  return (
    <div
      className="relative flex h-full w-full min-w-0 cursor-pointer"
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("button,input,label,fieldset,a")) return
        navigate(`/product/${p.id}`)
      }}
    >
      <a href={`#/product/${p.id}`} className="sr-only">View {p.name}</a>
      <ProductCard
        className="wah-card h-full w-full transition-transform duration-300 hover:-translate-y-1"
        title={p.name}
        merchant={p.category}
        image={p.images[0]}
        imageAlt={p.name}
        badge={p.badge}
        price={p.price}
        salePrice={p.salePrice}
        currency="PKR"
        locale="en-PK"
        variants={variantsOf(p)}
        stock={p.stock ? "in-stock" : "out-of-stock"}
        onAddToCart={(sel) => add(p, sel["Size"], sel["Color"], 1)}
      />
    </div>
  )
}
