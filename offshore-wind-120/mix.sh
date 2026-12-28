#!/bin/sh
# Lays the music bed under the voice without re-rendering the picture.
set -eu
cd "$(dirname "$0")"
in=${1:-renders/final/offshore-wind-fast.mp4}
out=${in%.mp4}-music.mp4
length=$(node --input-type=module -e 'import("./src/timeline.js").then((m) => console.log(m.LENGTH))')
samples=$((length * 48000))
python3 music.py renders/final/music.wav "$length"
# two passes keep the bed at one steady gain instead of letting loudnorm ride it
level=$(ffmpeg -hide_banner -i renders/final/music.wav -af ebur128=framelog=quiet -f null - 2>&1 | awk '$1 == "I:" { print $2 }')
gain=$(awk "BEGIN { print ${MUSIC_LUFS:--25.5} - ($level) }")
ffmpeg -v error -y -i "$in" -i voiceover.wav -i renders/final/music.wav -filter_complex "
  [1:a]atrim=end_sample=${samples},pan=stereo|c0=c0|c1=c0,asplit=2[voice][key];
  [2:a]volume=${gain}dB,afade=t=in:d=1.2,afade=t=out:st=$(awk "BEGIN { print $length - 2.3 }"):d=2.4[bed];
  [bed][key]sidechaincompress=threshold=0.03:ratio=2:attack=80:release=700[ducked];
  [voice][ducked]amix=inputs=2:normalize=0,alimiter=limit=0.82:level=false:latency=1,atrim=end_sample=${samples}[a]
" -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k -movflags +faststart "$out"
