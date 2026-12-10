import type * as React from "react";

import { cn } from "@/lib/utils";
import { InfiniteSlider } from "@/components/ui/infinite-slider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

type Testimonial = {
  quote: string;
  name: string;
  role: string;
  /** Optional photo. Falls back to the buyer's initial. */
  image?: string;
};

// NOTE: placeholder reviews — replace with real feedback from MEHRE LAMS buyers.
const testimonials: Testimonial[] = [
  {
    quote:
      "The fabric feels far more premium than the price. I've already worn my shirt a dozen times and it still looks brand new.",
    name: "Ayesha K.",
    role: "Karachi",
  },
  {
    quote:
      "Ordered on WhatsApp in the evening, delivered in two days. The fit is exactly what the size guide promised.",
    name: "Hamza R.",
    role: "Lahore",
  },
  {
    quote:
      "Finally a local label that nails the basics. Clean cuts, great stitching and nothing flashy. Just what I wanted.",
    name: "Sara M.",
    role: "Islamabad",
  },
  {
    quote:
      "The shirt arrived beautifully packed and looks even better in person. Already getting compliments.",
    name: "Bilal A.",
    role: "Faisalabad",
  },
  {
    quote:
      "I was nervous about ordering clothes online, but the team answered every question and sorted my exchange quickly.",
    name: "Noor F.",
    role: "Rawalpindi",
  },
  {
    quote:
      "Comfortable enough for everyday and sharp enough for dinner. I bought a second one in a different colour.",
    name: "Usman T.",
    role: "Multan",
  },
  {
    quote:
      "The hoodie is heavy, soft and holds its shape after washing. Easily my favourite piece this winter.",
    name: "Zainab H.",
    role: "Peshawar",
  },
  {
    quote:
      "Great quality, honest pricing and the colours match the photos. That's rarer than it should be.",
    name: "Ali S.",
    role: "Sialkot",
  },
  {
    quote:
      "Gifted a shirt to my brother and he immediately asked for the link. We're both repeat customers now.",
    name: "Mariam J.",
    role: "Hyderabad",
  },
];

const firstColumn = testimonials.slice(0, 3);
const secondColumn = testimonials.slice(3, 6);
const thirdColumn = testimonials.slice(6, 9);

export function TestimonialsSection() {
  return (
    <section id="reviews" className="relative px-4 py-10 md:py-14">
      <div className="mx-auto max-w-5xl">
        <div className="mx-auto flex max-w-sm flex-col items-center justify-center gap-4">
          <div className="flex justify-center">
            <div className="rounded-lg border border-border px-4 py-1">Testimonials</div>
          </div>

          <h2 className="font-bold text-3xl tracking-tighter lg:text-4xl">
            What our buyers say
          </h2>
          <p className="text-center text-muted-foreground text-sm">
            See what our customers have to say about MEHRE LAMS.
          </p>
        </div>

        <div
          className={cn(
            "mt-10 flex max-h-160 justify-center gap-6 overflow-hidden",
            "mask-[linear-gradient(to_bottom,transparent,black_25%,black_75%,transparent)]",
          )}
        >
          <InfiniteSlider direction="vertical" speed={30} speedOnHover={15}>
            {firstColumn.map((testimonial) => (
              <TestimonialsCard key={testimonial.name} testimonial={testimonial} />
            ))}
          </InfiniteSlider>
          <InfiniteSlider
            className="hidden md:block"
            direction="vertical"
            speed={50}
            speedOnHover={25}
          >
            {secondColumn.map((testimonial) => (
              <TestimonialsCard key={testimonial.name} testimonial={testimonial} />
            ))}
          </InfiniteSlider>
          <InfiniteSlider
            className="hidden lg:block"
            direction="vertical"
            speed={35}
            speedOnHover={17}
          >
            {thirdColumn.map((testimonial) => (
              <TestimonialsCard key={testimonial.name} testimonial={testimonial} />
            ))}
          </InfiniteSlider>
        </div>
      </div>
    </section>
  );
}

function TestimonialsCard({
  testimonial,
  className,
  ...props
}: React.ComponentProps<"figure"> & {
  testimonial: Testimonial;
}) {
  const { quote, image, name, role } = testimonial;
  return (
    <figure
      className={cn(
        "w-full max-w-xs rounded-3xl border border-border bg-card p-8 shadow-foreground/10 shadow-lg dark:bg-card/20",
        className,
      )}
      {...props}
    >
      <blockquote>{quote}</blockquote>
      <figcaption className="mt-5 flex items-center gap-2">
        <Avatar className="size-8 rounded-full">
          {image && <AvatarImage alt={`${name}'s profile picture`} src={image} />}
          <AvatarFallback>{name.charAt(0)}</AvatarFallback>
        </Avatar>
        <div className="flex flex-col">
          <cite className="font-medium not-italic leading-5 tracking-tight">
            {name}
          </cite>
          <span className="text-muted-foreground text-sm leading-5 tracking-tight">
            {role}
          </span>
        </div>
      </figcaption>
    </figure>
  );
}

export default TestimonialsSection;
