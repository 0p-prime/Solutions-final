import { Button, type ButtonSize } from "@/components/ui";

/**
 * "Register on Unstop" (new tab, rel noopener via Button) or, when the event has no
 * registerUrl yet, a disabled "Registration opens soon" state. Never a fake link.
 */
export function RegisterAction({
  url,
  size = "lg",
  className = "",
}: {
  url: string | null;
  size?: ButtonSize;
  className?: string;
}) {
  if (!url) {
    return (
      <Button disabled size={size} variant="secondary" className={className}>
        Registration opens soon
      </Button>
    );
  }
  return (
    <Button href={url} size={size} arrow className={className}>
      Register on Unstop
      <span className="sr-only"> (opens in a new tab)</span>
    </Button>
  );
}
