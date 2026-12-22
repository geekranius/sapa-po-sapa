// Ikone i znak iz tools/brand/mark.mjs → public/icons/*.svg (i PNG uz --png, treba Playwright/Chrome).
// Pokretanje: node tools/brand/build.mjs --png   (u oblaku ili CI-ju; ne na radnom Windows računalu)
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { mark, lockup, N, C, W } from "./mark.mjs";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../.."), out = f => path.join(root, "public/icons", f);
const dark = () => mark({ink: W, hi: N});
const fit = (inner, sc) => `<g transform="translate(60 60) scale(${sc}) translate(-60 -60)">${inner}</g>`;
const files = {
  "mark.svg": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">${dark()}</svg>`,
  "mark-light.svg": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">${mark()}</svg>`,
  "icon.svg": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="26" fill="${N}"/>${fit(dark(), .82)}</svg>`,
  "maskable.svg": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="${N}"/>${fit(dark(), .62)}</svg>`,
  "logo-hr.svg": lockup("Šapa po šapa", {w: 580}).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" '),
  "logo-en.svg": lockup("Paw to Paw", {w: 500}).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ')
};
for (const [f, s] of Object.entries(files)) fs.writeFileSync(out(f), s.replace(/><\/(ellipse|circle|path|rect)>/g, "/>") + "\n");
if (process.argv.includes("--png")) {
  const { chromium } = await import("playwright");
  const b = await chromium.launch(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {});
  const shot = async (svgFile, png, size) => { const pg = await b.newPage({viewport: {width: size, height: size}});
    await pg.setContent(`<html><body style="margin:0;background:transparent">${fs.readFileSync(out(svgFile), "utf8").replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`);
    await pg.screenshot({path: out(png), omitBackground: true, clip: {x: 0, y: 0, width: size, height: size}}); await pg.close(); };
  await shot("icon.svg", "icon-192.png", 192); await shot("icon.svg", "icon-512.png", 512); await shot("maskable.svg", "maskable-512.png", 512);
  await shot("maskable.svg", "google-120.png", 120);
  await b.close();
}
console.log("ikone:", Object.keys(files).join(", "));
