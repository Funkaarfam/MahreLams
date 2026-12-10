"use client";

import * as React from "react";
import { animate, motion, useMotionValue } from "framer-motion";

import { cn } from "@/lib/utils";

export type InfiniteSliderProps = {
  children: React.ReactNode;
  /** Gap between items, in px. */
  gap?: number;
  /** Scroll speed in px per second. */
  speed?: number;
  /** Scroll speed in px per second while hovered. */
  speedOnHover?: number;
  direction?: "horizontal" | "vertical";
  reverse?: boolean;
  className?: string;
};

/** Endlessly scrolling track. Children are rendered twice for a seamless loop. */
export function InfiniteSlider({
  children,
  gap = 16,
  speed = 40,
  speedOnHover,
  direction = "horizontal",
  reverse = false,
  className,
}: InfiniteSliderProps) {
  const [currentSpeed, setCurrentSpeed] = React.useState(speed);
  const [cycle, setCycle] = React.useState(0);
  const trackRef = React.useRef<HTMLDivElement>(null);
  const translation = useMotionValue(0);
  const vertical = direction === "vertical";

  React.useEffect(() => setCurrentSpeed(speed), [speed]);

  // Measure one full loop (one copy of the children + one gap).
  React.useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const measure = () => {
      const total = vertical ? el.offsetHeight : el.offsetWidth;
      setCycle((total + gap) / 2);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [vertical, gap, children]);

  React.useEffect(() => {
    if (!cycle || !currentSpeed) return;
    const from = reverse ? -cycle : 0;
    const to = reverse ? 0 : -cycle;
    let controls: ReturnType<typeof animate> | undefined;
    const run = (start: number) => {
      controls = animate(translation, to, {
        ease: "linear",
        duration: Math.abs(to - start) / currentSpeed,
        onComplete: () => {
          translation.set(from);
          run(from);
        },
      });
    };
    const now = translation.get();
    run(now < Math.min(from, to) || now > Math.max(from, to) ? from : now);
    return () => controls?.stop();
  }, [cycle, currentSpeed, reverse, translation]);

  const hoverProps = speedOnHover
    ? {
        onHoverStart: () => setCurrentSpeed(speedOnHover),
        onHoverEnd: () => setCurrentSpeed(speed),
      }
    : {};

  return (
    <div className={cn("overflow-hidden", className)}>
      <motion.div
        ref={trackRef}
        className={cn("flex w-max", vertical && "w-full flex-col")}
        style={{ gap, ...(vertical ? { y: translation } : { x: translation }) }}
        {...hoverProps}
      >
        {children}
        <React.Fragment>
          {React.Children.map(children, (child) =>
            child ? <div aria-hidden="true" className="contents">{child}</div> : null,
          )}
        </React.Fragment>
      </motion.div>
    </div>
  );
}

export default InfiniteSlider;
