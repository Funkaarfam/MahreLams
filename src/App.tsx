import * as React from "react"
import { Home, Shirt, Search, ShoppingBag, MessageCircle } from "lucide-react"
import { Hero } from "./components/Hero"
import { CartProvider, useCart } from "./lib/cart"
import { Featured, About, Features, Contact, Footer, Toast } from "./components/Sections"
import { TestimonialsSection } from "@/components/ui/testimonials-6"
import { ShopPage } from "./components/ShopPage"
import { ProductPage } from "./components/ProductPage"
import { AnnouncementBar } from "./components/AnnouncementBar"
import { CartDrawer, Checkout } from "./components/Cart"
import BottomNavBar from "./components/ui/bottom-nav-bar"
import { goTo, navigate, useRoute } from "./lib/router"
import { trackPage, stopTracking } from "./lib/tracking"

const AdminApp = React.lazy(() => import("./admin/AdminApp"))

function Nav() {
  const route = useRoute()
  const { count, setOpen } = useCart()
  const active = route.name === "home" ? 0 : route.name === "search" ? 2 : 1
  const items = [
    { label: "Home", icon: Home },
    { label: "Shop", icon: Shirt },
    { label: "Search", icon: Search },
    { label: "Bag", icon: ShoppingBag, badge: count },
    { label: "Contact", icon: MessageCircle },
  ]
  const onSelect = (i: number) => {
    if (i === 0) goTo("top")
    else if (i === 1) navigate("/shop")
    else if (i === 2) navigate("/search")
    else if (i === 3) setOpen(true)
    else goTo("contact")
  }
  return (
    <>
      <BottomNavBar stickyBottom className="z-50 bg-card/70 backdrop-blur-xl border-white/70" items={items} activeIndex={active} onSelect={onSelect} />
    </>
  )
}

function Pages() {
  const route = useRoute()
  React.useEffect(() => { window.scrollTo(0, 0) }, [route.name, route.id])
  if (route.name === "product") return <ProductPage id={route.id!} />
  if (route.name === "shop" || route.name === "search") return <><ShopPage key={route.name} focusSearch={route.name === "search"} /><Footer /></>
  return (
    <>
      <Hero />
      <Featured />
      <About />
      <Features />
      <TestimonialsSection />
      <Contact />
      <Footer />
    </>
  )
}

export default function App() {
  const [checkout, setCheckout] = React.useState(false)
  const route = useRoute()
  React.useEffect(() => {
    if (route.name === "admin") stopTracking()
    else trackPage(window.location.hash || "#/")
  }, [route.name, route.name === "product" ? route.id : ""])
  if (route.name === "admin") return <React.Suspense fallback={null}><AdminApp /></React.Suspense>
  return (
    <CartProvider>
      <Nav />
      <main style={{ width: "100%" }}>
        <AnnouncementBar />
        <Pages />
      </main>
      <CartDrawer onCheckout={() => setCheckout(true)} />
      {checkout && <Checkout onClose={() => setCheckout(false)} />}
      <Toast />
    </CartProvider>
  )
}
