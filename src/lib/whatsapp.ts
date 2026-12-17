import { CONFIG, pkr } from "../config"
import type { CartLine } from "./cart"
export type Customer = { name: string; phone: string; city: string; address: string; notes: string }
const LINE = "━━━━━━━━━━━━━━━━━━"
export function validate(c: Customer) {
  const e: Partial<Record<keyof Customer, string>> = {}
  if (c.name.trim().length < 2) e.name = "Please enter your full name."
  const ph = c.phone.replace(/[\s-]/g, "")
  if (!/^(\+92|92|0)3\d{9}$/.test(ph)) e.phone = "Enter a valid Pakistani number, e.g. 0300 1234567."
  if (c.city.trim().length < 2) e.city = "Please enter your city."
  if (c.address.trim().length < 8) e.address = "Please enter your complete delivery address."
  return e
}
export type OrderExtra = { number?: number; discount?: number; code?: string | null; total?: number }
export function buildMessage(lines: CartLine[], c: Customer, extra: OrderExtra = {}) {
  const items = lines.map((l, i) =>
    `*Product ${i + 1}:*\nName: ${l.name}\n${l.size ? `Size: ${l.size}\n` : ""}${l.color ? `Color: ${l.color}\n` : ""}Quantity: ${l.qty}\nPrice: ${pkr(l.price)}${l.qty > 1 ? " each" : ""}\nItem Total: ${pkr(l.price * l.qty)}`).join("\n\n")
  const sub = lines.reduce((a, l) => a + l.price * l.qty, 0)
  return [`*NEW ORDER${extra.number ? " #" + extra.number : ""} — ${CONFIG.BRAND}*`, LINE, "*ORDER DETAILS*", items, LINE, "*ORDER SUMMARY*", `Subtotal: ${pkr(sub)}`,
    ...(extra.discount ? [`Discount${extra.code ? " (" + extra.code + ")" : ""}: -${pkr(extra.discount)}`] : []),
    `*Total: ${pkr(extra.total ?? sub)}*`, LINE,
    "*CUSTOMER DETAILS*", `Name: ${c.name}\nPhone: ${c.phone}\nCity: ${c.city}\nAddress: ${c.address}`,
    ...(c.notes.trim() ? ["*Additional Notes:*\n" + c.notes.trim()] : []), LINE,
    "Hello Mehre Lams, I would like to place this order. Please confirm availability and delivery details."].join("\n\n")
}
export const waLink = (text = "") => `https://wa.me/${CONFIG.WHATSAPP_NUMBER}${text ? "?text=" + encodeURIComponent(text) : ""}`
