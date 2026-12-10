import * as React from "react"

export type Route = { name: "home" | "shop" | "search" | "product"; id?: string } | { name: "admin"; page: string; id?: string }

export function parseHash(h: string = window.location.hash): Route {
  const parts = h.replace(/^#\/?/, "").split("?")[0].split("/").filter(Boolean)
  if (parts[0] === "admin") return { name: "admin", page: parts[1] || "home", id: parts[2] }
  if (parts[0] === "shop") return { name: "shop" }
  if (parts[0] === "search") return { name: "search" }
  if (parts[0] === "product" && parts[1]) return { name: "product", id: parts[1] }
  return { name: "home" }
}

export function useRoute(): Route {
  const [hash, setHash] = React.useState(() => window.location.hash)
  React.useEffect(() => {
    const f = () => setHash(window.location.hash)
    window.addEventListener("hashchange", f)
    return () => window.removeEventListener("hashchange", f)
  }, [])
  return React.useMemo(() => parseHash(hash), [hash])
}

export const navigate = (path: string) => { window.location.hash = path }

/** Jump to a page or to a section of the home page. */
export function goTo(id: string) {
  const onHome = parseHash().name === "home"
  if (id === "shop") return navigate("/shop")
  if (id === "top") return onHome ? window.scrollTo({ top: 0, behavior: "smooth" }) : navigate("/")
  const scroll = () => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" })
  if (onHome) return scroll()
  navigate("/")
  window.setTimeout(scroll, 250)
}
