import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";
import { Slot } from "radix-ui";

/**
 * Restyled for Solutions (docs/02, 2026-12-13): Apple-style pills. `default` is the red
 * Register pill, `secondary` a light pill, `outline` a quiet pill on the dark page and
 * `link` a text link (pair it with a ChevronRight icon, never an arrow character).
 */
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full font-medium whitespace-nowrap transition-[background-color,color,opacity,transform] duration-200 outline-none select-none active:scale-[0.98] motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-paper-100 disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-blood-700",
        destructive: "bg-destructive text-white hover:bg-destructive/90",
        outline: "bg-paper-100/10 text-paper-100 hover:bg-paper-100/16",
        secondary: "bg-secondary text-secondary-foreground hover:bg-white",
        ghost: "text-paper-100 hover:bg-paper-100/10",
        link: "rounded-none px-0 text-paper-100 underline-offset-4 hover:underline active:scale-100 [&_svg]:transition-transform hover:[&_svg]:translate-x-0.5",
      },
      size: {
        default: "min-h-11 px-5 text-[0.9375rem]",
        xs: "min-h-7 gap-1 px-2.5 text-xs",
        sm: "min-h-9 px-4 text-sm",
        lg: "min-h-12 px-7 text-[1.0625rem]",
        icon: "size-11",
        "icon-xs": "size-7",
        "icon-sm": "size-9",
        "icon-lg": "size-12",
      },
    },
    compoundVariants: [{ variant: "link", class: "min-h-11 px-0" }],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
