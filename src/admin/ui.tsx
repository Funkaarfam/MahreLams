import * as React from "react"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"
import { pkr } from "../config"

export const money = (n: any) => pkr(Math.round(Number(n) || 0))
export const fmtDate = (d: string) => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
export const fmtShort = (d: string) => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
export function timeAgo(d: string | number) {
  const s = Math.max(0, (Date.now() - new Date(d).getTime()) / 1000)
  if (s < 60) return "just now"
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  return `${Math.floor(s / 86400)} d ago`
}
const okCountry = (c?: string | null) => !!c && /^[A-Za-z]{2}$/.test(c) && c !== "??"
export const countryName = (c?: string | null) => {
  if (!okCountry(c)) return "Unknown"
  try { return new Intl.DisplayNames(["en"], { type: "region" }).of(c!.toUpperCase()) || c! } catch { return c! }
}
export const flag = (c?: string | null) => okCountry(c) ? String.fromCodePoint(...[...c!.toUpperCase()].map((ch) => 127397 + ch.charCodeAt(0))) : "🌐"

export const inp = "w-full rounded-lg border border-[var(--cb-line-2)] bg-[var(--cb-surface)] px-3 py-2 text-[13px] text-[var(--cb-text)] outline-none transition placeholder:text-[var(--cb-faint)] focus:border-[var(--cb-text)] focus:shadow-[0_0_0_2px_rgba(48,48,48,.15)] disabled:bg-[var(--cb-well)]"

export function Card({ title, actions, children, className, pad = true }: { title?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string; pad?: boolean }) {
  return (
    <section className={cn("cb-pane rounded-[22px]", className)}>
      {(title || actions) && <header className="flex items-center justify-between gap-3 px-4 pt-4"><h3 className="text-[13px] font-semibold text-[var(--cb-text)]">{title}</h3>{actions}</header>}
      <div className={pad ? "p-4" : ""}>{children}</div>
    </section>
  )
}

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { v?: "primary" | "default" | "danger" | "plain" }
export function Btn({ v = "default", className, ...p }: BtnProps) {
  const base = "inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition active:scale-[.98] disabled:pointer-events-none disabled:opacity-50"
  const kinds = {
    primary: "bg-[var(--cb-pill)] text-[var(--cb-on-pill)] hover:opacity-90",
    default: "border border-[var(--cb-line-2)] bg-[var(--cb-surface)] text-[var(--cb-text)] shadow-[0_1px_0_rgba(26,26,26,.07)] hover:bg-[var(--cb-well)]",
    danger: "border border-[#e0b3b2] bg-[var(--cb-surface)] text-[var(--cb-down)] hover:bg-[#fff4f4]",
    plain: "text-[var(--cb-primary-ink)] hover:underline",
  }
  return <button type="button" {...p} className={cn(base, kinds[v], className)} />
}

const tones: Record<string, string> = {
  gray: "bg-[#e3e3e3] text-[var(--cb-text)]", green: "bg-[#cdfed4] text-[#014b40]", amber: "bg-[#ffd79d] text-[#5e4200]",
  blue: "bg-[#cfe4ff] text-[#00366f]", purple: "bg-[#e4d6ff] text-[#3c1d8f]", red: "bg-[#fed3d1] text-[var(--cb-down)]",
}
export function Badge({ tone = "gray", children }: { tone?: keyof typeof tones | string; children: React.ReactNode }) {
  return <span className={cn("inline-flex items-center rounded-lg px-2 py-0.5 text-[12px] font-medium capitalize", tones[tone] || tones.gray)}>{children}</span>
}
export const ORDER_STATUSES = ["pending", "confirmed", "shipped", "delivered", "cancelled"] as const
export const PAYMENT_STATUSES = ["pending", "paid", "refunded"] as const
export const statusTone = (s: string) => ({ pending: "amber", confirmed: "blue", shipped: "purple", delivered: "green", cancelled: "red", paid: "green", refunded: "gray" } as Record<string, string>)[s] || "gray"

