import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { build } from "esbuild";
import { LENGTH } from "./src/timeline.js";

mkdirSync("assets/fonts", { recursive: true });
mkdirSync("assets/vendor", { recursive: true });
copyFileSync("node_modules/gsap/dist/gsap.min.js", "assets/gsap.min.js");
copyFileSync("node_modules/vazirmatn/fonts/webfonts/Vazirmatn[wght].woff2", "assets/fonts/Vazirmatn.woff2");
for (const file of ["three.module.js", "three.core.js"]) {
  copyFileSync(`node_modules/three/build/${file}`, `assets/vendor/${file}`);
}
// index.html is generated: without a recording the film is silent.
const audio = existsSync("voiceover.wav")
  ? `<audio id="vo" data-start="0" data-duration="${LENGTH}" data-volume="1" src="assets/voiceover.wav"></audio>`
  : "";
if (audio) copyFileSync("voiceover.wav", "assets/voiceover.wav");
writeFileSync("index.html", readFileSync("src/page.html", "utf8").replace("<!--audio-->", audio).replaceAll("__LENGTH__", LENGTH));
await build({
  entryPoints: ["src/scene.js", "src/cover.js"],
  bundle: true,
  format: "esm",
  external: ["three"],
  outdir: "assets",
});
