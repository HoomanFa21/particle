#!/bin/sh
# Lays the music bed under the rendered film without re-rendering the picture.
set -eu
cd "$(dirname "$0")"
in=renders/final/offshore-wind.mp4
out=renders/final/offshore-wind-music.mp4
python3 music.py renders/final/music.wav
ffmpeg -v error -y -i "$in" -i renders/final/music.wav -filter_complex "
  [0:a]aresample=48000,aformat=channel_layouts=stereo,asplit=2[voice][key];
  [1:a]loudnorm=I=-29:TP=-6:LRA=9,aresample=48000,afade=t=in:d=1.2,afade=t=out:st=57.39:d=2.5[bed];
  [bed][key]sidechaincompress=threshold=0.03:ratio=3:attack=60:release=600[ducked];
  [voice][ducked]amix=inputs=2:normalize=0,alimiter=limit=0.84:level=false[a]
" -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k -movflags +faststart "$out"
