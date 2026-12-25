/* Šifriranje uvida za veterinara: zajedničko aplikaciji (vetshare.js) i stranici koju veterinar otvara (vet-view.js). Zapis = 12 bajta IV + AES-GCM. */
export const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), c => c.charCodeAt(0));
export const rand = n => b64u(crypto.getRandomValues(new Uint8Array(n)));
const aes = (key, use) => crypto.subtle.importKey("raw", unb64u(key), "AES-GCM", false, [use]);
/* broj dijela je dio provjere, pa se dijelovi ne mogu zamijeniti */
const opt = (iv, n) => ({name: "AES-GCM", iv, additionalData: new Uint8Array([n])});
export async function seal(key, n, bytes) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt(opt(iv, n), await aes(key, "encrypt"), bytes)), out = new Uint8Array(12 + c.length); out.set(iv); out.set(c, 12); return out; }
export async function unseal(key, n, buf) { const b = new Uint8Array(buf); return new Uint8Array(await crypto.subtle.decrypt(opt(b.slice(0, 12), n), await aes(key, "decrypt"), b.slice(12))); }