export function Page({ title, back, actions, children, wide }: { title: React.ReactNode; back?: string; actions?: React.ReactNode; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={cn("mx-auto w-full pb-6", wide ? "max-w-[1100px]" : "max-w-none")}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {back && <a href={back} aria-label="Back" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--cb-glass-2)] text-[var(--cb-muted)] hover:bg-[var(--cb-well)]">←</a>}
          <h1 className="truncate text-[22px] font-bold tracking-[-0.02em] text-[var(--cb-text)]">{title}</h1>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  )
}

/** A round profile photo, or the person's initials when there is none (or it cannot load). */
export function Avatar({ name, src, size = 36, className }: { name: string; src?: string | null; size?: number; className?: string }) {
  const [bad, setBad] = React.useState(false)
  React.useEffect(() => setBad(false), [src])
  const initials = (name.match(/\b\w/g) ?? ["?"]).slice(0, 2).join("").toUpperCase()
  let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360
  const photo = !!src && !bad
  return (
    <span className={cn("relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full font-bold text-white", className)}
      style={{ width: size, height: size, fontSize: size * 0.38, background: photo ? undefined : `hsl(${h} 38% 38%)` }}>
      {photo ? <img src={src!} alt="" onError={() => setBad(true)} className="h-full w-full object-cover" /> : initials}
    </span>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return <label className="block text-[13px] text-[var(--cb-text)]"><span className="mb-1 block font-medium">{label}</span>{children}{hint && <span className="mt-1 block text-[12px] text-[var(--cb-muted)]">{hint}</span>}</label>
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={cn("relative h-5 w-9 shrink-0 rounded-full transition", on ? "bg-[var(--cb-pill)]" : "bg-[var(--cb-line-2)]")}>
      <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-[var(--cb-surface)] shadow transition-all", on ? "left-[18px]" : "left-0.5")} />
    </button>
  )
}

export function Modal({ title, onClose, children, footer }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[300] grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-xl bg-[var(--cb-surface)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--cb-line)] px-4 py-3"><h3 className="text-[14px] font-semibold">{title}</h3><button onClick={onClose} aria-label="Close" className="rounded-lg p-1 hover:bg-black/5"><X size={16} /></button></div>
        <div className="space-y-3 overflow-y-auto p-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-[var(--cb-line)] px-4 py-3">{footer}</div>}
      </div>
    </div>
  )
}

export function Empty({ title, text, action }: { title: string; text?: string; action?: React.ReactNode }) {
  return <div className="px-4 py-14 text-center"><p className="text-[14px] font-semibold text-[var(--cb-text)]">{title}</p>{text && <p className="mx-auto mt-1 max-w-sm text-[13px] text-[var(--cb-muted)]">{text}</p>}{action && <div className="mt-4">{action}</div>}</div>
}

export function Th({ children, right }: { children?: React.ReactNode; right?: boolean }) {
  return <th className={cn("whitespace-nowrap bg-[var(--cb-well)] px-4 py-2 text-[12px] font-medium text-[var(--cb-muted)]", right ? "text-right" : "text-left")}>{children}</th>
}
export function Td({ children, right, className }: { children?: React.ReactNode; right?: boolean; className?: string }) {
  return <td className={cn("whitespace-nowrap border-t border-[var(--cb-line)] px-4 py-2.5 text-[13px] text-[var(--cb-text)]", right && "text-right tabular-nums", className)}>{children}</td>
}

export function Stat({ label, value, now, prev, live }: { label: string; value: string; now?: number; prev?: number; live?: boolean }) {
  const d = now != null && prev != null && prev > 0 ? ((now - prev) / prev) * 100 : null
  return (
    <div className="px-4 py-3">
      <p className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--cb-muted)]">{live && <span className="h-2 w-2 animate-pulse rounded-full bg-[#29845a]" />}{label}</p>
      <p className="mt-1 text-[22px] font-semibold tabular-nums text-[var(--cb-text)]">{value}</p>
      {d != null && <p className={cn("text-[12px] font-medium", d >= 0 ? "text-[var(--cb-up)]" : "text-[var(--cb-down)]")}>{d >= 0 ? "▲" : "▼"} {Math.abs(d).toFixed(0)}%</p>}
    </div>
  )
}
