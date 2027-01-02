// node stills.mjs out-dir 5 20 45 ...: stills at the given film times. Run npm run build first.
import { createServer } from "node:http";
import { readFileSync, mkdirSync } from "node:fs";
import { extname } from "node:path";
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
const { chromium } = createRequire(`${execSync("npm root -g").toString().trim()}/x.js`)("playwright");
const types = { ".css": "text/css", ".html": "text/html", ".js": "text/javascript", ".woff2": "font/woff2" };
const server = createServer((req, res) => {
  try {
    const path = new URL(req.url, "http://x").pathname.slice(1);
    if (path.includes("..")) throw 0;
    res.setHeader("content-type", types[extname(path)] ?? "application/octet-stream");
    res.end(readFileSync(path));
  } catch { res.writeHead(404).end(); }
}).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const [out, ...times] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  page.on("pageerror", (e) => { console.error(e.stack); process.exit(1); });
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && console.error(m.text().slice(0, 900)));
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await page.evaluate(() => window.__hf.buildReady.scene);
  for (const t of times) {
    const ms = await page.evaluate((t) => { const a = performance.now(); window.__renderAt(t); const g = document.getElementById('view').getContext('webgl2'); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); return performance.now() - a; }, Number(t));
    await page.screenshot({ path: `${out}/${String(t).padStart(5, "0")}.png` });
    console.log(t, Math.round(ms), "ms");
  }
} finally { await browser.close(); server.close(); }
