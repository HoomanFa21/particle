# River diversion reel, 117 seconds

Vertical (1080x1920, 30 fps) Persian explainer: where the river goes while a dam is built.
Three.js rendered with HyperFrames. Conceptual model, not a simulation of a real dam.

    npm install
    npm run dev      # preview
    npm run check    # lint and layout
    npm run render   # renders/final/picture.mp4 (needs FFmpeg; slow without a GPU)
    ./mix.sh         # adds voice and music: renders/final/river-diversion.mp4

`node stills.mjs out-dir 5 20 45` takes stills (needs a global playwright), `node cover.mjs cover.png`
makes the Instagram cover. Run `npm run build` first.

- `src/timeline.js`: where the recording sits in the film, captions and the film clock.
  Building work, camera and labels are written in cue time; `cueTime` maps film time to it.
  The water runs in film time, so its speed never changes with the voice.
- `src/state.js`: what the site looks like at each moment (levels, cofferdams, gate, dam, cut).
- `src/land.js`: the one valley, the cut through the right bank, the tunnel.
- `src/water.js`: river, tunnel stream and the light specks that follow the way that is open.
- `src/works.js`: cofferdams, dam, gate, cranes and machines.
- `src/scene.js`: camera, labels, the before/after wipe, the cover.

The recording stays out of git. `node voice.mjs recording.m4a` lays it into the film as
`voiceover.wav`: it only opens extra room inside existing silences. For a new take, update `START`,
`PAUSES` and the phrase times in `src/timeline.js`, then run voice.mjs, render and mix.sh.

`MUSIC_LUFS=-28 ./mix.sh` makes the music quieter without re-rendering; the default is -25.5.
`VOICE=no OUT=renders/final/music-only.mp4 ./mix.sh` leaves the voice out.

Sources: [diversion tunnels](https://www.usbr.gov/lc/hooverdam/History/essays/tunnels.html) and
[cofferdams](https://www.usbr.gov/lc/hooverdam/History/essays/coffer.html) of Hoover Dam. Simplified:
one tunnel instead of four, compressed distances, and time-lapse construction.
