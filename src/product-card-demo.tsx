"use client"

import * as React from "react"
import { ProductCard, type ProductVariantGroup } from "@/components/ui/product-card"

/** How long a choice holds a tour before it carries on. */
const RESUME_MS = 1800

/** True until `RESUME_MS` after the last `hold()`, for tours with their own state. */
function useHold() {
  const [held, setHeld] = React.useState(false)
  const timer = React.useRef(0)
  React.useEffect(() => () => window.clearTimeout(timer.current), [])
  const hold = React.useCallback(() => {
    setHeld(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setHeld(false), RESUME_MS)
  }, [])
  return [held, hold] as const
}

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

/** Calls `callback` every `ms`, for demos that replay on their own. Reduced motion never does. */
function useEvery(callback: () => void, ms: number) {
  const latest = React.useRef(callback)
  React.useEffect(() => {
    latest.current = callback
  })
  React.useEffect(() => {
    if (reducedMotion()) return
    const id = window.setInterval(() => latest.current(), ms)
    return () => window.clearInterval(id)
  }, [ms])
}

/**
 * The tour, one beat at a time: pick a size on the brogue, add it to the cart, then mark the
 * brogue and the jacket to compare. Each beat is a full snapshot, so the loop never drifts.
 */
const BEATS = [
  { shoe: undefined, jacket: "M", cart: "idle", compare: [] as string[] },
  { shoe: "42", jacket: "M", cart: "idle", compare: [] },
  { shoe: "42", jacket: "M", cart: "adding", compare: [] },
  { shoe: "42", jacket: "M", cart: "added", compare: [] },
  { shoe: "42", jacket: "M", cart: "added", compare: ["shoe"] },
  { shoe: "42", jacket: "M", cart: "added", compare: ["shoe", "jacket"] },
  { shoe: "42", jacket: "M", cart: "added", compare: ["shoe", "jacket"] },
] as const

const BEAT_MS = 1100

const FIT_CSS = "html,body{overflow:hidden}[data-fit-small] [data-fit-hide]{display:none!important}"

/**
 * 21st shows a demo in a small frame: about 674 by 421 on a component page, 358 by 224 on a
 * phone and 245 by 139 on a profile card. A demo taller than its frame gets scrollbars, which
 * render white on dark pages. FitFrame fills the frame exactly instead.
 *
 * - "scale": the content shrinks until it fits, centered. For visuals such as orbs.
 * - "crop": the content stays at full size from the top and fades out at the bottom. For text
 *   that streams in, where a changing scale would make the page breathe.
 *
 * `minWidth` lays out a wide demo (a table, a two column panel) at that width and scales it down
 * to the frame, instead of letting it collapse to a narrow layout. The frame centers it, so it
 * shrinks evenly on both sides.
 *
 * Anything marked `data-fit-hide` (state buttons, the chatcn.dev line) drops out in frames
 * shorter than `hideBelow`, so a profile card shows the visual alone.
 */
function FitFrame({
  children,
  mode = "scale",
  hideBelow = 360,
  minWidth,
}: {
  children: React.ReactNode
  mode?: "scale" | "crop"
  hideBelow?: number
  minWidth?: string
}) {
  const content = React.useRef<HTMLDivElement>(null)
  const [cropped, setCropped] = React.useState(false)

  React.useLayoutEffect(() => {
    const el = content.current
    if (!el) return
    const measure = () => {
      const vw = window.innerWidth
      const vh = window.innerHeight
      el.toggleAttribute("data-fit-small", vh < hideBelow)
      // Layout sizes ignore the transform, so measuring never feeds back.
      const w = Math.max(el.offsetWidth, el.scrollWidth)
      const h = Math.max(el.offsetHeight, el.scrollHeight)
      const scale = mode === "scale" ? Math.min(1, vw / w, vh / h) : 1
      el.style.transform = scale < 1 ? `scale(${scale})` : ""
      setCropped(mode === "crop" && h > vh + 1)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    // Content that changes inside a fixed width box (a headline that cycles words) never resizes
    // the box itself, so changes below it measure again on the next frame.
    let frame = 0
    const mutations = new MutationObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    })
    mutations.observe(el, { subtree: true, childList: true, characterData: true })
    window.addEventListener("resize", measure)
    return () => {
      observer.disconnect()
      mutations.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener("resize", measure)
    }
  }, [mode, hideBelow])

  const fade = "linear-gradient(to bottom, #000 calc(100% - 40px), transparent)"
  return (
    <div
      className="flex w-full justify-center overflow-hidden"
      style={{
        height: "100dvh",
        alignItems: mode === "crop" ? "flex-start" : "center",
        maskImage: cropped ? fade : undefined,
        WebkitMaskImage: cropped ? fade : undefined,
      }}
    >
      <style>{FIT_CSS}</style>
      <div
        ref={content}
        className="w-full shrink-0"
        style={{ transformOrigin: mode === "crop" ? "top center" : "center", minWidth }}
      >
        {children}
      </div>
    </div>
  )
}

// Unsplash 1560343090 (the original demo inlines a 320 x 240 base64 copy; a hosted URL here).
const pcShoe = {
  alt: "A moss green suede brogue on a pale pink block",
  width: 320,
  height: 240,
  src: "https://images.unsplash.com/photo-1560343090-f0409e92791a?auto=format&fit=crop&w=640&q=80",
}

