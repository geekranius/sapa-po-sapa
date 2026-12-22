// POST /api/google/refresh {refresh_token} — novi pristupni token bez ponovne prijave.
// Tko se osvježava, već je bio prijavljen: zadržava mjesto u zatvorenoj beti (vidi /api/beta).
import { remember, idClaims } from "../beta.js";
import { seen } from "../users.js";
export async function onRequestPost({ request, env }) {
  if (!env.GOOGLE_CLIENT_SECRET) return Response.json({ error: "server_auth_disabled" }, { status: 501 });
  const { refresh_token } = await request.json().catch(() => ({}));
  if (!refresh_token) return Response.json({ error: "missing_refresh_token" }, { status: 400 });
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ refresh_token, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, grant_type: "refresh_token" })
  });
  const text = await r.text();
  if (r.ok) { try { const j = JSON.parse(text); if (j.id_token) { const c = idClaims(j.id_token); await remember(env, c); await seen(env, c); } } catch (e) {} }
  return new Response(text, { status: r.status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
}
