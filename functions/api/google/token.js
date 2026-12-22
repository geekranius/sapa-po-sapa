// POST /api/google/token {code, invite} — zamjena autorizacijskog koda za tokene (tajna ostaje na serveru).
// Zatvorena beta: račun bez mjesta ne dobiva tokene (vidi /api/beta), a dobiveni se odmah opozovu.
// Nakon uspješne prijave autor dobiva e-mail (ime i e-adresa samo uz pristanak za popis korisnika, vidi /api/users).
import { gate, idClaims } from "../beta.js";
import { noteSignIn } from "../users.js";
export async function onRequestPost({ request, env, ctx }) {
  if (!env.GOOGLE_CLIENT_SECRET) return Response.json({ error: "server_auth_disabled" }, { status: 501 });
  const { code, invite, uid, reg, lang, pwa } = await request.json().catch(() => ({}));
  if (!code) return Response.json({ error: "missing_code" }, { status: 400 });
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: "postmessage", grant_type: "authorization_code" })
  });
  const text = await r.text();
  if (r.ok) {
    let j = null; try { j = JSON.parse(text); } catch (e) {}
    const claims = j && j.id_token ? idClaims(j.id_token) : null;
    const g = claims ? await gate(env, claims, invite).catch(() => ({ ok: true })) : { ok: true };
    if (!g.ok) {
      const t = j.refresh_token || j.access_token;
      if (t) await fetch("https://oauth2.googleapis.com/revoke?token=" + encodeURIComponent(t), { method: "POST" }).catch(() => {});
      return Response.json({ error: g.error }, { status: 403, headers: { "cache-control": "no-store" } });
    }
    const note = noteSignIn(env, request, claims, { uid, reg: reg === true, lang, pwa, kind: g.kind, invite: g.kind === "invite" ? invite : "" }).catch(e => console.error("signin note", e.message));
    if (ctx && ctx.waitUntil) ctx.waitUntil(note); else await note;
  }
  return new Response(text, { status: r.status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
}
