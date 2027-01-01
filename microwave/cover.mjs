// node cover.mjs [out.png]: the 1080x1920 Instagram cover (window.__cover in src/scene.js).
// Run npm run build first.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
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
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  page.on("pageerror", (e) => console.error(e.message));
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && console.error(m.text().slice(0, 900)));
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await page.evaluate(() => window.__hf.buildReady.scene);
  const view = process.argv[3] ? JSON.parse(process.argv[3]) : undefined; // camera, see window.__cover
  await page.evaluate((view) => {
    window.__cover(view);
    document.getElementById("view").style.filter = "saturate(1.08) contrast(1.08) brightness(1.04)";
    const el = document.createElement("div");
    const tag = (text, x, y, color) => `<div style="position:absolute;left:${x}px;top:${y}px;transform:translate(-50%,-50%);font-weight:900;font-size:78px;line-height:1;padding:20px 40px 26px;border-radius:26px;color:#fff;background:${color};box-shadow:0 10px 40px rgba(2,8,20,.55)">${text}</div>`;
    el.innerHTML = `<div style="position:absolute;inset:0;background:linear-gradient(rgba(5,16,36,.82),rgba(5,16,36,.62) 28%,rgba(5,16,36,0) 42%),linear-gradient(0deg,rgba(4,10,23,.55),rgba(4,10,23,0) 20%)"></div>
      <div style="position:absolute;left:0;width:1080px;top:284px;direction:rtl;text-align:center;font-weight:900;color:#fff;text-shadow:0 3px 10px rgba(2,8,20,.75),0 6px 44px rgba(2,8,20,.8)">
        <div style="font-size:150px;line-height:1.3">کجای <span style="color:#ffb54d">مایکروویو</span></div>
        <div style="font-size:134px;line-height:1.3">زودتر گرم می‌شه؟</div></div>
      ${tag("داغ", 200, 1510, "#e8340f")}${tag("سرد", 880, 1510, "#1c63dd")}`;
    document.getElementById("root").append(el);
  }, view);
  await page.screenshot({ path: process.argv[2] ?? "renders/cover.png" });
} finally { await browser.close(); server.close(); }
