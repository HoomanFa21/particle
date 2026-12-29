#!/bin/sh
# Lays the voice and the music bed over the rendered picture. VOICE=no gives the music-only film.
set -eu
cd "$(dirname "$0")"
in=renders/final/picture.mp4
out=${OUT:-renders/final/river-diversion.mp4}
length=$(node --input-type=module -e 'import("./src/timeline.js").then((m) => console.log(m.LENGTH))')
samples=$((length * 48000))
[ -f renders/final/music.wav ] || python3 music.py renders/final/music.wav "$length"
level=$(ffmpeg -hide_banner -i renders/final/music.wav -af ebur128=framelog=quiet -f null - 2>&1 | awk '$1 == "I:" { print $2 }')
gain=$(awk "BEGIN { print ${MUSIC_LUFS:--25.5} - ($level) }")
bed="volume=${gain}dB,afade=t=in:d=0.8,afade=t=out:st=$((length - 2)):d=2"
if [ "${VOICE:-yes}" = no ]; then
  ffmpeg -v error -y -i "$in" -i renders/final/music.wav -filter_complex "[1:a]${bed},atrim=end_sample=${samples}[a]" \
    -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k -movflags +faststart "$out"
  exit
fi
ffmpeg -v error -y -i "$in" -i voiceover.wav -i renders/final/music.wav -filter_complex "
  [1:a]atrim=end_sample=${samples},pan=stereo|c0=c0|c1=c0,asplit=2[voice][key];
  [2:a]${bed}[bed];
  [bed][key]sidechaincompress=threshold=0.03:ratio=2:attack=80:release=700[ducked];
  [voice][ducked]amix=inputs=2:normalize=0,alimiter=limit=0.82:level=false:latency=1,atrim=end_sample=${samples}[a]
" -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k -movflags +faststart "$out"
