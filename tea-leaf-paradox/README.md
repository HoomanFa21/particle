# Tea leaf paradox reel, 42 seconds

Vertical (1080x1920, 30 fps) Persian explainer: why tea leaves gather in the middle of a
stirred glass. Three.js rendered with HyperFrames. Conceptual model, not a simulation.

    npm install
    npm run dev      # preview
    npm run check    # lint and layout
    npm run render   # renders/final/tea-leaf-paradox.mp4 (needs FFmpeg)

Only the section view: `npx hyperframes render --start 10 --end 33.8 -o renders/section-preview.mp4`

- `src/timeline.js`: length and the provisional narration times, until there is a recording.
- `src/scene.js`: camera, leaf motion, and when each arrow and label appears.
- `src/glass.js`: table, glass, tea and leaves.
- `src/arrows.js`: flow arrows. Blue is the swirl; amber is the slow layer and the flow it drives.

The film is silent and has no captions yet; they follow the voice recording.
