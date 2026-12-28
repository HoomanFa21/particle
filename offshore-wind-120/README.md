# Offshore wind reel, 120 seconds

Vertical (1080x1920, 30 fps, 3600 frames) Persian explainer, Three.js rendered with
HyperFrames. A longer version of `../offshore-wind` with one continuous camera path and a
deep navy, petrol and steel palette. Amber is kept for the path of the electricity.
Conceptual model, not a simulation.

    npm install
    npm run dev      # preview
    npm run check    # lint and layout
    npm run render   # renders/preview/offshore-wind-120-silent.mp4 (needs FFmpeg)

- `src/timeline.js`: narration lines, provisional shot times and the `KEYS` clock.
- `src/scene.js`: camera path, labels, voltage trace and what moves when.
- `src/world.js`, `src/turbine.js`, `src/generator.js`: the models.
- `src/look.js`: palette, light, sea, sky and the power line.

To sync a recording, put it in `voiceover.wav` (kept out of git) and fill in `KEYS` with
the start and end of each phrase. Leave a short tail after every phrase so quiet sentence
endings are not cut.
