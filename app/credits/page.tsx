import type { Metadata } from "next";
import type { ReactNode } from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PageMain } from "@/components/layout/PageMain";
import { SectionHeader } from "@/components/ui";

export const metadata: Metadata = {
  title: "Credits",
  description: "Fonts, libraries, data and assets used by the Solutions 2K27 website.",
};

type Block =
  | { kind: "h2"; text: string }
  | { kind: "p"; text: string }
  | { kind: "table"; head: string[]; rows: string[][] };

/**
 * The small Markdown subset CREDITS.md uses: "##" sections, pipe tables and paragraphs.
 * The top "#" title is skipped (the page has its own h1). Read at build time, so
 * CREDITS.md stays the single source.
 */
function parse(md: string): Block[] {
  const lines = md.replace(/\r/g, "").split("\n");
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ kind: "p", text: para.join(" ") });
    para = [];
  };
  const cells = (l: string) =>
    l
      .trim()
      .replace(/^\||\|$/g, "")
      .split("|")
      .map((c) => c.trim());

  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^# /.test(l)) continue;
    if (/^## /.test(l)) {
      flush();
      blocks.push({ kind: "h2", text: l.slice(3).trim() });
    } else if (l.trim().startsWith("|")) {
      flush();
      const head = cells(l);
      const rows: string[][] = [];
      i += 2; // skip the |---| separator
      while (i < lines.length && lines[i].trim().startsWith("|"))
        rows.push(cells(lines[i++]));
      i--;
      blocks.push({ kind: "table", head, rows });
    } else if (l.trim() === "") {
      flush();
    } else {
      para.push(l.trim());
    }
  }
  flush();
  return blocks;
}

/** Inline: `code`, **bold** and bare https:// links. */
function inline(text: string): ReactNode[] {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*|https?:\/\/[^\s),]+)/g).map((part, i) => {
    if (part.startsWith("`"))
      return (
        <code key={i} className="font-mono text-[0.85em] text-paper-100/90">
          {part.slice(1, -1)}
        </code>
      );
    if (part.startsWith("**"))
      return (
        <strong key={i} className="font-semibold text-paper-100">
          {part.slice(2, -2)}
        </strong>
      );
    if (/^https?:\/\//.test(part))
      return (
        <a
          key={i}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="break-all text-neon-cyan underline decoration-neon-cyan/40 underline-offset-2 hover:decoration-neon-cyan"
        >
          {part.replace(/^https?:\/\//, "")}
        </a>
      );
    return part;
  });
}

export default function CreditsPage() {
  const blocks = parse(readFileSync(join(process.cwd(), "CREDITS.md"), "utf8"));
  return (
    <PageMain>
      <SectionHeader as="h1" label="Thanks" title="Credits" kanji="謝">
        <p>
          Everything the site is built with, and who made it. All artwork, models and
          sounds are original unless a row below says otherwise.
        </p>
      </SectionHeader>

      <div className="mt-section-sm max-w-4xl space-y-6 text-body text-paper-100/80">
        {blocks.map((b, i) => {
          if (b.kind === "h2")
            return (
              <h2
                key={i}
                className="!mt-14 border-t border-ink-700 pt-6 font-display text-h3 font-bold text-paper-100"
              >
                {inline(b.text)}
              </h2>
            );
          if (b.kind === "p")
            return (
              <p key={i} className="max-w-prose text-ash-400">
                {inline(b.text)}
              </p>
            );
          return (
            <div key={i} className="-mx-5 overflow-x-auto px-5 md:mx-0 md:px-0">
              <table className="w-full min-w-[36rem] border-collapse text-left text-small">
                <thead>
                  <tr className="border-b border-ink-700">
                    {b.head.map((h) => (
                      <th
                        key={h}
                        scope="col"
                        className="py-2 pr-6 label font-normal text-ash-400"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {b.rows.map((r, ri) => (
                    <tr key={ri} className="border-b border-ink-700/60 align-top">
                      {r.map((c, ci) => (
                        <td
                          key={ci}
                          className={`py-3 pr-6 ${ci === 0 ? "text-paper-100" : "text-ash-400"}`}
                        >
                          {inline(c)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>
    </PageMain>
  );
}
