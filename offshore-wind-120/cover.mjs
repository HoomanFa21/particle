// node cover.mjs [out.png]: the 1080x1920 Instagram cover (src/cover.js, src/cover.html).
// Run npm run build first.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname } from "node:path";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const types = { ".html": "text/html", ".js": "text/javascript", ".woff2": "font/woff2" };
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
  await page.goto(`http://127.0.0.1:${server.address().port}/src/cover.html`);
  await page.waitForFunction(() => window.__ready);
  await page.screenshot({ path: process.argv[2] ?? "renders/cover.png" });
} finally {
  await browser.close();
  server.close();
}
