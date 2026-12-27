import { copyFileSync, mkdirSync } from "node:fs";
import { build } from "esbuild";

mkdirSync("assets/fonts", { recursive: true });
copyFileSync("node_modules/gsap/dist/gsap.min.js", "assets/gsap.min.js");
copyFileSync(
  "node_modules/vazirmatn/fonts/webfonts/Vazirmatn[wght].woff2",
  "assets/fonts/Vazirmatn.woff2",
);
// three.js stays a separate library file, mapped by the import map in index.html.
mkdirSync("assets/vendor", { recursive: true });
for (const file of ["three.module.js", "three.core.js"]) {
  copyFileSync(`node_modules/three/build/${file}`, `assets/vendor/${file}`);
}
await build({
  entryPoints: ["src/scene.js"],
  bundle: true,
  format: "esm",
  external: ["three"],
  outfile: "assets/scene.js",
});
