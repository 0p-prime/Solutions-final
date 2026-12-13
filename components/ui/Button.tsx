import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { Button as Base } from "@/components/primitives/button";
import { cn } from "@/lib/cn";

/**
 * `primary`: the red pill (Register). `light`: a light pill for the one main action on a
 * section that is not Register. `secondary`: a quiet pill. `ghost`: a text link with a
 * chevron (Apple's "Learn more ›").
 */
export type ButtonVariant = "primary" | "light" | "secondary" | "ghost";
export type ButtonSize = "md" | "lg";

interface CommonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Adds a chevron. Text links (`ghost`) always get one. */
  arrow?: boolean;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}

type AsLink = CommonProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof CommonProps | "href"> & {
    href: string;
  };
type AsButton = CommonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof CommonProps> & {
    href?: undefined;
  };

export type ButtonProps = AsLink | AsButton;

const VARIANT = {
  primary: "default",
  light: "secondary",
  secondary: "outline",
  ghost: "link",
} as const;

function isExternal(href: string): boolean {
  return (
    /^(https?:)?\/\//.test(href) || href.startsWith("mailto:") || href.startsWith("tel:")
  );
}

/**
 * Site button on the shadcn/ui Button (components/primitives/button). Renders an <a> when
 * given `href` (web links open in a new tab with rel="noopener noreferrer"), otherwise a
 * <button>. Min tap size 44px.
 */
export function Button(props: ButtonProps) {
  const {
    variant = "primary",
    size = "md",
    arrow = false,
    disabled = false,
    className,
    children,
    ...rest
  } = props;
  const chevron = arrow || variant === "ghost";
  const inner = (
    <>
      {children}
      {chevron && (
        <ChevronRight aria-hidden="true" className="-mr-1" strokeWidth={2.25} />
      )}
    </>
  );
  const common = {
    variant: VARIANT[variant],
    size: size === "lg" ? ("lg" as const) : ("default" as const),
    className: cn(className),
  };

  if (props.href !== undefined) {
    const { href, ...anchor } = rest as Omit<AsLink, keyof CommonProps>;
    const web = href.startsWith("http") || href.startsWith("//");
    const aria = {
      "aria-disabled": disabled || undefined,
      tabIndex: disabled ? -1 : anchor.tabIndex,
    };
    return (
      <Base asChild {...common}>
        {isExternal(href) ? (
          <a
            {...anchor}
            {...aria}
            href={href}
            target={web ? "_blank" : undefined}
            rel={web ? "noopener noreferrer" : undefined}
          >
            {inner}
          </a>
        ) : (
          <Link {...anchor} {...aria} href={href}>
            {inner}
          </Link>
        )}
      </Base>
    );
  }

  const { type = "button", ...button } = rest as Omit<AsButton, keyof CommonProps>;
  return (
    <Base {...common} {...button} type={type} disabled={disabled}>
      {inner}
    </Base>
  );
}
