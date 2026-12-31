// Ko-fi calls this when someone pays. It checks Ko-fi's secret, then gives that email its supporter days.
// Only a fingerprint of the email is kept. Names, messages and amounts are never stored.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
const hash = async (s: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
const same = async (a: string, b: string) => { const [x, y] = await Promise.all([hash(a), hash(b)]); let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]; return d === 0; };
// A pasted secret can pick up spaces, line breaks or quotes at its ends.
const tidy = (s: string) => s.replace(/^[\s"'\u200b\ufeff]+|[\s"'\u200b\ufeff]+$/g, "");
const shape = (s: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s) ? "token-shaped" : /^https?:/i.test(s) ? "a link" : "something else";
const say = (status: number, text: string) => new Response(text, { status });
Deno.serve(async (req: Request) => {
  const secret = tidy(Deno.env.get("KOFI_TOKEN") || ""); if (!secret) return say(503, "Not set up yet"); if (req.method !== "POST") return say(405, "No");
  if (Number(req.headers.get("content-length") || 0) > 20000) return say(413, "Too big");
  try {
    const raw = await req.text(); if (raw.length > 20000) return say(413, "Too big");
    const d = JSON.parse(new URLSearchParams(raw).get("data") || "null"); if (!d || typeof d.verification_token !== "string") { console.warn("refused: no token in the message"); return say(401, "No"); }
    if (!(await same(tidy(d.verification_token), secret))) { console.warn(`refused: tokens differ. Saved one is ${shape(secret)}, the one sent is ${shape(tidy(d.verification_token))}`); return say(401, "No"); }
    const mail = String(d.email || "").trim().toLowerCase(), id = String(d.kofi_transaction_id || d.message_id || ""), amount = Number(d.amount) || 0; if (!mail.includes("@") || id.length < 8 || id.length > 80 || amount <= 0) return say(200, "Nothing to do");
    // A monthly supporter gets 35 days, so a payment that is a little late does not switch anything off. A tip gets 31 days for every 3 given.
    const known = ["USD", "EUR", "GBP", "CAD", "AUD"].includes(String(d.currency)), days = d.is_subscription_payment ? 35 : known ? Math.min(372, Math.floor(amount / 3) * 31) : 31; if (days < 1) return say(200, "Thank you");
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const { error } = await db.rpc("kofi_paid", { p_mail: [...(await hash(mail))].map((b) => b.toString(16).padStart(2, "0")).join(""), p_days: days, p_txn: id }); if (error) { console.error("kofi_paid failed", error.code); return say(500, "Try again"); } return say(200, "Thank you");
  } catch { return say(400, "Unreadable"); }
});
