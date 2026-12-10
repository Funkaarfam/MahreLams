"use client"

import * as React from "react"
import gsap from "gsap"

/*
 * Garment hero stage — one garment floating over a soft colour wash, with a
 * huge word behind it. The pieces take turns on their own; the pills under it
 * (or a click on the garment) choose one. The old piece lifts out through the
 * top as the next rises in from below, the wash changes colour, and a band of
 * light crosses the cloth. The garment idles on a slow float and leans towards
 * a mouse. With reduced motion pieces swap in place and nothing moves.
 */

export type StageItem = {
  /** Pill label and alt text. */
  name: string
  /** The huge word behind the garment. Defaults to `name`. */
  word?: string
  /** Colour of the wash and of the word. */
  tint: string
  /** Colour of the dot on the pill. Defaults to `tint`. */
  dot?: string
  /** The garment on a transparent background. */
  src: string
  /** Caption under the garment. Defaults to `name`. */
  title?: string
}

export type GarmentHeroStageProps = {
  items: StageItem[]
  /** Width ÷ height of the garment images. Default 1. */
  ratio?: number
  /** Milliseconds each piece stays on show. 0 turns the rotation off. Default 5200. */
  interval?: number
  /** Called when the garment is clicked or tapped. */
  onOpen?: (item: StageItem, index: number) => void
  className?: string
}

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

