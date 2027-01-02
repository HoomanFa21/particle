# Steel fatigue reel, 120 seconds (episode 6)

Vertical (1080x1920, 30 fps) Persian explainer: how ordinary waves can crack the steel base of an
offshore wind turbine. Three.js rendered with HyperFrames. Silent first version, with room for Hooman on camera.

    npm install
    npm run dev      # preview
    ./parts.sh       # renders/final/picture.mp4, in parts: 0-15 s, then 10 s each (slow without a GPU)
    ONLY="45 55" ./parts.sh   # just those parts

`node stills.mjs out-dir 5 20 45` takes stills (needs a global playwright). Run `npm run build` first.

- `src/timeline.js`: narration, captions, film clock. For a recording, fill `VOICE` with one
  [start, end] per phrase; the scene then follows the voice.
- `src/kit.js`: the wave clock (one wave every 4 s, much faster in the two time jumps), stress, materials.
- `src/joint.js`: the welded joint, its stress colour, the crack and the load lines, all in brace coordinates.
- `src/structure.js`: three-legged jacket and turbine. `src/sea.js`: sky, water, seabed, the cutaway.
- `src/scene.js`: camera, labels, what happens when. The weld shot stands still from 38.5 to 90 s.

Seconds 0-15 are a placeholder card. Hooman's paper clip film replaces part `000.mp4`, nothing else changes.

Amber always means stress. Schematic: the sway, the weld size, the crack width and the colour are drawn
larger than life, and nothing is a simulation. Only waves are shown; wind and the rotor load the joint too.

Sources: [Strathclyde](https://pureportal.strath.ac.uk/en/publications/fatigue-design-of-offshore-steel-mono-pile-wind-substructures/)
(tens of millions of load cycles), [jacket joint tests](https://elib.dlr.de/215902/1/1-s2.0-S0142112325002579-main.pdf)
(crack starts at the weld toe), [DNV-RP-C203](https://x2go-cdm.ing.unimore.it/dokuwiki/_media/wikitelaio2017/rp-c203.pdf)
(cracks grow from weld toes into the base material).
