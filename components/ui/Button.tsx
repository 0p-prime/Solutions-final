import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost";
export type ButtonSize = "md" | "lg";

interface CommonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Appends the "→" arrow that nudges forward on hover. */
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

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-blood-500 text-paper-50 border border-blood-500 hover:bg-blood-700 hover:border-blood-700 active:bg-blood-700",
  secondary:
    "bg-transparent text-paper-100 border border-paper-100/40 hover:border-paper-100 hover:bg-paper-100/10 active:bg-paper-100/15",
  ghost:
    "bg-transparent text-paper-100 border border-transparent hover:bg-paper-100/10 active:bg-paper-100/15",
};

const SIZES: Record<ButtonSize, string> = {
  md: "min-h-11 px-5 text-[0.9375rem]",
  lg: "min-h-14 px-8 text-base",
};

function isExternal(href: string): boolean {
  return (
    /^(https?:)?\/\//.test(href) || href.startsWith("mailto:") || href.startsWith("tel:")
  );
}

/**
 * Primary / secondary / ghost button. Renders an <a> when given `href` (external links
 * open in a new tab with rel="noopener noreferrer"), otherwise a <button>.
 * Hover: blade-shine sweep. Active: press-in. Min tap size 44px.
 */
export function Button(props: ButtonProps) {
  const {
    variant = "primary",
    size = "md",
    arrow = false,
    disabled = false,
    className = "",
    children,
  } = props;

  const classes = [
    "group relative inline-flex select-none items-center justify-center gap-2 overflow-hidden",
    "rounded-xs font-sans font-semibold tracking-wide whitespace-nowrap",
    "transition-[background-color,border-color,transform] duration-200 ease-(--ease-settle)",
    "active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100",
    VARIANTS[variant],
    SIZES[size],
    disabled ? "pointer-events-none opacity-40 saturate-50" : "",
    className,
  ].join(" ");

  const inner = (
    <>
      <span className="relative z-10">{children}</span>
      {arrow && (
        <span
          aria-hidden="true"
          className="relative z-10 transition-transform duration-200 ease-(--ease-settle) group-hover:translate-x-1 motion-reduce:transform-none"
        >
          →
        </span>
      )}
      {/* blade-shine sweep */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 -translate-x-full -skew-x-[20deg] bg-gradient-to-r from-transparent via-white/40 to-transparent transition-transform duration-500 ease-(--ease-blade) group-hover:translate-x-[420%] motion-reduce:hidden"
      />
    </>
  );

  if (props.href !== undefined) {
    const {
      href,
      variant: _v,
      size: _s,
      arrow: _a,
      disabled: _d,
      className: _c,
      children: _ch,
      ...rest
    } = props as AsLink;
    void [_v, _s, _a, _d, _c, _ch];
    const external = isExternal(href);
    const common = {
      ...rest,
      className: classes,
      "aria-disabled": disabled || undefined,
      tabIndex: disabled ? -1 : rest.tabIndex,
    };
    if (external) {
      return (
        <a
          {...common}
          href={href}
          target={href.startsWith("http") || href.startsWith("//") ? "_blank" : undefined}
          rel={
            href.startsWith("http") || href.startsWith("//")
              ? "noopener noreferrer"
              : undefined
          }
        >
          {inner}
        </a>
      );
    }
    return (
      <Link {...common} href={href}>
        {inner}
      </Link>
    );
  }

  const {
    variant: _v,
    size: _s,
    arrow: _a,
    disabled: _d,
    className: _c,
    children: _ch,
    type = "button",
    ...rest
  } = props as AsButton;
  void [_v, _s, _a, _d, _c, _ch];
  return (
    <button {...rest} type={type} disabled={disabled} className={classes}>
      {inner}
    </button>
  );
}
