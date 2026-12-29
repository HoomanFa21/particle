#!/bin/sh
# Lays the voice, the music bed and the small sounds over the rendered picture.
set -eu
cd "$(dirname "$0")"
in=renders/final/picture.mp4
out=renders/final/tea-leaf-paradox.mp4
eval "$(node --input-type=module -e '
  const m = await import("./src/timeline.js");
  // film time of a cue: the camera moves and the two cards are written in cue time
  const at = (cue) => { let s = 0; while (m.cueTime(s) < cue) s += 0.01; return s.toFixed(2); };
  console.log(`length=${m.LENGTH} moves=${[8.6, 15.3, 21.6, 26.4, 34.6, 40.8, 51.6, 57.2].map(at)} title=${at(48.7)} card=${at(52.5)}`);')"
samples=$((length * 48000))
python3 music.py renders/final/music.wav renders/final/effects.wav "$length" "$moves" "$title" "$card"
level=$(ffmpeg -hide_banner -i renders/final/music.wav -af ebur128=framelog=quiet -f null - 2>&1 | awk '$1 == "I:" { print $2 }')
gain=$(awk "BEGIN { print ${MUSIC_LUFS:--25.5} - ($level) }")
ffmpeg -v error -y -i "$in" -i voiceover.wav -i renders/final/music.wav -i renders/final/effects.wav -filter_complex "
  [1:a]atrim=end_sample=${samples},pan=stereo|c0=c0|c1=c0,asplit=2[voice][key];
  [2:a]volume=${gain}dB,afade=t=in:d=0.8,afade=t=out:st=$((length - 2)):d=2[bed];
  [bed][key]sidechaincompress=threshold=0.03:ratio=2:attack=80:release=700[ducked];
  [voice][ducked][3:a]amix=inputs=3:normalize=0,alimiter=limit=0.82:level=false:latency=1,atrim=end_sample=${samples}[a]
" -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k -movflags +faststart "$out"
