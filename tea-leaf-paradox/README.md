# Tea leaf paradox reel, 61 seconds

Vertical (1080x1920, 30 fps) Persian explainer: why tea leaves gather in the middle of a
stirred glass. Three.js rendered with HyperFrames. Conceptual model, not a simulation.

    npm install
    npm run dev      # preview
    npm run check    # lint and layout
    npm run render   # renders/final/picture.mp4 (needs FFmpeg)
    ./mix.sh         # adds voice, music and effects: renders/final/tea-leaf-paradox.mp4

Only the section view: `npx hyperframes render --start 10 --end 41 -o renders/section-preview.mp4`

- `src/timeline.js`: where the recording sits in the film, captions and the film clock.
  `scene.js` is written in cue time; `cueTime` maps film time to it.
- `src/scene.js`: camera, leaf motion, and when each arrow and label appears.
- `src/glass.js`: table, glass, tea and leaves.
- `src/props.js`: teapot, sugar, spoon, steam, and the specks that follow the flow.
- `src/arrows.js`: flow arrows. Blue is the swirl; amber is the slow layer and the flow it drives.

`npm run build && node cover.mjs renders/cover.png` makes the Instagram cover (needs a global playwright).

The recording stays out of git. `VOICE_GAIN=2.5 node voice.mjs recording.m4a` lays it into the film as
`voiceover.wav`: it only opens extra room inside existing silences. For a new take, update `START`,
`PAUSES` and the phrase times in `src/timeline.js`, then run voice.mjs, render and mix.sh.

`music.py` (needs numpy) synthesizes the music bed and the small sounds. `MUSIC_LUFS=-28 ./mix.sh`
makes the bed quieter without re-rendering; the default is -25.5.

`media/einstein.jpg`: portrait by Ferdinand Schmutzer, 1921, public domain
(https://commons.wikimedia.org/wiki/File:Einstein_1921_by_F_Schmutzer_-_restoration.jpg).
