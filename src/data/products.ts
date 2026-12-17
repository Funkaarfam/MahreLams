const U = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=900&q=80`
/** Lifestyle photos used on the home page. Products now live in Supabase (see the admin dashboard). */
export const IMGS = {
  tee: U("1521572163474-6864f9cf17ab"), shirt: U("1596755094514-f87e34085b2c"),
  hoodie: U("1556821840-3a63f95609a7"), tee2: U("1503341455253-b2e723bb3dbb"),
  menswear: U("1489987707025-afc232f7ea0f"), sweat: U("1572495532056-8583af1cbae0"),
  jacket: U("1551028719-00167b16eac5"), pants: U("1624378439575-d8705ad7ae80"),
}
/** How a perfume bottle is drawn on the perfume bar. Saved in products.design. */
export type BottleShape = "perfume" | "mist" | "bottle" | "dropper"
export type PerfumeDesign = {
  shape: BottleShape
  short: string; sub: string; tagline: string
  body: string; cap: string; label: string; ink: string; liquid: string; glass: boolean
  notes: string; ingredients: string; howTo: string
}
export type ProductKind = "apparel" | "perfume"
export type Product = {
  id: string; name: string; category: string; collection: string; description: string
  price: number; salePrice?: number; images: string[]; sizes: string[]; colors: string[]
  stock: boolean; badge?: string
  rack?: string; kind: ProductKind; design?: PerfumeDesign; sizePrices: Record<string, number>
}
