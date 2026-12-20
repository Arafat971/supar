import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return json({ error: "Order service is not configured" }, 503);
    const payload = await req.json();
    const { guest_name, guest_phone, guest_email, delivery_address, items, idempotency_key } = payload;
    if (typeof guest_name !== "string" || guest_name.trim().length < 2 || guest_name.length > 120) return json({ error: "A valid name is required" }, 400);
    if (typeof guest_phone !== "string" || guest_phone.trim().length < 7 || guest_phone.length > 30) return json({ error: "A valid phone number is required" }, 400);
    if (guest_email && (typeof guest_email !== "string" || guest_email.length > 254)) return json({ error: "Invalid email" }, 400);
    if (!delivery_address || typeof delivery_address !== "object" || JSON.stringify(delivery_address).length > 2000) return json({ error: "A delivery address is required" }, 400);
    if (!Array.isArray(items) || items.length < 1 || items.length > 30) return json({ error: "Cart must contain 1–30 items" }, 400);
    const cleanItems = items.map((item: Record<string, unknown>) => ({
      product_id: item.product_id ? String(item.product_id) : null,
      menu_item_id: item.menu_item_id ? String(item.menu_item_id) : null,
      variant_id: item.variant_id ? String(item.variant_id) : null,
      quantity: Number(item.quantity),
    }));
    if (cleanItems.some((i) => Number(Boolean(i.product_id)) + Number(Boolean(i.menu_item_id)) !== 1 || !/^[0-9a-f-]{36}$/i.test(i.product_id || i.menu_item_id || "") || !Number.isInteger(i.quantity) || i.quantity < 1 || i.quantity > 50)) {
      return json({ error: "Invalid cart item" }, 400);
    }
    const bearer = req.headers.get("Authorization") || "";
    let customerId: string | null = null;
    if (bearer.startsWith("Bearer ")) {
      const authClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY") ?? "", { global: { headers: { Authorization: bearer } } });
      const { data } = await authClient.auth.getUser();
      customerId = data.user?.id ?? null;
    }
    const admin = createClient(url, serviceKey);
    const { data, error } = await admin.rpc("create_order_secure", {
      p_customer_id: customerId,
      p_guest_name: guest_name.trim(),
      p_guest_phone: guest_phone.trim(),
      p_guest_email: guest_email?.trim() || null,
      p_delivery_address: delivery_address,
      p_items: cleanItems,
      p_coupon_code: typeof payload.coupon_code === "string" ? payload.coupon_code.slice(0, 64) : null,
      p_idempotency_key: typeof idempotency_key === "string" ? idempotency_key.slice(0, 100) : null,
    });
    if (error) {
      console.error("create_order_secure failed", error.message);
      return json({ error: error.message.includes("Insufficient stock") ? error.message : "Unable to place order" }, 400);
    }
    return json({ order: data });
  } catch (error) {
    console.error("create-order error", error);
    return json({ error: "Invalid request" }, 400);
  }
});
