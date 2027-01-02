#!/bin/sh
# Renders the film in parts (the 15 s hook, then 10 s each) and joins them. A part that is already there is kept, so a fix
# needs only its own seconds again: delete that part and run this once more.
set -eu
cd "$(dirname "$0")"
exec 9>renders/.lock; flock 9
npm run -s build
length=$(node --input-type=module -e 'import("./src/timeline.js").then((m) => console.log(m.LENGTH))')
mkdir -p renders/parts renders/final
: > renders/parts/list.txt
a=0
while [ "$a" -lt "$length" ]; do
  b=$((a + 10)); [ "$a" -eq 0 ] && b=15; [ "$b" -gt "$length" ] && b=$length
  case " ${ONLY:-$a} " in *" $a "*) ;; *) a=$b; continue ;; esac # ONLY="45 55" renders just those parts
  part=$(printf 'renders/parts/%03d.mp4' "$a")
  [ -f "$part" ] || { npx hyperframes render --fps 30 --quality high --workers 2 --start "$a" --end "$b" -o "$part.tmp.mp4"; mv "$part.tmp.mp4" "$part"; }
  echo "file '$(basename "$part")'" >> renders/parts/list.txt
  a=$b
done
[ -n "${ONLY:-}" ] && exit 0
ffmpeg -v error -y -f concat -safe 0 -i renders/parts/list.txt -c copy -movflags +faststart renders/final/picture.mp4
