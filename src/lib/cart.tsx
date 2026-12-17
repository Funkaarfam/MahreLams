import * as React from "react"
import type { Product } from "../data/products"
export type CartLine = { key: string; id: string; name: string; image: string; size: string; color: string; qty: number; price: number }
type Ctx = {
  lines: CartLine[]; count: number; subtotal: number; open: boolean; setOpen: (b: boolean) => void
  add: (p: Product, size: string, color: string, qty: number) => void; clear: () => void
  setQty: (key: string, qty: number) => void; remove: (key: string) => void
  toast: string; notify: (m: string) => void
}
const C = React.createContext<Ctx>(null as any)
export const useCart = () => React.useContext(C)
const KEY = "wah-cart-v2"
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = React.useState<CartLine[]>(() => {
    try { return JSON.parse(localStorage.getItem(KEY) || "[]") } catch { return [] }
  })
  const [open, setOpen] = React.useState(false)
  const [toast, setToast] = React.useState("")
  React.useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(lines)) } catch {} }, [lines])
  const notify = (m: string) => { setToast(m); window.setTimeout(() => setToast(""), 2200) }
  const add: Ctx["add"] = (p, size, color, qty) => {
    const key = [p.id, size, color].join("|")
    setLines((ls) => ls.some((l) => l.key === key)
      ? ls.map((l) => (l.key === key ? { ...l, qty: l.qty + qty } : l))
      : [...ls, { key, id: p.id, name: p.name, image: p.images[0] ?? "", size, color, qty, price: p.sizePrices[size] ?? p.salePrice ?? p.price }])
    notify("Added to your bag.")
  }
  const setQty = (key: string, qty: number) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, qty: Math.max(1, qty) } : l)))
  const clear = () => setLines([])
  const remove = (key: string) => setLines((ls) => ls.filter((l) => l.key !== key))
  const count = lines.reduce((a, l) => a + l.qty, 0)
  const subtotal = lines.reduce((a, l) => a + l.qty * l.price, 0)
  return <C.Provider value={{ lines, count, subtotal, open, setOpen, add, clear, setQty, remove, toast, notify }}>{children}</C.Provider>
}
