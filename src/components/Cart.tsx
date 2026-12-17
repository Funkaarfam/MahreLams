import * as React from "react"
import { AnimatePresence, motion } from "framer-motion"
import { X, Minus, Plus, MessageCircle, ArrowLeft, Check, ShieldCheck, Truck, Banknote, User, Phone, MapPin, Building2, StickyNote, Tag, ShoppingBag } from "lucide-react"
import { useCart } from "../lib/cart"
import { navigate } from "../lib/router"
import { pkr } from "../config"
import { buildMessage, validate, waLink, type Customer, type OrderExtra } from "../lib/whatsapp"
import { supabase, configured } from "../lib/supabase"
import { parseDevice } from "../lib/device"
import { AnimatedTicket } from "@/components/ui/ticket-confirmation-card"

export function CartDrawer({ onCheckout }: { onCheckout: () => void }) {
  const { open, setOpen, lines, setQty, remove, subtotal } = useCart()
  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[80] bg-black/30 backdrop-blur-sm" onClick={() => setOpen(false)}>
          <motion.aside initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "tween", duration: 0.35 }} onClick={(e) => e.stopPropagation()} className="glass ml-auto flex h-[calc(100%-1.5rem)] w-[calc(100%-1.5rem)] max-w-md flex-col overflow-hidden rounded-[2rem] text-[#111] m-3 ">
            <div className="flex items-center justify-between p-6 pb-3"><h3 className="text-xl font-semibold tracking-tight">Your bag</h3><button onClick={() => setOpen(false)} aria-label="Close" className="grid h-10 w-10 place-items-center rounded-full bg-black/5 transition hover:bg-black/10"><X size={18} /></button></div>
            {lines.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
                <p className="text-xl font-semibold">Your bag is waiting for something good.</p>
                <button onClick={() => { setOpen(false); navigate("/shop") }} className="btn btn-dark">Continue shopping</button>
              </div>
            ) : (<>
              <ul className="flex-1 space-y-4 overflow-y-auto px-6 py-3">{lines.map((l) => (
                <li key={l.key} className="flex gap-4 rounded-3xl bg-white/60 p-3">
                  {l.image ? <img src={l.image} alt={l.name} className="h-24 w-20 rounded-2xl object-cover" /> : <div className="grid h-24 w-20 place-items-center rounded-2xl bg-black/5 text-[11px] text-neutral-400">No photo</div>}
                  <div className="flex-1 text-sm">
                    <p className="font-semibold">{l.name}</p>
                    <p className="text-neutral-500">{[l.size && `Size ${l.size}`, l.color].filter(Boolean).join(" · ")}</p>
                    <p>{pkr(l.price)}</p>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="inline-flex items-center rounded-full bg-black/5">
                        <button className="rounded-full p-2 transition hover:bg-black/10" onClick={() => setQty(l.key, l.qty - 1)} aria-label="Less"><Minus size={14} /></button>
                        <span className="w-8 text-center">{l.qty}</span>
                        <button className="rounded-full p-2 transition hover:bg-black/10" onClick={() => setQty(l.key, l.qty + 1)} aria-label="More"><Plus size={14} /></button>
                      </div>
                      <button onClick={() => remove(l.key)} className="text-xs text-neutral-500 underline-offset-2 hover:underline">Remove</button>
                    </div>
                  </div>
                  <p className="text-sm font-semibold">{pkr(l.price * l.qty)}</p>
                </li>))}</ul>
              <div className="p-6 pt-3">
                <div className="mb-4 flex justify-between font-semibold"><span>Subtotal</span><span>{pkr(subtotal)}</span></div>
                <button onClick={() => { setOpen(false); onCheckout() }} className="btn btn-dark w-full py-4">Checkout</button>
              </div></>)}
          </motion.aside>
        </motion.div>)}
    </AnimatePresence>
  )
}

type Errs = Partial<Record<keyof Customer, string>>

