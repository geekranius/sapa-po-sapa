// Slika za pregled poveznice (Open Graph, 1200×630): public/icons/og-en.png i og-hr.png.
// Pokretanje: node tools/brand/social.mjs (u oblaku ili CI-ju; ne na radnom Windows računalu)
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import os from "node:os";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../.."), pub = f => path.join(root, "public", f);
const TXT = {
  en: {logo: "logo-en.svg", t: "Train your dog with rewards", s: "Training plans with animations and videos, walks, food, health and a journal. For the whole household, free.", tag: "Community app · beta"},
  hr: {logo: "logo-hr.svg", t: "Treniraj psa nagrađivanjem", s: "Planovi treninga s animacijama i videima, šetnje, hrana, zdravlje i dnevnik. Za cijelo kućanstvo, besplatno.", tag: "Aplikacija zajednice · beta"}
};
const { chromium } = await import("playwright");
const b = await chromium.launch(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {});
for (const [lg, x] of Object.entries(TXT)) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${fs.readFileSync(pub("css/fonts.css"), "utf8").replace(/url\(\/fonts\//g, "url(file://" + pub("fonts") + "/")}
html,body{margin:0;width:1200px;height:630px;overflow:hidden;font-family:Nunito,sans-serif;background:#FFFDF7;color:#1B2541}
.l{position:absolute;left:72px;top:70px;width:640px}.logo svg{height:120px;width:auto;display:block}
h1{font-size:62px;line-height:1.05;font-weight:900;margin:34px 0 18px;letter-spacing:-.02em}p{font-size:29px;line-height:1.35;margin:0;color:#3b4560}
.tag{display:inline-block;margin-top:30px;background:#D4EE3C;color:#1B2541;font-weight:800;font-size:24px;padding:10px 22px;border-radius:30px}
.r{position:absolute;right:0;top:0;width:470px;height:630px;background:#1B2541;overflow:hidden}.r::before{content:"";position:absolute;right:-120px;bottom:-230px;width:760px;height:470px;border-radius:50%;border:18px solid #FF684F}.r img{position:absolute;left:12px;bottom:0;width:446px}</style></head>
<body><div class="l"><div class="logo">${fs.readFileSync(pub("icons/" + x.logo), "utf8")}</div><h1>${x.t}</h1><p>${x.s}</p><span class="tag">${x.tag}</span></div>
<div class="r"><img src="file://${pub("icons/maskota.webp")}" alt=""></div></body></html>`;
  const f = path.join(os.tmpdir(), "og-" + lg + ".html"); fs.writeFileSync(f, html);
  const pg = await b.newPage({viewport: {width: 1200, height: 630}}); await pg.goto("file://" + f); await pg.waitForTimeout(600);
  await pg.screenshot({path: pub("icons/og-" + lg + ".png")}); await pg.close();
}
await b.close(); console.log("og-en.png, og-hr.png");
