# Microwave reel, 116 seconds

Vertical (1080x1920, 30 fps) Persian explainer: why one bite out of the microwave is hot and the next
one is cold. Three.js rendered with HyperFrames. Schematic heat map, no temperatures.

    npm install
    npm run dev      # preview
    npm run check    # lint and layout
    ./parts.sh       # renders/final/picture.mp4, in parts: the 9 s hook, then 10 s each (needs FFmpeg; slow without a GPU)
    ./mix.sh         # adds voice and music: renders/final/microwave.mp4

`node stills.mjs out-dir 5 20 45` takes stills (needs a global playwright), `node cover.mjs cover.png`
makes the Instagram cover. Run `npm run build` first.

- `src/timeline.js`: captions and the film clock. The scene is written in cue time, the first shot table.
- `src/physics.js`: standing waves of an empty 34 cm metal box at 2.45 GHz, heating by field squared,
  the turntable average, and the heat equation in the cut slab. `src/waves.js`: how the field is drawn.
- `src/chicken.js`, `src/food.js`: the roast chicken (smooth solids turned into meshes), its heat, the cut, the plate.
- `src/oven.js`, `src/molecules.js`, `src/steam.js`: the things on screen.
- `src/look.js`: backdrop, lights, reflections.
- `src/scene.js`: camera, labels, names and equations, what happens when.

Turquoise is always the field, blue to red always the heat of the food.

The recording stays out of git. For a new take: set `START`, `PAUSES` and replace `PHRASES` in
`src/timeline.js` by the recording's own times (each phrase keeps its cue time), run
`VOICE_GAIN=3.5 node voice.mjs recording.m4a`, render, mix.sh. `MUSIC_LUFS=-28 ./mix.sh` makes the music quieter.

Sources: [FDA, Microwave Ovens](https://www.fda.gov/radiation-emittingproducts/resourcesforyouradiationemittingproducts/ucm252762.htm)
(magnetron, reflection, water molecules, conduction inside thick food) and
[USDA FSIS](https://www.fsis.usda.gov/es/node/3532) (cold spots, turntable, depth). Simplified: the food's
own effect on the field is left out, waves are slowed down, the times are not real times.

A new hook alone: put its captions in `HOOK` (`src/timeline.js`), run
`VOICE_GAIN=3.5 node voice.mjs recording.m4a hook.m4a <start>`, delete `renders/parts/000.mp4`, then
`./parts.sh` and `./mix.sh`. The other parts stay as they are.