export default function GarmentHeroStage({ items, ratio = 1, interval = 5200, onOpen, className }: GarmentHeroStageProps) {
  const n = items.length
  const [active, setActive] = React.useState(0)
  const [paused, setPaused] = React.useState(false)
  const shown = React.useRef(0)
  const rootRef = React.useRef(null as HTMLDivElement | null)
  const floatRef = React.useRef(null as HTMLDivElement | null)
  const tiltRef = React.useRef(null as HTMLDivElement | null)
  const floorRef = React.useRef(null as HTMLSpanElement | null)
  const sheenRef = React.useRef(null as HTMLSpanElement | null)
  const capRef = React.useRef(null as HTMLParagraphElement | null)
  const pieces = React.useRef([] as (HTMLImageElement | null)[])
  const words = React.useRef([] as (HTMLSpanElement | null)[])

  React.useLayoutEffect(() => {
    pieces.current.forEach((el, i) => el && gsap.set(el, { yPercent: 0, rotation: 0, autoAlpha: i === shown.current ? 1 : 0 }))
    words.current.forEach((el, i) => el && gsap.set(el, { yPercent: 0, autoAlpha: i === shown.current ? 1 : 0 }))
  }, [n])

  // Slow float while on screen.
  React.useEffect(() => {
    const wrap = floatRef.current
    const floor = floorRef.current
    const root = rootRef.current
    if (!wrap || !floor || !root || reduced()) return
    const tl = gsap.timeline({ repeat: -1, yoyo: true, defaults: { duration: 2.8, ease: "sine.inOut" } })
    tl.to(wrap, { y: "-2.2cqw" }, 0).to(floor, { scaleX: 0.86, opacity: 0.6 }, 0)
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? tl.resume() : tl.pause()))
    io.observe(root)
    return () => {
      io.disconnect()
      tl.kill()
    }
  }, [])

  // Lean towards a mouse.
  React.useEffect(() => {
    const root = rootRef.current
    const tilt = tiltRef.current
    const floor = floorRef.current
    if (!root || !tilt || !floor || reduced() || !window.matchMedia("(pointer: fine)").matches) return
    gsap.set(tilt, { transformPerspective: 1100 })
    const ry = gsap.quickTo(tilt, "rotationY", { duration: 0.8, ease: "power3.out" })
    const rx = gsap.quickTo(tilt, "rotationX", { duration: 0.8, ease: "power3.out" })
    const fx = gsap.quickTo(floor, "x", { duration: 0.9, ease: "power3.out" })
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return
      const r = root.getBoundingClientRect()
      const nx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1))
      const ny = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1))
      ry(nx * 12)
      rx(-ny * 7)
      fx(-nx * 14)
    }
    const leave = () => {
      ry(0)
      rx(0)
      fx(0)
    }
    root.addEventListener("pointermove", move)
    root.addEventListener("pointerleave", leave)
    return () => {
      root.removeEventListener("pointermove", move)
      root.removeEventListener("pointerleave", leave)
    }
  }, [])

  const sweep = (delay: number) => {
    const sh = sheenRef.current
    if (!sh || reduced()) return
    gsap.fromTo(sh, { backgroundPosition: "130% 0%" }, { backgroundPosition: "-30% 0%", duration: 1.2, ease: "power2.inOut", delay })
  }
  React.useEffect(() => {
    sweep(0.6)
  }, [])

  const go = (next: number) => {
    const prev = shown.current
    if (next === prev || next < 0 || next >= n) return
    shown.current = next
    setActive(next)
    const p = pieces.current
    const w = words.current
    ;[p, w].forEach((list) =>
      list.forEach((el, i) => {
        if (!el) return
        gsap.killTweensOf(el)
        if (i !== prev && i !== next) gsap.set(el, { autoAlpha: 0, yPercent: 0, rotation: 0 })
      }),
    )
    if (reduced()) {
      ;[p, w].forEach((list) => {
        if (list[prev]) gsap.set(list[prev], { autoAlpha: 0, yPercent: 0, rotation: 0 })
        if (list[next]) gsap.set(list[next], { autoAlpha: 1, yPercent: 0, rotation: 0 })
      })
      return
    }
    if (p[prev]) gsap.to(p[prev], { yPercent: -130, rotation: -7, autoAlpha: 0, duration: 0.45, ease: "power2.in" })
    if (p[next]) gsap.fromTo(p[next], { yPercent: 130, rotation: 9, autoAlpha: 0 }, { yPercent: 0, rotation: 0, autoAlpha: 1, duration: 0.7, ease: "back.out(1.3)", delay: 0.06 })
    if (w[prev]) gsap.to(w[prev], { yPercent: -70, autoAlpha: 0, duration: 0.55, ease: "power2.in" })
    if (w[next]) gsap.fromTo(w[next], { yPercent: 70, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.9, ease: "power3.out", delay: 0.1 })
    if (capRef.current) gsap.fromTo(capRef.current, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: "power2.out", delay: 0.15 })
    sweep(0.55)
  }

  // Take turns on their own, unless hovered or motion is reduced.
  React.useEffect(() => {
    if (n < 2 || !interval || paused || reduced()) return
    const id = window.setTimeout(() => go((shown.current + 1) % n), interval)
    return () => window.clearTimeout(id)
  }, [active, paused, n, interval])

  const cur = items[active] ?? items[0]
  if (!cur) return null

  return (
    <div
      ref={rootRef}
      className={"ghs-root" + (className ? " " + className : "")}
      style={{ ["--ghs-ratio" as string]: String(ratio) }}
      onPointerEnter={(e) => e.pointerType === "mouse" && setPaused(true)}
      onPointerLeave={() => setPaused(false)}
    >
      <style>{`
.ghs-root{position:relative;width:100%;container-type:inline-size;isolation:isolate}
.ghs-wash{position:absolute;inset:-6% -10% 14%;z-index:-1;border-radius:50%;opacity:0;transition:opacity .9s ease;pointer-events:none;
  background:radial-gradient(closest-side,color-mix(in oklab,var(--t) 55%,transparent),transparent 100%)}
.ghs-wash[data-on="true"]{opacity:1}
.ghs-stage{position:relative;height:min(88cqw,66svh);cursor:pointer}
.ghs-word{position:absolute;left:50%;top:4%;translate:-50% 0;font-size:34cqw;line-height:1;font-weight:800;letter-spacing:-.04em;
  text-transform:uppercase;white-space:nowrap;color:color-mix(in oklab,var(--t) 38%,transparent);pointer-events:none;user-select:none}
.ghs-float,.ghs-tilt{position:absolute;inset:0}
.ghs-tilt{transform-style:preserve-3d}
.ghs-piece{position:absolute;left:50%;top:50%;height:92%;width:auto;max-width:none;aspect-ratio:var(--ghs-ratio,1);object-fit:contain;
  translate:-50% -52%;filter:drop-shadow(0 2cqw 2.2cqw rgba(0,0,0,.16));display:block}
.ghs-sheen{pointer-events:none;filter:none;
  background:linear-gradient(100deg,transparent 40%,rgba(255,255,255,.5) 50%,transparent 60%) 130% 0/300% 100% no-repeat;
  -webkit-mask-size:contain;mask-size:contain;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-position:center;mask-position:center}
.ghs-floor{position:absolute;left:26%;right:22%;bottom:1%;height:4cqw;border-radius:50%;
  background:radial-gradient(closest-side,rgba(0,0,0,.24),transparent);filter:blur(4px)}
.ghs-bar{display:flex;flex-direction:column;align-items:center;gap:12px;margin-top:6px}
.ghs-cap{margin:0;font-size:15px;font-weight:500;letter-spacing:-.005em;color:#111;text-align:center}
.ghs-pills{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
.ghs-pill{display:inline-flex;align-items:center;gap:8px;border-radius:9999px;padding:8px 14px 8px 10px;font-size:13px;font-weight:500;color:#111;
  background:rgba(255,255,255,.55);border:1px solid rgba(255,255,255,.8);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);
  transition:background-color .2s,color .2s}
.ghs-pill:hover{background:rgba(255,255,255,.85)}
.ghs-pill[aria-pressed="true"]{background:#111;color:#fff;border-color:#111}
.ghs-pill i{width:12px;height:12px;border-radius:50%;background:var(--d);box-shadow:inset 0 0 0 1px rgba(0,0,0,.25)}
.ghs-pill:focus-visible,.ghs-stage:focus-visible{outline:2px solid #111;outline-offset:3px}
@media (prefers-reduced-motion:reduce){.ghs-root *{transition:none!important;animation:none!important}}
`}</style>

      {items.map((it, i) => (
        <span key={i} className="ghs-wash" data-on={i === active} style={{ ["--t" as string]: it.tint }} aria-hidden="true" />
      ))}

      <div
        className="ghs-stage"
        role="button"
        tabIndex={0}
        aria-label={`Open ${cur.title ?? cur.name}`}
        onClick={() => onOpen?.(cur, active)}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen?.(cur, active))}
      >
        {items.map((it, i) => (
          <span
            key={i}
            ref={(el) => {
              words.current[i] = el
            }}
            className="ghs-word"
            style={{ ["--t" as string]: it.tint, visibility: i === active ? "visible" : "hidden" }}
            aria-hidden="true"
          >
            {it.word ?? it.name}
          </span>
        ))}
        <span className="ghs-floor" ref={floorRef} aria-hidden="true" />
        <div className="ghs-float" ref={floatRef}>
          <div className="ghs-tilt" ref={tiltRef}>
            {items.map((it, i) => (
              <img
                key={i}
                ref={(el) => {
                  pieces.current[i] = el
                }}
                className="ghs-piece"
                src={it.src}
                alt={i === active ? it.title ?? it.name : ""}
                aria-hidden={i === active ? undefined : true}
                draggable={false}
                style={{ visibility: i === active ? "visible" : "hidden" }}
              />
            ))}
            <span
              className="ghs-piece ghs-sheen"
              ref={sheenRef}
              aria-hidden="true"
              style={{ WebkitMaskImage: `url("${cur.src}")`, maskImage: `url("${cur.src}")` }}
            />
          </div>
        </div>
      </div>

      <div className="ghs-bar">
        <p className="ghs-cap" ref={capRef} aria-live="polite">
          {cur.title ?? cur.name}
        </p>
        {n > 1 && (
          <div className="ghs-pills" role="group" aria-label="Choose a piece">
            {items.map((it, i) => (
              <button key={i} type="button" className="ghs-pill" aria-pressed={i === active} onClick={() => go(i)}>
                <i style={{ ["--d" as string]: it.dot ?? it.tint }} />
                {it.name}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
