# Speaker cutaway shot

8 s vertical (1080x1920, 30 fps) half-section of a moving-coil speaker, built
with Three.js and rendered with HyperFrames. Basket and magnet are fixed; the
former, voice coil, cone and dust cap move as one body; surround and spider
flex between them. Two 4 s cycles, so it loops.

    npm install
    npm run dev      # preview
    npm run check    # lint and layout
    npm run render   # renders/speaker.mp4 (needs FFmpeg)

Geometry, motion (`PERIOD`, `AMPLITUDE`) and label positions are in
`src/scene.js`; text and styling are in `index.html`.