const shoeSizes: ProductVariantGroup = {
  name: "Size (EU)",
  options: ["40", "41", "42", "43", "44"].map((v) => ({ value: v, label: v, available: v !== "40" })),
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

// Unsplash 1551028719 (hosted URL instead of inline base64).
const pcJacket = {
  alt: "A black leather jacket on a hanger over white sheets",
  width: 320,
  height: 240,
  src: "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=640&q=80",
}

const jacketSizes: ProductVariantGroup = {
  name: "Size",
  options: ["S", "M", "L", "XL"].map((v) => ({ value: v, label: v, available: v !== "XL" })),
}

// Unsplash 1553062407 (hosted URL instead of inline base64).
const pcPack = {
  alt: "A navy backpack standing on a white floor",
  width: 320,
  height: 240,
  src: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=640&q=80",
}

/** The line under each 21st demo that points back to the kit. */
function MoreOn({ slug, children }: { slug: string; children: React.ReactNode }) {
  return (
    <p data-fit-hide className="text-[0.75rem]/[1rem] text-(color:--chatcn-fg-faint) text-center text-balance">
      {children}{" "}
      <a
        href={`https://chatcn.dev/docs/components/${slug}`}
        target="_blank"
        rel="noopener"
        className="text-(color:--chatcn-fg-subtle) hover:text-(color:--chatcn-fg) underline underline-offset-2"
      >
        chatcn.dev
      </a>
    </p>
  )
}

/**
 * Three products an assistant suggests for a weekend away, as shopping cards with photo, price,
 * rating, variants, stock and delivery. The tour picks a size, adds the brogue to the cart and
 * marks two items to compare, then starts over. Click anything and the tour steps aside.
 */
export default function ProductCardPreview() {
  const [beat, setBeat] = React.useState(0)
  const [held, hold] = useHold()
  const [mine, setMine] = React.useState<null | {
    shoe?: string
    jacket?: string
    compare: string[]
  }>(null)

  useEvery(() => {
    if (held || mine) return
    setBeat((b) => (b + 1) % BEATS.length)
  }, BEAT_MS)

  const tour = BEATS[beat]!
  const state = mine ?? { shoe: tour.shoe as string | undefined, jacket: tour.jacket as string, compare: [...tour.compare] }
  /** The first click takes over from the tour, starting from what it showed. */
  const take = () => {
    hold()
    return mine ?? state
  }
  const compareToggle = (id: string) => (on: boolean) => {
    const s = take()
    setMine({ ...s, compare: on ? [...s.compare, id] : s.compare.filter((x) => x !== id) })
  }

  return (
    <FitFrame minWidth="50rem">
      <div className="flex w-full flex-col items-center justify-center gap-4 p-6">
        <div className="grid w-full max-w-4xl grid-cols-3 gap-4">
          <ProductCard
            title="Harlow suede brogue, Goodyear welted"
            merchant="Fieldhouse Shoemakers"
            image={pcShoe.src}
            imageAlt={pcShoe.alt}
            badge="Best match"
            price={140}
            salePrice={112}
            rating={4.6}
            reviewCount={2140}
            variants={[shoeSizes]}
            selection={state.shoe ? { "Size (EU)": state.shoe } : {}}
            onSelectionChange={(next) => setMine({ ...take(), shoe: next["Size (EU)"] })}
            stock="in-stock"
            shipping="Free delivery Thu, Oct 29"
            cartState={mine ? undefined : (tour.cart as "idle" | "adding" | "added")}
            onAddToCart={() => {
              setMine(take())
              return wait(900)
            }}
            compared={state.compare.includes("shoe")}
            onComparedChange={compareToggle("shoe")}
          />
          <ProductCard
            title="Ridgeway leather biker jacket"
            merchant="Northbank Outfitters"
            image={pcJacket.src}
            imageAlt={pcJacket.alt}
            price={129}
            rating={4.3}
            reviewCount={486}
            variants={[jacketSizes]}
            selection={state.jacket ? { Size: state.jacket } : {}}
            onSelectionChange={(next) => setMine({ ...take(), jacket: next.Size })}
            stock="low-stock"
            stockCount={3}
            shipping="Arrives Mon, Nov 2"
            onAddToCart={() => {
              setMine(take())
              return wait(900)
            }}
            compared={state.compare.includes("jacket")}
            onComparedChange={compareToggle("jacket")}
          />
          <ProductCard
            title="Daypack 22 L, recycled ripstop"
            merchant="Alto Outdoor Supply"
            image={pcPack.src}
            imageAlt={pcPack.alt}
            price={98}
            rating={4.8}
            reviewCount={12890}
            stock="preorder"
            shipping="Ships Dec 2"
            onAddToCart={() => {
              setMine(take())
              return wait(900)
            }}
            compared={state.compare.includes("pack")}
            onComparedChange={compareToggle("pack")}
          />
        </div>
        <MoreOn slug="product-card">Products an assistant suggests, with price, rating and buy. On</MoreOn>
      </div>
    </FitFrame>
  )
}
