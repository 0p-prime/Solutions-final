"use client";

import type { FaqItem } from "@/lib/data";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/primitives/accordion";
import { PlaceholderBadge } from "@/components/ui/PlaceholderBadge";

/**
 * Questions on the shadcn Accordion (Radix): each question is a button in an h3 with
 * aria-expanded/aria-controls, several can be open at once, and Up/Down/Home/End move
 * between questions. The open/close height animation is off with reduced motion.
 */
export function FaqAccordion({ items }: { items: FaqItem[] }) {
  return (
    <Accordion
      type="multiple"
      className="border-t border-ink-700 motion-reduce:[&_[data-slot=accordion-content]]:animate-none"
    >
      {items.map((item) => (
        <AccordionItem
          key={item.id}
          value={item.id}
          className="border-b border-ink-700 last:border-b"
        >
          <AccordionTrigger className="items-center gap-6 rounded-none py-6 font-medium text-pretty text-paper-100 hover:no-underline focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-paper-100 md:py-7 [&>svg]:size-6 [&>svg]:translate-y-0 [&>svg]:text-ash-400 motion-reduce:[&>svg]:transition-none">
            {/* own span: cn (tailwind-merge) reads text-h3 as a colour and drops it */}
            <span className="text-h3 leading-snug">{item.question}</span>
          </AccordionTrigger>
          <AccordionContent className="max-w-[38rem] pr-12 pb-8 text-pretty text-ash-400">
            <p className="text-body">{item.answer}</p>
            {item.placeholder && <PlaceholderBadge className="mt-3" />}
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
