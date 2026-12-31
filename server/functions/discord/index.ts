// Links a Discord account. Discord itself says who the person is, so nobody can claim someone else's name.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
const say = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
Deno.serve(async (req: Request) => {
  const app = Deno.env.get("DISCORD_CLIENT_ID"); if (!app) return say(503, { error: "NOT_READY" }); if (req.method !== "POST") return say(405, { error: "NOT_ALLOWED" });
  try {
    const raw = await req.text(); if (raw.length > 2000) return say(413, { error: "LENGTH" }); const { token } = JSON.parse(raw); if (typeof token !== "string" || !/^[\w.-]{10,200}$/.test(token)) return say(400, { error: "NOT_ALLOWED" });
    const url = Deno.env.get("SUPABASE_URL")!, asPerson = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false }, global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
    const { data: me, error } = await asPerson.rpc("who_am_i"); if (error || !me) return say(401, { error: "NOT_ALLOWED" });
    const r = await fetch("https://discord.com/api/v10/oauth2/@me", { headers: { Authorization: "Bearer " + token }, signal: AbortSignal.timeout(8000) }); if (!r.ok) return say(400, { error: "NOT_ALLOWED" }); const d = await r.json();
    // A pass made for some other app is refused.
    if (d?.application?.id !== app || !/^\d{15,22}$/.test(d?.user?.id || "")) return say(400, { error: "NOT_ALLOWED" });
    const name = String(d.user.username || "").slice(0, 40), db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } }), { error: e2 } = await db.rpc("link_discord", { p_user: me, p_id: d.user.id, p_name: name });
    if (e2) return say(400, { error: /DISCORD_TAKEN/.test(e2.message) ? "DISCORD_TAKEN" : "TRY_AGAIN" }); return say(200, { name });
  } catch { return say(400, { error: "TRY_AGAIN" }); }
});
