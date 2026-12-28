// node cover.mjs [out.png]: a 1080x1920 cover from the film's own models (npm run build first).
// The profile grid shows only the middle 1080x1440, so the title stays inside y 270-1250.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname } from "node:path";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const out = process.argv[2] ?? "renders/cover.png";
const CUE = 79.35; // coils lit, field arrows gone
const VIEW = JSON.parse(process.env.VIEW ?? "[2.6,14.4,-14.6,0,17.35,0.6,32]");
const types = { ".html": "text/html", ".js": "text/javascript", ".woff2": "font/woff2", ".wav": "audio/wav" };
const server = createServer((req, res) => {
  try {
    const path = new URL(req.url, "http://x").pathname.slice(1) || "index.html";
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
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(() => window.__cover);
  await page.addStyleTag({ content: `
    #overlay, #labels, #slow, #waveName, #captionBox, #fade { display: none; }
    #shade { position: absolute; inset: 0; background: radial-gradient(circle at 540px 1320px, rgba(255,170,70,.1) 120px, rgba(255,170,70,0) 520px), linear-gradient(#071827 12%, rgba(7,24,39,.82) 34%, rgba(7,24,39,0) 47%, rgba(7,24,39,0) 74%, rgba(7,24,39,.85)); }
    #title { position: absolute; left: 70px; right: 70px; top: 278px; direction: rtl; text-align: center; color: #fff; }
    #title b { display: block; font-size: 168px; font-weight: 900; line-height: 1.22; letter-spacing: 0; }
    #title i { font-style: normal; color: #ffb54d; }
    #title span { display: block; margin-top: 26px; font-size: 54px; font-weight: 600; color: #cfe2e8; }` });
  await page.evaluate(() => {
    document.getElementById("root").insertAdjacentHTML("beforeend",
      `<div id="shade"></div><div id="title"><b>باد چطور<br><i>برق</i> می‌شه؟</b><span>از پره‌های وسط دریا تا چراغ خونه</span></div>`);
  });
  await page.evaluate(([cue, view]) => window.__cover(cue, view), [CUE, VIEW]);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: out });
} finally {
  await browser.close();
  server.close();
}
