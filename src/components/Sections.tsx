import * as React from "react"
import { motion } from "framer-motion"
import { MessageCircle, Instagram } from "lucide-react"
import { IMGS, type Product } from "../data/products"
import { CONFIG, pkr } from "../config"
import { useCart } from "../lib/cart"
import { waLink } from "../lib/whatsapp"
import { navigate } from "../lib/router"
import { useProducts, usePerfumes } from "../lib/store"
import { RACKS, rackOf, type RackId } from "../lib/racks"
import { toBottle } from "../lib/perfumes"
import { swatch } from "./ProductTile"
import ClothingRailHero, { type RailGarment, type GarmentKind } from "@/components/ui/product-rail-gallery"
import PushpinTearFooter from "@/components/ui/pushpin-tear-footer"
import { ProductShelf } from "@/components/ui/product-shelf"

const kindOf = (category: string): GarmentKind => {
  const c = category.toLowerCase()
  if (/hood/.test(c)) return "hoodie"
  if (/jacket/.test(c)) return "jacket"
  if (/coat/.test(c)) return "coat"
  if (/knit|sweat|jumper|cardigan|henley/.test(c)) return "knit"
  if (/shirt/.test(c) && !/t-?shirt/.test(c)) return "shirt"
  return "tee"
}

const toRailGarment = (p: Product): RailGarment => ({
  id: p.id,
  name: p.name,
  kind: kindOf(p.category),
  color: swatch(p.colors[0] ?? ""),
  image: p.images[0],
  backImage: p.images[1],
  tag: pkr(p.salePrice ?? p.price),
  description: p.description || undefined,
  details: [p.category, p.sizes.length ? `Sizes ${p.sizes.join(", ")}` : "", p.colors.length ? p.colors.join(" / ") : "", p.stock ? "In stock" : "Sold out"].filter(Boolean),
})

const RACK_TEXT: Record<RackId, string> = {
  hoodie: "Hoodies for slow days and late nights.",
  jacket: "Jackets, made to be worn your way.",
  shirt: "Shirts that dress up or down.",
}

/** One clothing rail each for hoodies, jackets and shirts. Products are assigned to a rack in the admin. */
export function Racks() {
  const { products, loading } = useProducts()
  if (loading) return null
  if (products.length === 0) return (
    <section className="mx-auto w-full max-w-7xl px-3 py-14 md:px-5 md:py-20">
      <div className="glass rounded-[2rem] px-6 py-16 text-center"><p className="text-xl font-semibold tracking-tight">New pieces are on the way.</p><p className="mt-2 text-neutral-600">Follow us on Instagram to be the first to know.</p></div>
    </section>
  )
  const racks = RACKS.map((rack) => ({ ...rack, items: products.filter((p) => rackOf(p.rack, p.category) === rack.id).slice(0, 10).map((p) => ({ ...toRailGarment(p), kind: rack.id })) })).filter((rack) => rack.items.length > 0)
  if (racks.length === 0) return null
  return (
    <section className="mx-auto w-full max-w-7xl px-3 py-10 md:px-5 md:py-14">
      <div className="glass overflow-hidden rounded-[2rem] pb-10 md:rounded-[2.5rem]">
        {racks.map((rack) => (
          <div key={rack.id} id={`${rack.id}-rack`}>
            <ClothingRailHero plain className="!bg-transparent" items={rack.items} eyebrow={`The ${rack.id} rack`} heading={RACK_TEXT[rack.id]} caption="" />
          </div>
        ))}
        <div className="flex justify-center pt-4"><button type="button" onClick={() => navigate("/shop")} className="btn btn-dark">View all products</button></div>
      </div>
    </section>
  )
}

const reveal = { initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true }, transition: { duration: 0.7 } }
const wrap = "mx-auto w-full max-w-7xl px-3 md:px-5"

export function About() {
  return (
    <section id="about" className={`${wrap} py-10 md:py-14`}>
      <div className="glass grid gap-3 rounded-[2rem] p-3 md:grid-cols-2 md:rounded-[2.5rem] md:p-4">
        <motion.div {...reveal} className="flex flex-col justify-center gap-6 px-5 py-12 md:px-12">
          <h2 className="text-3xl font-semibold tracking-tight md:text-5xl">Wear your story.</h2>
          <p className="max-w-lg leading-relaxed text-neutral-600">At MEHRE LAMS, style is more than what you wear. It's how you express yourself. We believe in timeless essentials, modern designs, and clothing that brings confidence to every moment. Built for everyday life, designed to make an impression.</p>
          <button onClick={() => navigate("/shop")} className="btn btn-dark w-fit">Explore the collection</button>
        </motion.div>
        <img src={IMGS.menswear} alt="MEHRE LAMS lifestyle" loading="lazy" className="h-full min-h-[360px] w-full rounded-[1.5rem] object-cover md:rounded-[2rem]" />
      </div>
    </section>
  )
}

