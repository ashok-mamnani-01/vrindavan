#!/usr/bin/env bash
# usage: ./scripts/optimize_media.sh raw/ frontend/public/media/
set -euo pipefail
IN="${1:-raw}"
OUT="${2:-frontend/public/media}"
mkdir -p "$OUT"

for f in "$IN"/*.{jpg,jpeg,png,JPG,JPEG,PNG}; do
  [ -e "$f" ] || continue
  b=$(basename "${f%.*}")
  ffmpeg -y -loglevel error -i "$f" -vf "scale='min(1920,iw)':-2" -q:v 3 "$OUT/$b.jpg"
  ffmpeg -y -loglevel error -i "$f" -vf "scale='min(1920,iw)':-2" -quality 78 "$OUT/$b.webp"
  ffmpeg -y -loglevel error -i "$f" -vf "scale=800:-2" -quality 75 "$OUT/$b-800.webp"
done

for v in "$IN"/*.{mp4,mov,MP4,MOV}; do
  [ -e "$v" ] || continue
  b=$(basename "${v%.*}")
  ffmpeg -y -loglevel error -i "$v" -an -vf "scale=1920:-2" -c:v libx264 -preset veryfast -crf 26 -movflags +faststart "$OUT/$b.mp4"
  ffmpeg -y -loglevel error -i "$v" -an -vf "scale=1920:-2" -c:v libvpx-vp9 -crf 34 -b:v 0 "$OUT/$b.webm"
  ffmpeg -y -loglevel error -ss 1 -i "$v" -frames:v 1 -q:v 3 "$OUT/$b-poster.jpg"
done

echo "Done. Check sizes:"
du -sh "$OUT"/* | sort -h | tail -n 20
