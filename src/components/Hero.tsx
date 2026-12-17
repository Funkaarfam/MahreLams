import SneakerProductHero, { type SneakerVariant, type SneakerView } from "@/components/ui/sneaker-product-hero"
import { goTo as go } from "../lib/router"

const TAGS = ["Shirts", "Hoodies"]

// Two views of each piece: the full garment, then close-ups framed from the same photo.
const gallery = (src: string): SneakerView[] => [
  { src, label: "Front" },
  { src, label: "Print", focus: [0.5, 0.42], zoom: 1.8 },
  { src, label: "Neckline", focus: [0.5, 0.2], zoom: 1.9 },
]

// The garments in the hero (transparent WebP in /public/hero). Add a piece by adding a line.
const variants: SneakerVariant[] = [
  { name: "Rug Tee", swatch: "#161616", tint: "#c0392b", src: "/hero/tee-persian-rug.webp", gallery: gallery("/hero/tee-persian-rug.webp") },
  { name: "Hoodie", swatch: "#e4dccd", tint: "#b8a98c", src: "/hero/hoodie-web-eye.webp", gallery: gallery("/hero/hoodie-web-eye.webp") },
]

const row = { display: "flex", flexWrap: "wrap", gap: "0.8cqw", marginTop: "1.2cqw" } as const

/** The right-hand column: the brand, not a buy box. */
function BrandAside({ active, pick }: { active: number; pick: (i: number) => void }) {
  return (
    <>
      <span className="snp-label">THE BRAND</span>
      <p style={{ margin: "1.2cqw 0 0", fontSize: "max(13px,1.4cqw)", fontWeight: 600, lineHeight: 1.3 }}>
        Made to wear.<br />Made to stand out.
      </p>
      <span className="snp-label" style={{ marginTop: "3cqw" }}>WHAT WE MAKE</span>
      <div style={row}>
        {TAGS.map((t) => (
          <span key={t} className="chip pointer-events-none">{t}</span>
        ))}
      </div>
      <span className="snp-label snp-colour">ON SHOW</span>
      <div style={row}>
        {variants.map((v, i) => (
          <button
            key={v.name}
            type="button"
            aria-pressed={i === active}
            onClick={() => pick(i)}
            style={{
              padding: "0.5em 1.1em", borderRadius: 999, fontSize: "max(11px,1.15cqw)", fontWeight: 500,
              border: "1px solid rgba(17,17,17,.9)", transition: "background .25s,color .25s",
              background: i === active ? "#111" : "rgba(255,255,255,.5)", color: i === active ? "#fff" : "#111",
            }}
          >
            {v.name}
          </button>
        ))}
      </div>
      <div className="snp-actions" style={{ flexWrap: "wrap" }}>
        <button type="button" className="snp-cta" onClick={() => go("shop")}>SHOP NOW</button>
        <button type="button" onClick={() => go("about")} style={{ fontSize: "max(11px,1.15cqw)", fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 4 }}>Our story</button>
      </div>
    </>
  )
}

export function Hero() {
  return (
    <section className="relative mx-3 mt-3 md:mx-5 md:mt-5">
      <button
        type="button"
        aria-label="Go to top"
        onClick={() => go("top")}
        className="absolute right-3 top-3 z-30 grid size-20 place-items-center transition-transform hover:scale-[1.03] active:scale-[0.97] md:right-5 md:top-5 md:size-24"
      >
        <img
          src="/brand/nl-monogram.png"
          alt="MEHRE LAMS monogram"
          className="h-full w-full object-contain"
        />
      </button>
      <SneakerProductHero
        className="rounded-[2rem] md:rounded-[2.5rem]"
        variants={variants}
        autoplay={5500}
        height="calc(100svh - 1.5rem)"
        eyebrow="Mehre Lams"
        title="Modern essentials for everyday confidence."
        description="Clean cuts, soft fabrics and timeless designs, made for everyday life and built to make an impression."
        aside={(api) => <BrandAside {...api} />}
      />
    </section>
  )
}
