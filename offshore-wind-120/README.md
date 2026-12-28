# Offshore wind reel, 120 seconds

Vertical (1080x1920, 30 fps, 3600 frames) Persian explainer, Three.js rendered with
HyperFrames. A longer version of `../offshore-wind` with one continuous camera path and a
deep navy, petrol and steel palette. Amber is kept for the path of the electricity.
Conceptual model, not a simulation.

    npm install
    npm run dev      # preview
    npm run check    # lint and layout
    npm run render   # renders/final/offshore-wind-120.mp4 (needs FFmpeg)

- `src/timeline.js`: narration, phrase times from the recording and the film clock.
- `src/scene.js`: camera path, labels, voltage trace and what moves when.
- `src/world.js`, `src/turbine.js`, `src/generator.js`: the models.
- `src/look.js`: palette, light, sea, sky and the power line.

`LENGTH` in `src/timeline.js` is the finished running time (109 s): voice, picture and music all
play about 10% faster than the 120 s timing they are written in, with the pitch kept. After
changing it, run voice.mjs, render and mix.sh again.

The recording stays out of git. `node voice.mjs recording.mp3` lays it into the 120 s film
as `voiceover.wav`: it only opens extra room inside existing pauses and sets the level. For
a new take, update `START`, `PAUSES` and the phrase times in `src/timeline.js`; captions,
labels and camera follow. Phrase ends are where the last sound has died away.

`./mix.sh` lays the original music bed (`music.py`, needs numpy) under the voice without
re-rendering the picture. `MUSIC_LUFS=-28 ./mix.sh` makes the bed quieter; the default is -25.5.

`npm run build && node cover.mjs` makes the Instagram cover (`renders/cover.png`) (`src/cover.js`) with the same turbine.