function Section({ n, title, sub, children }: { n: number; title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="glass rounded-[2rem] p-5 md:p-7">
      <div className="flex items-center gap-3">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-[#111] text-xs font-semibold text-white">{n}</span>
        <div><h3 className="text-lg font-semibold tracking-tight">{title}</h3>{sub && <p className="text-xs text-neutral-500">{sub}</p>}</div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  )
}

export function Checkout({ onClose }: { onClose: () => void }) {
  const { lines, subtotal, notify, clear, setQty, remove } = useCart()
  const [c, setC] = React.useState<Customer>({ name: "", phone: "", city: "", address: "", notes: "" })
  const [errs, setErrs] = React.useState<Errs>({})
  const [touched, setTouched] = React.useState<Partial<Record<keyof Customer, boolean>>>({})
  const [code, setCode] = React.useState("")
  const [applied, setApplied] = React.useState<{ code: string; amount: number } | null>(null)
  const [codeMsg, setCodeMsg] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [done, setDone] = React.useState<{ number?: number; total: number; url: string; name: string; phone: string; date: Date } | null>(null)
  const discount = applied ? Math.min(applied.amount, subtotal) : 0
  const total = subtotal - discount

  React.useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose() }
    window.addEventListener("keydown", onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey) }
  }, [onClose])

  const set = (k: keyof Customer, v: string) => {
    const next = { ...c, [k]: v }
    setC(next)
    if (touched[k]) setErrs((p) => ({ ...p, [k]: validate(next)[k] }))
  }
  const blur = (k: keyof Customer) => { setTouched((t) => ({ ...t, [k]: true })); setErrs((p) => ({ ...p, [k]: validate(c)[k] })) }

  const applyCode = async () => {
    if (!code.trim()) return
    if (!configured) return setCodeMsg("Discount codes are unavailable right now.")
    const { data, error } = await supabase.rpc("check_discount", { p_code: code, p_subtotal: subtotal })
    if (error || !data) return setCodeMsg("Could not check that code. Try again.")
    setCodeMsg(data.message)
    setApplied(data.valid ? { code: data.code, amount: Number(data.amount) } : null)
  }

  const send = async () => {
    const e = validate(c); setErrs(e)
    setTouched({ name: true, phone: true, city: true, address: true, notes: true })
    if (Object.keys(e).length) {
      const first = (Object.keys(e) as (keyof Customer)[])[0]
      document.getElementById(`co-${first}`)?.focus()
      return
    }
    if (!lines.length) return notify("Your bag is empty.")
    setBusy(true)
    // open the tab now (inside the click) so phone browsers don't block it, then point it at WhatsApp once the order is saved
    const w = window.open("about:blank", "_blank")
    let extra: OrderExtra = {}
    let saved = false
    if (configured) {
      const { data, error } = await supabase.rpc("place_order", {
        p_customer: c,
        p_items: lines.map((l) => ({ product_id: l.id, size: l.size, color: l.color, qty: l.qty })),
        p_code: applied?.code ?? null,
        p_device: { ...parseDevice(), referrer: document.referrer },
      })
      if (error && error.message.startsWith("WAH:")) { w?.close(); setBusy(false); return notify(error.message.slice(4)) }
      if (!error && data) { saved = true; extra = { number: data.number, discount: data.discount, code: applied?.code, total: data.total } }
    }
    const url = waLink(buildMessage(lines, c, extra))
    if (w) w.location.href = url; else window.location.href = url
    if (saved) { setDone({ number: extra.number, total: extra.total ?? total, url, name: c.name.trim(), phone: c.phone.trim(), date: new Date() }); clear() }
    setBusy(false)
  }

  const input = (k: keyof Customer, label: string, Icon: React.ElementType, opts: { area?: boolean; placeholder?: string; optional?: boolean; mode?: "tel"; auto?: string } = {}) => (
    <div>
      <label htmlFor={`co-${k}`} className="flex items-baseline justify-between text-xs font-medium text-neutral-600">
        <span>{label}</span>{opts.optional && <span className="text-[11px] font-normal text-neutral-400">Optional</span>}
      </label>
      <div className="relative">
        <Icon size={16} className={`pointer-events-none absolute left-4 text-neutral-400 ${opts.area ? "top-[1.45rem]" : "top-1/2 mt-[0.2rem] -translate-y-1/2"}`} />
        {opts.area
          ? <textarea id={`co-${k}`} rows={3} value={c[k]} placeholder={opts.placeholder} autoComplete={opts.auto} onChange={(e) => set(k, e.target.value)} onBlur={() => blur(k)} aria-invalid={!!errs[k]} className={`field !pl-11 ${errs[k] ? "!border-red-400" : ""}`} />
          : <input id={`co-${k}`} value={c[k]} placeholder={opts.placeholder} autoComplete={opts.auto} inputMode={opts.mode} onChange={(e) => set(k, e.target.value)} onBlur={() => blur(k)} aria-invalid={!!errs[k]} className={`field !pl-11 ${errs[k] ? "!border-red-400" : ""}`} />}
      </div>
      {errs[k] && <p className="mt-1.5 pl-1 text-xs font-medium text-red-700">{errs[k]}</p>}
    </div>
  )

  const shell = "fixed inset-0 z-[90] overflow-y-auto bg-[#f3f0eb]/85 text-[#111] backdrop-blur-2xl"

  if (done) return (
    <div className="fixed inset-0 z-[90] overflow-y-auto bg-[#f3f0eb] text-[#111]">
      <div className="relative z-10 mx-auto flex min-h-full max-w-sm flex-col items-center justify-center gap-4 px-4 py-10">
        <AnimatedTicket orderId={done.number ? `#${done.number}` : "—"} amount={done.total} date={done.date} customerName={done.name} phone={done.phone} barcodeValue={String(done.number ?? Date.now()).padStart(10, "0")} />
        <p className="max-w-xs text-center text-sm text-neutral-600">Press <b>Send</b> in WhatsApp so we can confirm your order with you.</p>
        <a href={done.url} target="_blank" rel="noreferrer" className="btn btn-green w-full max-w-sm py-4"><MessageCircle size={18} />Open WhatsApp again</a>
        <button onClick={() => { onClose(); navigate("/shop") }} className="btn btn-glass w-full max-w-sm py-4">Continue shopping</button>
      </div>
    </div>
  )

  if (!lines.length) return (
    <div className={shell}>
      <div className="mx-auto flex min-h-full max-w-lg items-center px-4 py-10">
        <div className="glass w-full rounded-[2.5rem] p-10 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-black/5"><ShoppingBag size={24} /></span>
          <h2 className="mt-5 text-2xl font-semibold tracking-tight">Your bag is empty</h2>
          <p className="mt-2 text-neutral-600">Add a piece or two and come back.</p>
          <button onClick={() => { onClose(); navigate("/shop") }} className="btn btn-dark mt-6">Browse the shop</button>
        </div>
      </div>
    </div>
  )

  return (
    <div className={shell}>
      <div className="mx-auto w-full max-w-6xl px-3 pb-36 pt-5 md:px-5 md:pb-14 md:pt-8">
        <div className="flex items-center justify-between gap-3">
          <button onClick={onClose} className="chip inline-flex items-center gap-2"><ArrowLeft size={15} /> Back to bag</button>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600"><ShieldCheck size={15} /> Secure checkout</span>
        </div>
        <div className="mt-6 md:mt-8">
          <h2 className="text-3xl font-semibold tracking-tight md:text-5xl">Checkout</h2>
          <p className="mt-2 text-neutral-600">Tell us where to send your order. You pay when it arrives.</p>
        </div>

        <div className="mt-6 grid items-start gap-4 md:mt-8 lg:grid-cols-[1fr_26rem] lg:gap-5">
          <div className="space-y-4 lg:space-y-5">
            <Section n={1} title="Your details" sub="So we can reach you about your order.">
              <div className="grid gap-4 md:grid-cols-2">
                {input("name", "Full name", User, { placeholder: "Your full name", auto: "name" })}
                {input("phone", "Phone number", Phone, { placeholder: "0300 1234567", mode: "tel", auto: "tel" })}
              </div>
            </Section>

            <Section n={2} title="Delivery" sub="Where should we deliver?">
              <div className="space-y-4">
                {input("city", "City", Building2, { placeholder: "e.g. Islamabad", auto: "address-level2" })}
                {input("address", "Complete delivery address", MapPin, { area: true, placeholder: "House / street / area / landmark", auto: "street-address" })}
                {input("notes", "Order notes", StickyNote, { area: true, optional: true, placeholder: "Anything we should know?" })}
              </div>
            </Section>

            <Section n={3} title="Payment" sub="Simple and safe, no card needed.">
              <div className="flex items-start gap-4 rounded-2xl border-2 border-[#111] bg-white/70 p-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#111] text-white"><Banknote size={18} /></span>
                <div className="flex-1"><p className="font-semibold">Cash on delivery</p><p className="mt-0.5 text-sm text-neutral-600">Pay in cash when your order reaches your door.</p></div>
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#111] text-white"><Check size={14} /></span>
              </div>
              <div className="mt-3 flex items-start gap-3 rounded-2xl bg-[#25d366]/10 p-4 text-sm text-neutral-700">
                <MessageCircle size={18} className="mt-0.5 shrink-0 text-[#128c4a]" />
                <p>After you place your order, WhatsApp opens with everything filled in. Your order is confirmed once you press <b>Send</b> there.</p>
              </div>
            </Section>
          </div>

          <aside className="glass rounded-[2rem] p-5 md:p-7 lg:sticky lg:top-6">
            <div className="flex items-center justify-between"><h3 className="text-lg font-semibold tracking-tight">Order summary</h3><span className="text-xs text-neutral-500">{lines.reduce((a, l) => a + l.qty, 0)} items</span></div>
            <ul className="mt-4 max-h-[22rem] space-y-3 overflow-y-auto pr-1">{lines.map((l) => (
              <li key={l.key} className="flex gap-3 rounded-3xl bg-white/60 p-2.5 text-sm">
                <img src={l.image} alt={l.name} className="h-20 w-16 shrink-0 rounded-2xl object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{l.name}</p>
                  <p className="text-xs text-neutral-500">{[l.size && `Size ${l.size}`, l.color].filter(Boolean).join(" · ")}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="inline-flex items-center rounded-full bg-black/5">
                      <button type="button" className="rounded-full p-1.5 transition hover:bg-black/10" onClick={() => setQty(l.key, l.qty - 1)} aria-label="Less"><Minus size={13} /></button>
                      <span className="w-6 text-center text-xs font-medium">{l.qty}</span>
                      <button type="button" className="rounded-full p-1.5 transition hover:bg-black/10" onClick={() => setQty(l.key, l.qty + 1)} aria-label="More"><Plus size={13} /></button>
                    </div>
                    <button type="button" onClick={() => remove(l.key)} className="text-xs text-neutral-500 underline-offset-2 hover:underline">Remove</button>
                  </div>
                </div>
                <p className="shrink-0 font-semibold">{pkr(l.price * l.qty)}</p>
              </li>))}</ul>

            <div className="mt-5 border-t border-black/5 pt-5">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag size={15} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" />
                  <input value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setApplied(null); setCodeMsg("") }} onKeyDown={(e) => { if (e.key === "Enter") applyCode() }} placeholder="Discount code" aria-label="Discount code" className="field !mt-0 !pl-10 uppercase" />
                </div>
                <button type="button" onClick={applyCode} className="btn btn-glass">Apply</button>
              </div>
              {codeMsg && <p className={`mt-2 pl-1 text-xs font-medium ${applied ? "text-green-700" : "text-red-700"}`}>{codeMsg}</p>}
            </div>

            <dl className="mt-5 space-y-2 text-sm">
              <div className="flex justify-between text-neutral-600"><dt>Subtotal</dt><dd>{pkr(subtotal)}</dd></div>
              {discount > 0 && <div className="flex justify-between text-green-700"><dt>Discount ({applied?.code})</dt><dd>-{pkr(discount)}</dd></div>}
              <div className="flex justify-between text-neutral-600"><dt>Payment</dt><dd>Cash on delivery</dd></div>
              <div className="flex items-baseline justify-between border-t border-black/5 pt-4 text-lg font-semibold"><dt>Total</dt><dd>{pkr(total)}</dd></div>
            </dl>

            <button onClick={send} disabled={busy} className="btn btn-green mt-6 hidden w-full py-4 lg:inline-flex"><MessageCircle size={18} />{busy ? "Placing order…" : "Place order on WhatsApp"}</button>
            <div className="mt-5 grid grid-cols-2 gap-2 text-xs text-neutral-600">
              <div className="flex items-center gap-2 rounded-2xl bg-white/50 px-3 py-2.5"><Truck size={15} /> Delivered to your door</div>
              <div className="flex items-center gap-2 rounded-2xl bg-white/50 px-3 py-2.5"><ShieldCheck size={15} /> Pay only on arrival</div>
            </div>
          </aside>
        </div>
      </div>

      {/* Phone: sticky total + button */}
      <div className="glass fixed inset-x-0 bottom-0 z-10 flex items-center gap-4 rounded-t-[1.75rem] px-5 py-4 lg:hidden" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
        <div><p className="text-xs text-neutral-500">Total</p><p className="text-lg font-semibold leading-tight">{pkr(total)}</p></div>
        <button onClick={send} disabled={busy} className="btn btn-green flex-1 py-4"><MessageCircle size={18} />{busy ? "Placing…" : "Place order"}</button>
      </div>
    </div>
  )
}
