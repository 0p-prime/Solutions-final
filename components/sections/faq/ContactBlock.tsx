import type { SiteData } from "@/lib/data";
import { PlaceholderBadge } from "@/components/ui/PlaceholderBadge";

interface ContactBlockProps {
  contact: SiteData["contact"];
  socials: SiteData["socials"];
}

interface Row {
  label: string;
  value: string | null;
  href: string | null;
  external: boolean;
  placeholder: boolean;
}

/**
 * Email, phone, Instagram and LinkedIn. Only filled-in channels are listed; the missing
 * ones collapse into a single "coming soon" line, so there are no dead links.
 */
export function ContactBlock({ contact, socials }: ContactBlockProps) {
  const social = (platform: "instagram" | "linkedin") =>
    socials.find((s) => s.platform === platform);
  const ig = social("instagram");
  const li = social("linkedin");

  const rows: Row[] = [
    {
      label: "Email",
      value: contact.email,
      href: contact.email ? `mailto:${contact.email}` : null,
      external: false,
      placeholder: contact.placeholder,
    },
    {
      label: "Phone",
      value: contact.phone,
      href: contact.phone ? `tel:${contact.phone.replace(/[^\d+]/g, "")}` : null,
      external: false,
      placeholder: contact.placeholder,
    },
    {
      label: ig?.label ?? "Instagram",
      value: ig?.url ? "Follow on Instagram" : null,
      href: ig?.url ?? null,
      external: true,
      placeholder: ig?.placeholder ?? true,
    },
    {
      label: li?.label ?? "LinkedIn",
      value: li?.url ? "Follow on LinkedIn" : null,
      href: li?.url ?? null,
      external: true,
      placeholder: li?.placeholder ?? true,
    },
  ];

  const present = rows.filter((r) => r.href);
  const missing = rows.filter((r) => !r.href);
  const missingText = new Intl.ListFormat("en", { type: "conjunction" }).format(
    missing.map((r) =>
      r.label === "Email" || r.label === "Phone" ? r.label.toLowerCase() : r.label,
    ),
  );

  return (
    <section
      aria-labelledby="contact"
      className="border border-ink-700 bg-ink-900 p-6 md:p-8"
    >
      <h2 id="contact" className="font-display text-h3 font-bold text-paper-100">
        Still have a question?
      </h2>
      <p className="mt-2 text-small text-ash-400">Reach the Solutions team directly.</p>

      {present.length > 0 && (
        <dl className="mt-6 divide-y divide-ink-700 border-y border-ink-700">
          {present.map((r) => (
            <div key={r.label} className="flex flex-col py-3">
              <dt className="text-small text-ash-400">{r.label}</dt>
              <dd className="min-w-0">
                <a
                  href={r.href ?? undefined}
                  {...(r.external
                    ? { target: "_blank", rel: "noopener noreferrer" }
                    : {})}
                  className="inline-flex min-h-11 items-center break-all text-paper-100 underline decoration-ink-700 underline-offset-4 transition-colors duration-200 hover:decoration-blood-500 motion-reduce:transition-none"
                >
                  {r.value}
                  {r.external && <span className="sr-only"> (opens in a new tab)</span>}
                </a>
              </dd>
            </div>
          ))}
        </dl>
      )}

      {missing.length > 0 && (
        <p className="mt-6 text-paper-100/90">
          {missingText.charAt(0).toUpperCase() + missingText.slice(1)}{" "}
          {missing.length === 1 ? "is" : "are"} coming soon.
          {missing.some((r) => r.placeholder) && (
            <PlaceholderBadge className="ml-2 align-middle" />
          )}
        </p>
      )}
    </section>
  );
}
