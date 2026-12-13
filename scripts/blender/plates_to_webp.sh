#!/bin/sh
# Convert assets-src/plates/*.png to public/images/intro/*.webp (alpha kept where transparent).
cd "$(dirname "$0")/../.." || exit 1
mkdir -p public/images/intro
q() { # name quality [vf]
  f="assets-src/plates/$1.png"; [ -f "$f" ] || return
  if [ -n "$3" ]; then F="$3"; else F="null"; fi
  ffmpeg -y -loglevel error -i "$f" -vf "$F" -c:v libwebp -quality "$2" -compression_level 6 "public/images/intro/$1.webp"
}
for ar in 16x9 9x16; do
  q plate-far-$ar ${QF:-60} "curves=r='0/0.10 1/0.95':g='0/0.03 1/0.9':b='0/0.03 1/0.85'"
  q plate-mid-$ar ${QM:-65} "curves=r='0/0.05 1/1':g='0/0.015 1/0.95':b='0/0.015 1/0.92'"
  q plate-near-$ar ${QN:-68}
  q keyart-$ar ${QK:-72}
done
q airship ${QA:-70}
q katana ${QC:-70}
q card-left ${QC:-70}
q card-right ${QC:-70}
q samurai ${QC:-70}
ls -l public/images/intro | awk '{print $5, $9}'
