import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), anon = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    if (!url || !service) return json({ error: "Verification is not configured" }, 503);
    const bearer = req.headers.get("Authorization") || "";
    if (!bearer.startsWith("Bearer ")) return json({ error: "Staff authentication required" }, 401);
    const auth = createClient(url, anon, { global: { headers: { Authorization: bearer } } });
    const { data: authData } = await auth.auth.getUser();
    if (!authData.user) return json({ error: "Staff authentication required" }, 401);
    const db = createClient(url, service);
    const { data: profile } = await db.from("profiles").select("role").eq("id", authData.user.id).single();
    if (!profile || !["admin", "manager", "staff"].includes(profile.role)) return json({ error: "Staff access required" }, 403);
    const { reference, qr_payload } = await req.json();
    const ref = String(reference ?? "").trim(), payload = String(qr_payload ?? "");
    const parts = payload.split("|");
    const token = parts.length === 3 && parts[0] === "FUNPLACE" && parts[1] === ref ? parts[2] : "";
    if (!/^BK-[A-Z0-9]{6,12}$/i.test(ref) || !/^[a-f0-9]{48}$/i.test(token)) return json({ error: "Invalid QR payload" }, 400);
    const hashBytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
    const hash = [...new Uint8Array(hashBytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
    const { data: booking } = await db.from("bookings").select("id,reference,status,guest_name,child_count,adult_count,total_sar,session_id,checked_in_at").eq("reference", ref).eq("qr_token_hash", hash).maybeSingle();
    if (!booking) return json({ valid: false, error: "Ticket not found or QR is invalid" }, 404);
    if (booking.status === "cancelled") return json({ valid: false, error: "This booking was cancelled" }, 409);
    if (booking.checked_in_at) return json({ valid: false, error: "This ticket has already been checked in" }, 409);
    const { data: checkedIn, error: checkError } = await db.from("bookings").update({ checked_in_at: new Date().toISOString() }).eq("id", booking.id).is("checked_in_at", null).select("reference,guest_name,child_count,adult_count,total_sar,checked_in_at").maybeSingle();
    if (checkError || !checkedIn) return json({ valid: false, error: "Ticket already used or could not be checked in" }, 409);
    return json({ valid: true, booking: checkedIn });
  } catch (e) { console.error("verify-booking error", e); return json({ error: "Verification failed" }, 400); }
});
