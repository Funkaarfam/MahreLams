import * as React from "react"
import { Banknote, Check } from "lucide-react"
import { cn } from "@/lib/utils"
import { pkr } from "../../config"

const DashedLine = () => <div className="w-full border-t-2 border-dashed border-border" aria-hidden="true" />

/** Deterministic barcode drawn from the order reference. */
const Barcode = ({ value }: { value: string }) => {
  const seed = value.split("").reduce((a, b) => ((a << 5) - a + b.charCodeAt(0)) & 0xffffffff, 0)
  const random = (s: number) => { const x = Math.sin(s) * 10000; return x - Math.floor(x) }
  const bars = Array.from({ length: 60 }).map((_, i) => ({ width: random(seed + i) > 0.7 ? 2.5 : 1.5 }))
  const spacing = 1.5
  const totalWidth = bars.reduce((a, b) => a + b.width + spacing, 0) - spacing
  const svgWidth = 250
  let x = (svgWidth - totalWidth) / 2
  return (
    <div className="flex flex-col items-center py-2">
      <svg xmlns="http://www.w3.org/2000/svg" width={svgWidth} height={70} viewBox={`0 0 ${svgWidth} 70`} aria-label={`Barcode for ${value}`} className="max-w-full fill-current text-foreground">
        {bars.map((b, i) => { const rx = x; x += b.width + spacing; return <rect key={i} x={rx} y="10" width={b.width} height="50" /> })}
      </svg>
      <p className="mt-2 text-sm tracking-[0.3em] text-muted-foreground">{value}</p>
    </div>
  )
}

const Confetti = () => {
  const colors = ["#111111", "#25d366", "#ffd6ba", "#cec8ff", "#bee4d2", "#ffe2c8"]
  const pieces = React.useMemo(() => Array.from({ length: 90 }).map((_, i) => ({
    left: Math.random() * 100, top: -20 + Math.random() * 10, rot: Math.random() * 360,
    dur: 2.5 + Math.random() * 2.5, delay: Math.random() * 2, color: colors[i % colors.length],
  })), [])
  return (
    <>
      <style>{`@keyframes tk-fall{0%{transform:translateY(-10vh) rotate(0deg);opacity:1}100%{transform:translateY(110vh) rotate(720deg);opacity:0}}
@keyframes tk-pop{from{opacity:0;transform:scale(.94) translateY(12px)}to{opacity:1;transform:none}}
@keyframes tk-ring{from{opacity:0;transform:scale(.5)}to{opacity:1;transform:scale(1)}}
@media (prefers-reduced-motion:reduce){.tk-anim{animation:none!important}}`}</style>
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        {pieces.map((p, i) => (
          <div key={i} className="tk-anim absolute h-4 w-2" style={{ left: `${p.left}%`, top: `${p.top}%`, backgroundColor: p.color, transform: `rotate(${p.rot}deg)`, animation: `tk-fall ${p.dur}s ${p.delay}s linear forwards` }} />
        ))}
      </div>
    </>
  )
}

export interface TicketProps extends React.HTMLAttributes<HTMLDivElement> {
  orderId: string
  amount: number
  date: Date
  customerName: string
  phone: string
  barcodeValue: string
  paymentLabel?: string
}

const AnimatedTicket = React.forwardRef<HTMLDivElement, TicketProps>(
  ({ className, orderId, amount, date, customerName, phone, barcodeValue, paymentLabel = "Cash on delivery", ...props }, ref) => {
    const [confetti, setConfetti] = React.useState(false)
    React.useEffect(() => {
      const a = setTimeout(() => setConfetti(true), 100)
      const b = setTimeout(() => setConfetti(false), 6000)
      return () => { clearTimeout(a); clearTimeout(b) }
    }, [])
    const formattedDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(date).replace(",", " •")
    return (
      <>
        {confetti && <Confetti />}
        <div ref={ref} className={cn("tk-anim relative z-10 w-full max-w-sm rounded-[2rem] bg-card text-card-foreground shadow-[0_20px_60px_rgba(17,17,17,0.12)]", className)} style={{ animation: "tk-pop .5s ease-out both" }} {...props}>
          {/* ticket cut-outs */}
          <div className="absolute -left-4 top-1/2 h-8 w-8 -translate-y-1/2 rounded-full bg-background" />
          <div className="absolute -right-4 top-1/2 h-8 w-8 -translate-y-1/2 rounded-full bg-background" />

          <div className="flex flex-col items-center p-8 text-center">
            <div className="tk-anim rounded-full bg-[#111] p-4 text-white" style={{ animation: "tk-ring .5s .2s ease-out both" }}><Check size={30} strokeWidth={2.5} /></div>
            <h1 className="mt-4 text-2xl font-semibold tracking-tight">Thank you!</h1>
            <p className="mt-1 text-muted-foreground">Your order has been placed successfully</p>
          </div>

          <div className="space-y-6 px-8 pb-8">
            <DashedLine />
            <div className="grid grid-cols-2 gap-4 text-left">
              <div><p className="text-xs uppercase text-muted-foreground">Order</p><p className="font-mono font-medium">{orderId}</p></div>
              <div className="text-right"><p className="text-xs uppercase text-muted-foreground">Total</p><p className="text-lg font-semibold">{pkr(amount)}</p></div>
            </div>
            <div><p className="text-xs uppercase text-muted-foreground">Date & Time</p><p className="font-medium">{formattedDate}</p></div>
            <div className="flex items-center gap-4 rounded-2xl bg-muted/60 p-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#111] text-white"><Banknote size={18} /></span>
              <div className="min-w-0"><p className="truncate font-semibold">{customerName}</p><p className="text-sm text-muted-foreground">{paymentLabel} · <span className="font-mono">{phone}</span></p></div>
            </div>
            <DashedLine />
            <Barcode value={barcodeValue} />
          </div>
        </div>
      </>
    )
  }
)
AnimatedTicket.displayName = "AnimatedTicket"
export { AnimatedTicket }
