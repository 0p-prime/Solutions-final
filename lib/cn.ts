import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge only knows Tailwind's default scale; without this it reads our custom
 * sizes (`text-h3`, `text-small`...) as colours and drops them when they meet a colour
 * class in cn(). Keep in step with the --text-* and --radius-* tokens in app/globals.css.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["display", "h1", "h2", "h3", "lead", "body", "small", "label"],
      radius: ["xs", "card", "tile", "tile-sm"],
    },
  },
});

/** shadcn/ui class helper: conditional classes, later Tailwind classes win. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
