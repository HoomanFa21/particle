# Metro tunnel reel, 120 seconds

Vertical (1080x1920, 30 fps) Persian explainer: how a metro is built under a living city, and what
keeps the tunnel from collapsing. Three.js rendered with HyperFrames. Conceptual model, not a real project.

    npm install
    npm run dev      # preview
    npm run check    # lint and layout
    ./parts.sh       # renders/final/picture.mp4, in 10 s parts (needs FFmpeg; slow without a GPU)
    ./mix.sh         # adds voice and music: renders/final/metro-tunnel.mp4

`node stills.mjs out-dir 5 20 45` takes stills (needs a global playwright), `node cover.mjs cover.png`
makes the Instagram cover. Run `npm run build` first.

- `src/timeline.js`: where the recording sits in the film, captions and the film clock. Until the
  recording arrives it holds the shot table. Building work, camera and labels are written in cue time.
- `src/state.js`: what is built at each moment: machine position, rings, jacks, shaft, station, train.
- `src/ground.js`: the one section: soil, street level, shaft, station box. `src/city.js`: houses, traffic, cranes.
- `src/machine.js`: the tunnel boring machine, soil stream, jacks, erector. `src/lining.js`: concrete rings,
  the ring that is built block by block, rails, power, duct, signals. `src/station.js`: station and test train.
- `src/scene.js`: camera, labels, light, the cover.

The recording stays out of git. For a take: set `START`, `PAUSES` and the phrase times in
`src/timeline.js` (each phrase keeps its cue time), run `node voice.mjs recording.m4a`, render, mix.sh.
`MUSIC_LUFS=-28 ./mix.sh` makes the music quieter; `VOICE=no` leaves the voice out.

Sources: [Elizabeth line machine-driven tunnels](https://learninglegacy.crossrail.co.uk/wp-content/uploads/2017/04/Machine-driven-tunnels-on-the-Elizabeth-line-London.pdf)
(face pressure, seven segments and a key, 6.2 m inside) and [Sydney Metro West](https://www.nsw.gov.au/ministerial-releases/metro-tunnel-transformation-under-parramatta)
(machines arriving at a station box). Simplified: compressed distances, time-lapse, no grouting shown.
