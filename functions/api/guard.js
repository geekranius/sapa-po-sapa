// Zajednicka zastita API ruta (Cloudflare Workers, D1): ogranicenje brzine zahtjeva, sigurna usporedba kljuceva i provjera porijekla.
export const RL_TABLE = `CREATE TABLE IF NOT EXISTS rl(k TEXT PRIMARY KEY, n INTEGER, exp INTEGER)`;
const enc = new TextEncoder();
export const sha256hex = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(String(s))))].map(b => b.toString(16).padStart(2, "0")).join("");
/* Usporedba tajnih vrijednosti bez ranog izlaska na prvoj razlici. */
export function safeEqual(a, b) {
  const x = String(a ?? ""), y = String(b ?? "");
  let d = x.length ^ y.length;
  const n = Math.max(x.length, y.length, 1);
  for (let i = 0; i < n; i++) d |= (x.charCodeAt(i % (x.length || 1)) || 0) ^ (y.charCodeAt(i % (y.length || 1)) || 0);
  return d === 0;
}
/* Fiksni prozor u D1: vraca true dok je broj zahtjeva za kljuc unutar granice. Kljuc je hashirani IP/token. */
export async function rate(db, key, max, winMs) {
  const now = Date.now(), exp = now + winMs;
  await db.prepare(`INSERT INTO rl(k, n, exp) VALUES(?, 1, ?) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN exp <= ? THEN 1 ELSE n + 1 END, exp = CASE WHEN exp <= ? THEN ? ELSE exp END`)
    .bind(key, exp, now, now, exp).run();
  const r = await db.prepare("SELECT n FROM rl WHERE k = ?").bind(key).first();
  return !r || r.n <= max;
}
export const clientIp = req => (req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || "0.0.0.0").trim();
export const rlKey = async (scope, id) => scope + ":" + (await sha256hex(id)).slice(0, 32);

/* Origin smije koristiti /api/proxy samo s vlastitih adresa aplikacije (i localhosta za razvoj). */
const APP_HOSTS = new Set(["paw-to-paw.com", "www.paw-to-paw.com", "paw-to-paw.geekranius.stream", "sapa-po-sapa.geekranius.stream"]);
export function appOrigin(req) {
  const o = req.headers.get("origin"); if (!o) return "";
  try {
    const u = new URL(o);
    if (u.protocol === "https:" && APP_HOSTS.has(u.hostname)) return u.origin;
    if ((u.protocol === "http:" || u.protocol === "https:") && (u.hostname === "localhost" || u.hostname === "127.0.0.1")) return u.origin;
  } catch (e) {}
  return "";
}
