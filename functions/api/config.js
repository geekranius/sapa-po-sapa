// GET /api/config — javne postavke za preglednik (ništa od ovoga nije tajna)
export async function onRequestGet({ env }) {
  return Response.json({
    googleClientId: env.GOOGLE_CLIENT_ID || "",
    serverAuth: !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    googleApiKey: env.GOOGLE_API_KEY || "",
    googleAppId: env.GOOGLE_APP_ID || "",
    hub: !!env.DB,
    freeAi: !!(env.AI && env.DB && env.AI_OFF !== "1")   // besplatni AI pratitelja (functions/api/companion.js)
  }, { headers: { "cache-control": "no-store" } });
}
