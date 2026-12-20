import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) return json({ error: "Party enquiry service is not configured" }, 503);
    const p = await req.json();
    const name = String(p.guest_name ?? "").trim(), phone = String(p.guest_phone ?? "").trim();
    const date = String(p.requested_date ?? ""), count = Number(p.child_count);
    if (name.length < 2 || name.length > 120 || phone.length < 7 || phone.length > 30) return json({ error: "Valid name and mobile are required" }, 400);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < new Date().toISOString().slice(0, 10)) return json({ error: "Choose a future date" }, 400);
    if (!Number.isInteger(count) || count < 5 || count > 50) return json({ error: "Party size must be between 5 and 50 children" }, 400);
    let customerId: string | null = null;
    const bearer = req.headers.get("Authorization") || "";
    if (bearer.startsWith("Bearer ")) {
      const auth = createClient(url, Deno.env.get("SUPABASE_ANON_KEY") ?? "", { global: { headers: { Authorization: bearer } } });
      const { data } = await auth.auth.getUser(); customerId = data.user?.id ?? null;
    }
    const db = createClient(url, key);
    const { data, error } = await db.from("party_requests").insert({ customer_id: customerId, guest_name: name, guest_phone: phone, guest_email: typeof p.guest_email === "string" ? p.guest_email.slice(0, 254) : null, requested_date: date, child_count: count, notes: typeof p.notes === "string" ? p.notes.slice(0, 1000) : "", estimated_total_sar: 299, status: "pending" }).select("reference,status,requested_date,estimated_total_sar").single();
    if (error) { console.error("party enquiry insert failed", error.message); return json({ error: "Unable to submit party request" }, 400); }
    return json({ request: data });
  } catch (e) { console.error("party-enquiry error", e); return json({ error: "Invalid request" }, 400); }
});
