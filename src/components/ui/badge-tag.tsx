"use client"

import * as React from "react"
import { Sparkles, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"

export type BadgeTagProps = {
  /** The highlighted chip on the left, e.g. "Winter Sale 2026". */
  label: string
  /** The message next to the chip. */
  text: string
  /** Optional link text, shown with a chevron. */
  cta?: string
  href?: string
  className?: string
}

/** A pill-shaped announcement: a bright chip, a short message and an optional link. */
export default function BadgeTag({ label, text, cta, href = "#", className }: BadgeTagProps) {
  const body = (
    <>
      <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-[#F5F3EE] px-3 py-1 font-semibold text-[#111]">
        <Sparkles size={14} strokeWidth={2} className="text-[#25a85a]" aria-hidden="true" />
        {label}
      </span>
      <span className="truncate pr-3 text-[#F5F3EE]/85">{text}</span>
      {cta && (
        <span className="hidden shrink-0 items-center gap-0.5 pr-3 font-medium text-[#F5F3EE] sm:flex">
          {cta}
          <ChevronRight size={14} strokeWidth={2} aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />
        </span>
      )}
    </>
  )
  const base = "group inline-flex max-w-full items-center gap-2 rounded-full border border-white/15 bg-white/10 p-1 text-[13px] transition-colors hover:bg-white/15"
  return (
    <a href={href} className={cn(base, className)}>
      {body}
    </a>
  )
}
