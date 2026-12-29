import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { build } from "esbuild";
import { LENGTH } from "./src/timeline.js";

mkdirSync("assets/fonts", { recursive: true });
mkdirSync("assets/vendor", { recursive: true });
copyFileSync("node_modules/gsap/dist/gsap.min.js", "assets/gsap.min.js");
copyFileSync("node_modules/vazirmatn/fonts/webfonts/Vazirmatn[wght].woff2", "assets/fonts/Vazirmatn.woff2");
for (const file of ["three.module.js", "three.core.js"]) {
  copyFileSync(`node_modules/three/build/${file}`, `assets/vendor/${file}`);
}
copyFileSync("media/einstein.jpg", "assets/einstein.jpg");
writeFileSync("index.html", readFileSync("src/page.html", "utf8").replaceAll("__LENGTH__", LENGTH));
await build({
  entryPoints: ["src/scene.js"],
  bundle: true,
  format: "esm",
  external: ["three"],
  outdir: "assets",
});
