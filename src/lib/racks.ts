export const RACKS = [
  { id: "hoodie", label: "Hoodies" },
  { id: "jacket", label: "Jackets" },
  { id: "shirt", label: "Shirts" },
] as const
export type RackId = (typeof RACKS)[number]["id"]

/** The rack a product hangs on: the one picked in the dashboard, or else guessed from its category. */
export function rackOf(rack: string | null | undefined, category = ""): RackId | null {
  if (rack === "none") return null
  const picked = RACKS.find((r) => r.id === rack)
  if (picked) return picked.id
  const c = category.toLowerCase()
  if (/hood/.test(c)) return "hoodie"
  if (/jacket/.test(c)) return "jacket"
  if (/shirt/.test(c) && !/t-?shirt|sweat/.test(c)) return "shirt"
  return null
}
