import * as React from "react"

type Props = { values: number[]; labels: string[]; kind?: "line" | "bar"; format?: (n: number) => string; color?: string; height?: number }

/** Small dependency-free chart: area line or bars, with a hover tooltip. */
export function Chart({ values, labels, kind = "line", format = String, color = "#303030", height = 180 }: Props) {
  const [hi, setHi] = React.useState<number | null>(null)
  const W = 600, H = height, pt = 10, pb = 4
  const n = Math.max(values.length, 1)
  const max = Math.max(1, ...values) * 1.12
  const x = (i: number) => (kind === "bar" ? (i + 0.5) * (W / n) : n === 1 ? W / 2 : (i / (n - 1)) * W)
  const y = (v: number) => H - pb - (v / max) * (H - pt - pb)
  const line = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("")
  const area = values.length ? `${line}L${x(values.length - 1)} ${H}L${x(0)} ${H}Z` : ""
  const gid = React.useId().replace(/:/g, "")
  const move = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const f = (e.clientX - r.left) / r.width
    const i = kind === "bar" ? Math.floor(f * n) : Math.round(f * (n - 1))
    setHi(Math.max(0, Math.min(n - 1, i)))
  }
  const pct = (i: number) => (x(i) / W) * 100
  return (
    <div>
      <div className="relative" style={{ height: H }} onMouseMove={move} onMouseLeave={() => setHi(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".16" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
          {[0.25, 0.5, 0.75].map((g) => <line key={g} x1="0" x2={W} y1={H * g} y2={H * g} stroke="#ebebeb" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
          {kind === "bar"
            ? values.map((v, i) => <rect key={i} x={x(i) - (W / n) * 0.34} width={(W / n) * 0.68} y={y(v)} height={Math.max(0, H - pb - y(v))} rx="2" fill={color} opacity={hi === i ? 1 : 0.82} />)
            : <><path d={area} fill={`url(#${gid})`} /><path d={line} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" /></>}
        </svg>
        {hi != null && values[hi] != null && (
          <>
            {kind === "line" && <span className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white" style={{ left: `${pct(hi)}%`, top: (y(values[hi]) / H) * 100 + "%", background: color }} />}
            <div className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg bg-[var(--cb-pill)] px-2.5 py-1.5 text-[12px] text-white shadow-lg" style={{ left: `${Math.min(88, Math.max(12, pct(hi)))}%` }}>
              <span className="text-white/60">{labels[hi]}</span><br />{format(values[hi])}
            </div>
          </>
        )}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-[var(--cb-muted)]"><span>{labels[0]}</span><span>{labels[Math.floor((labels.length - 1) / 2)]}</span><span>{labels[labels.length - 1]}</span></div>
    </div>
  )
}

/** Horizontal share bars (countries, devices, pages). */
export function ShareBars({ rows }: { rows: { label: React.ReactNode; value: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  if (!rows.length) return <p className="py-6 text-center text-[13px] text-[var(--cb-muted)]">No data yet.</p>
  return (
    <ul className="space-y-2.5">
      {rows.map((r, i) => (
        <li key={i} className="text-[13px]">
          <div className="flex justify-between"><span className="truncate pr-3">{r.label}</span><span className="tabular-nums text-[var(--cb-muted)]">{r.value}</span></div>
          <div className="mt-1 h-1.5 rounded-full bg-[var(--cb-well)]"><div className="h-full rounded-full bg-[var(--cb-pill)]" style={{ width: `${(r.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  )
}
