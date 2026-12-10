import BadgeTag from "@/components/ui/badge-tag"

/** Slim bar above the page. Edit the words here. */
export function AnnouncementBar() {
  return (
    <div className="flex w-full justify-center bg-[#111] px-3 py-2">
      <BadgeTag
        label="Winter Sale 2026"
        text="Selected pieces now on sale."
        cta="Shop now"
        href="#/shop"
      />
    </div>
  )
}
