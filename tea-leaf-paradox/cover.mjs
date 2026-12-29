// node cover.mjs [out.png]: the 1080x1920 Instagram cover (window.__cover in src/scene.js).
// Run npm run build first.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname } from "node:path";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const types = { ".html": "text/html", ".js": "text/javascript", ".woff2": "font/woff2", ".jpg": "image/jpeg" };
const server = createServer((req, res) => {
  try {
    const path = new URL(req.url, "http://x").pathname.slice(1);
    if (path.includes("..")) throw 0;
    res.setHeader("content-type", types[extname(path)] ?? "application/octet-stream");
    res.end(readFileSync(path));
  } catch { res.writeHead(404).end(); }
}).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  page.on("pageerror", (e) => console.error(e.message));
  page.on("console", (m) => m.type() === "error" && console.error(m.text()));
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await page.evaluate(() => window.__hf.buildReady.scene);
  await page.evaluate(() => {
    window.__cover();
    const el = document.createElement("div");
    el.innerHTML = `<div style="position:absolute;inset:0;background:linear-gradient(rgba(4,10,23,.75),rgba(4,10,23,0) 42%)"></div>
      <div style="position:absolute;left:0;width:1080px;top:285px;direction:rtl;text-align:center;line-height:1.3;text-shadow:0 6px 40px rgba(2,8,20,.8)">
        <div style="font-size:126px;font-weight:900;color:#fff">چرا تفاله‌ی چای</div>
        <div style="font-size:126px;font-weight:900;color:#fff"><span style="color:#ffb54d">وسط</span> جمع می‌شه؟</div></div>`;
    document.getElementById("root").append(el);
  });
  await page.screenshot({ path: process.argv[2] ?? "renders/cover.png" });
} finally {
  await browser.close();
  server.close();
}
