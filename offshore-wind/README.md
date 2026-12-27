# Offshore wind explainer

59.89 s vertical (1080x1920, 30 fps) explainer in Persian, Three.js rendered
with HyperFrames. Simplified schematic.

    npm install
    npm run dev      # preview
    npm run check    # lint and layout
    npm run render   # renders/final/offshore-wind.mp4 (needs FFmpeg)
    ./mix.sh         # adds the original music bed (music.py), no re-render; needs numpy

Put the narration in `voiceover.wav` (kept out of git); without it the film is
silent. After a new take, update the `KEYS` table and `DURATION` in
`src/scene.js`, and the durations in `src/page.html` and `build.mjs`.