/** The perfume bar. Every bottle is a perfume added in the dashboard; Add to Bag goes to the real cart. */
export function Features() {
  const { products, loading } = usePerfumes()
  const { add } = useCart()
  const bottles = React.useMemo(() => products.map(toBottle), [products])
  if (loading || bottles.length === 0) return null
  return (
    <section id="perfume-bar" aria-label="Perfume bar">
      <ProductShelf
        products={bottles}
        eyebrow="The perfume bar"
        heading="Find your signature scent."
        format={pkr}
        onAdd={(b, size, qty) => {
          const p = products.find((x) => x.id === b.id)
          if (p) add(p, size.label, "", qty)
        }}
      />
    </section>
  )
}

export function Contact() {
  return (
    <section id="contact" className={`${wrap} py-10 md:py-14`}>
      <div className="panel-dark rounded-[2rem] px-6 py-20 text-center text-[#F5F3EE] md:rounded-[2.5rem]">
        <h2 className="text-3xl font-semibold tracking-tight md:text-5xl">Need help with your order?</h2>
        <p className="mx-auto mt-4 max-w-xl text-white/70">Get in touch with our team for product information, sizing, or delivery assistance.</p>
        <a href={waLink()} target="_blank" rel="noopener noreferrer" className="btn btn-green mt-8"><MessageCircle size={18} />Contact us on WhatsApp</a>
        <p className="mt-6 text-sm text-white/60"><a href={`tel:+${CONFIG.WHATSAPP_NUMBER}`}>{CONFIG.PHONE}</a> · <a href={`mailto:${CONFIG.EMAIL}`}>{CONFIG.EMAIL}</a> · <a href={CONFIG.INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">Instagram</a></p>
      </div>
    </section>
  )
}

export function Footer() {
  const wa = (t: string) => waLink(t)
  return (
    /* full-bleed section; the paper-coloured strip below keeps the floating bottom nav off the footer text */
    <div className="mt-10 w-full pb-24 md:mt-16" style={{ background: "#f7f4ef" }}>
      <div>
        <PushpinTearFooter
          height="clamp(640px, 100svh, 900px)"
          fontSans='Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif'
          /* site palette: the dark panel colour on the sheet, the page cream underneath, WhatsApp green on the pin */
          sheet="#1b1b1d"
          sheetInk="#F5F3EE"
          paper="#f7f4ef"
          paperInk="#111111"
          pin="#25D366"
          seed={11}
          brand="mehre."
          name="MEHRE LAMS"
          logoHref="#/"
          logo={<span style={{ fontSize: "1.1em", fontWeight: 600, letterSpacing: ".18em", paddingLeft: ".18em" }}>ML</span>}
          email={CONFIG.EMAIL}
          socials={[
            { icon: "ig", label: "Instagram", href: CONFIG.INSTAGRAM_URL },
            { icon: "chat", label: "WhatsApp", href: waLink() },
          ]}
          newsletter={{ label: "new drops, before anyone else", placeholder: "your@email" }}
          onSubscribe={(email) => window.open(wa(`Hello, please send me updates on new Mehre Lams arrivals. My email: ${email}`), "_blank", "noopener,noreferrer")}
          status={{ label: "taking orders on WhatsApp", href: waLink() }}
          mark="PK / 2026"
          timeZone="Asia/Karachi"
          timeLabel="PKT"
          columns={[
            {
              title: "shop",
              links: [{ label: "All products", href: "#/shop" }, { label: "Search", href: "#/search" }, { label: "Home", href: "#/" }],
              cta: { label: "shop.", href: "#/shop" },
            },
            {
              title: "help",
              links: [
                { label: "Shipping policy", href: wa("Hello, I have a question about the Shipping Policy.") },
                { label: "Return policy", href: wa("Hello, I have a question about the Return Policy.") },
                { label: "Sizing help", href: wa("Hello, I need help with sizing.") },
              ],
              cta: { label: "order.", href: waLink() },
            },
          ]}
          chat={{ label: "order", href: waLink() }}
          sideLinks={[
            { icon: "shield", label: "privacy", href: wa("Hello, I have a question about the Privacy Policy.") },
            { icon: "doc", label: "terms", href: wa("Hello, I have a question about the Terms & Conditions.") },
          ]}
          copyright="© 2026 MEHRE LAMS"
          credit="modern essentials"
          handle={{ label: "@mehrelams", href: CONFIG.INSTAGRAM_URL }}
        />
      </div>
    </div>
  )
}

export function Toast() {
  const { toast } = useCart()
  return <div className={`glass-dark fixed bottom-24 left-1/2 z-[100] -translate-x-1/2 rounded-full px-6 py-3 text-sm font-medium text-white transition ${toast ? "opacity-100" : "pointer-events-none translate-y-2 opacity-0"}`}>{toast}</div>
}
