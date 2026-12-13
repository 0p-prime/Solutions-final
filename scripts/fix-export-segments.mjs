// Post-build fix for `next build` with output: "export" on Windows.
// Next writes segment prefetch files as `__next.<segment path with "." for "/">.txt`, but on
// Windows it joins the path with "\", so they land in nested folders
// (out/sponsors/__next.sponsors/__PAGE__.txt instead of out/sponsors/__next.sponsors.__PAGE__.txt)
// and client prefetches 404. This flattens them to the names the client requests.
// On Linux (e.g. Vercel) there are no such folders and this does nothing.
import { readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";

const OUT = "out";
let moved = 0;

function filesUnder(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? filesUnder(p) : [p];
  });
}

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (!statSync(p).isDirectory()) continue;
    if (name.startsWith("__next.")) {
      for (const f of filesUnder(p)) {
        const rel = f.slice(p.length + 1).split(/[\\/]/).join(".");
        renameSync(f, join(dir, `${name}.${rel}`));
        moved++;
      }
      rmSync(p, { recursive: true, force: true });
    } else {
      walk(p);
    }
  }
}

walk(OUT);
if (moved) console.log(`fix-export-segments: flattened ${moved} segment files`);
