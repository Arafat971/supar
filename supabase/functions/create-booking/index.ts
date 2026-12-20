import { createClient } from "npm:@supabase/supabase-js@2";
import QRCode from "npm:qrcode@1.5.4";
import { corsHeaders } from "../_shared/cors.ts";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL"), serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return json({ error: "Booking service is not configured" }, 503);
    const p = await req.json();
    if (!/^[0-9a-f-]{36}$/i.test(String(p.session_id ?? ""))) return json({ error: "Choose an available session" }, 400);
    if (typeof p.guest_name !== "string" || p.guest_name.trim().length < 2 || p.guest_name.length > 120) return json({ error: "A valid name is required" }, 400);
    if (typeof p.guest_phone !== "string" || p.guest_phone.trim().length < 7 || p.guest_phone.length > 30) return json({ error: "A valid phone number is required" }, 400);
    const children = Number(p.child_count), adults = Number(p.adult_count);
    if (!Number.isInteger(children) || children < 0 || children > 20 || !Number.isInteger(adults) || adults < 0 || adults > 20 || children + adults < 1) return json({ error: "Invalid guest count" }, 400);
    const bearer = req.headers.get("Authorization") || "";
    let customerId: string | null = null;
    if (bearer.startsWith("Bearer ")) {
      const auth = createClient(url, Deno.env.get("SUPABASE_ANON_KEY") ?? "", { global: { headers: { Authorization: bearer } } });
      const { data } = await auth.auth.getUser(); customerId = data.user?.id ?? null;
    }
    const admin = createClient(url, serviceKey);
    const { data, error } = await admin.rpc("create_booking_secure", {
      p_customer_id: customerId, p_session_id: p.session_id,
      p_guest_name: p.guest_name.trim(), p_guest_phone: p.guest_phone.trim(),
      p_guest_email: typeof p.guest_email === "string" ? p.guest_email.slice(0, 254) : null,
      p_child_count: children, p_adult_count: adults,
      p_notes: typeof p.notes === "string" ? p.notes.slice(0, 1000) : null,
    });
    if (error) { console.error("create_booking_secure failed", error.message); return json({ error: "This session is full or unavailable. Please select another time." }, 409); }
    const qr_code_data_url = await QRCode.toDataURL(`FUNPLACE|${data.reference}|${data.qr_token}`, { errorCorrectionLevel: "M", width: 240, margin: 2 });
    return json({ booking: data, qr_code_data_url });
  } catch (error) { console.error("create-booking error", error); return json({ error: "Invalid request" }, 400); }
});
