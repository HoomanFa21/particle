import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { build } from "esbuild";
import katex from "katex";
import { LENGTH } from "./src/timeline.js";

mkdirSync("assets/fonts", { recursive: true });
mkdirSync("assets/vendor", { recursive: true });
copyFileSync("node_modules/gsap/dist/gsap.min.js", "assets/gsap.min.js");
copyFileSync("node_modules/vazirmatn/fonts/webfonts/Vazirmatn[wght].woff2", "assets/fonts/Vazirmatn.woff2");
for (const file of ["three.module.js", "three.core.js"]) {
  copyFileSync(`node_modules/three/build/${file}`, `assets/vendor/${file}`);
}
// equations are typeset here, so the page only holds plain HTML
const fonts = ["KaTeX_Main-Regular", "KaTeX_Math-Italic", "KaTeX_Size1-Regular", "KaTeX_Size2-Regular"];
for (const f of fonts) copyFileSync(`node_modules/katex/dist/fonts/${f}.woff2`, `assets/fonts/${f}.woff2`);
writeFileSync("assets/katex.css", readFileSync("node_modules/katex/dist/katex.min.css", "utf8").replace(/@font-face\{[^}]*\}/g, (r) => { const f = fonts.find((x) => r.includes(`/${x}.woff2`)); return f ? r.replace(/src:[^;}]*/, `src:url(fonts/${f}.woff2) format("woff2")`) : ""; }).replace(/KaTeX_(AMS|Caligraphic|Fraktur|SansSerif|Script|Typewriter|Size3|Size4)\b/g, "KaTeX_Main"));
const math = (_, tex) => katex.renderToString(tex, { output: "html", displayMode: true });
writeFileSync("index.html", readFileSync("src/page.html", "utf8").replace(/\$\$(.+?)\$\$/g, math).replaceAll("__LENGTH__", LENGTH));
await build({
  entryPoints: ["src/scene.js"],
  bundle: true,
  format: "esm",
  external: ["three"],
  outdir: "assets",
});
