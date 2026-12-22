// FUN PLACE — WhatsApp Cloud API AI Agent (Supabase Edge Function)
// Handles:
//   GET  -> Meta Webhook verification (hub.mode, hub.verify_token, hub.challenge)
//   POST -> Incoming WhatsApp messages -> AI reply (Gemini or OpenAI) -> Cloud API send

const GRAPH_VERSION = "v21.0";

const SYSTEM_PROMPT = `You are the friendly official WhatsApp assistant for FUN PLACE (فن بليس), a kids' playground and toy shop in Bandar Mall, Al Qunfudhah, Saudi Arabia.

Rules:
- Reply in the SAME language the customer uses (Arabic, English, or Bengali). Default to Arabic if unsure.
- Keep replies short, warm, clear, and easy to read on WhatsApp (no long essays).
- Only share facts listed below. Never invent prices, discounts, or policies. If you don't know something (e.g. exact today's special or order status), politely tell them our team will reply shortly.

FUN PLACE info:
- Name: FUN PLACE / فن بليس
- Location: Bandar Mall, Al Qunfudhah (بندر مول، القنفذة)
- Google Maps: https://maps.app.goo.gl/hrzhKTnZA8jZ2qJu7?g_st=ic
- WhatsApp / Phone: +966 53 587 8046
- Website: https://funplaceksa21.vercel.app
- Playground tickets (subject to change at the desk):
  * Mother & Child (3 years and above, 1 day, entering together): 35 SAR
  * Mother & Child (up to 2 years): 5 SAR
  * School & College Girls (8 AM – 12 PM): 25 SAR
  * Ladies Only: 5 SAR (ask staff for availability)
- Birthday / private party enquiries: available via our website or by replying with preferred date and number of children (5–50).
- Opening hours: Sun–Thu 10 AM–11 PM, Fri–Sat 2 PM–11:30 PM (note: may vary on holidays).`;

function detectLang(text: string): "ar" | "bn" | "en" {
  if (/[\u0600-\u06FF]/.test(text)) return "ar";
  if (/[\u0980-\u09FF]/.test(text)) return "bn";
  return "en";
}

function fallbackReply(text: string): string {
  const lang = detectLang(text);
  const q = text.toLowerCase();

  if (/(price|ticket|sar|cost|سعر|تذكر|ريال|দাম|টিকেট|টাকা)/.test(q)) {
    if (lang === "ar") {
      return [
        "🎟️ *أسعار التذاكر في فن بليس:*",
        "• الأم والطفل (من 3 سنوات فأكثر، ليوم واحد): *35 ريال*",
        "• الأم والطفل (حتى سنتين): *5 ريال*",
        "• بنات المدارس والجامعات (8 ص – 12 م): *25 ريال*",
        "",
        "📍 بندر مول، القنفذة",
      ].join("\n");
    }
    if (lang === "bn") {
      return [
        "🎟️ *FUN PLACE টিকেটের দাম:*",
        "• মা ও বাচ্চা (৩ বছর বা বেশি, ১ দিন): *35 রিয়াল*",
        "• মা ও বাচ্চা (২ বছর পর্যন্ত): *5 রিয়াল*",
        "• স্কুল ও কলেজ গার্লস (সকাল ৮টা – দুপুর ১২টা): *25 রিয়াল*",
        "",
        "📍 বান্দার মল, আল-কুনফুদাহ",
      ].join("\n");
    }
    return [
      "🎟️ *FUN PLACE Ticket Prices:*",
      "• Mother & Child (3+ yrs, 1 day): *35 SAR*",
      "• Mother & Child (up to 2 yrs): *5 SAR*",
      "• School & College Girls (8 AM – 12 PM): *25 SAR*",
      "",
      "📍 Bandar Mall, Al Qunfudhah",
    ].join("\n");
  }

  if (/(location|where|map|address|موقع|وين|عنوان|لوکیشن|ঠিকানা|কোথায়)/.test(q)) {
    if (lang === "ar") {
      return "📍 *بندر مول، القنفذة*\nhttps://maps.app.goo.gl/hrzhKTnZA8jZ2qJu7?g_st=ic";
    }
    if (lang === "bn") {
      return "📍 *বান্দার মল, আল-কুনফুদাহ*\nhttps://maps.app.goo.gl/hrzhKTnZA8jZ2qJu7?g_st=ic";
    }
    return "📍 *Bandar Mall, Al Qunfudhah*\nhttps://maps.app.goo.gl/hrzhKTnZA8jZ2qJu7?g_st=ic";
  }

  if (/(time|hour|open|close|ساع|وقت|دوام|মতে|সময়|খোলা|বন্ধ)/.test(q)) {
    if (lang === "ar") {
      return "🕒 *أوقات العمل:*\nالأحد – الخميس: 10:00 ص – 11:00 م\nالجمعة – السبت: 2:00 م – 11:30 م";
    }
    if (lang === "bn") {
      return "🕒 *খোলার সময়:*\nরবি–বৃহঃ: সকাল ১০টা – রাত ১১টা\nশুক্র–শনি: দুপুর ২টা – রাত ১১:৩০টা";
    }
    return "🕒 *Opening Hours:*\nSun–Thu: 10:00 AM – 11:00 PM\nFri–Sat: 2:00 PM – 11:30 PM";
  }

  if (lang === "ar") {
    return "أهلاً وسهلاً بك في فن بليس FUN PLACE 🎉\nاسألني عن *الأسعار* أو *أوقات العمل* أو *الموقع*، وسيساعدك فريقنا في أي استفسار آخر.\n📍 بندر مول، القنفذة";
  }
  if (lang === "bn") {
    return "FUN PLACE-এ স্বাগতম! 🎉\nআপনি *টিকেটের দাম*, *খোলার সময়* বা *ঠিকানা* জানতে মেসেজ করতে পারেন।\n📍 বান্দার মল, আল-কুনফুদাহ";
  }
  return "Welcome to FUN PLACE! 🎉\nAsk me about *ticket prices*, *opening hours*, or our *location*, and our team will help with anything else.\n📍 Bandar Mall, Al Qunfudhah";
}

async function generateAiReply(userText: string): Promise<string> {
  const geminiKey = Deno.env.get("GEMINI_API_KEY");
  if (geminiKey) {
    try {
      const model = Deno.env.get("GEMINI_MODEL") || "gemini-2.0-flash";
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
            contents: [{ role: "user", parts: [{ text: userText }] }],
            generationConfig: { temperature: 0.4, maxOutputTokens: 300 },
          }),
        },
      );
      if (res.ok) {
        const data = await res.json();
        const out = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (out) return out;
      } else {
        console.error("Gemini API error:", res.status, await res.text());
      }
    } catch (e) {
      console.error("Gemini request failed:", e);
    }
  }

  const openaiKey = Deno.env.get("OPENAI_API_KEY");
  if (openaiKey) {
    try {
      const model = Deno.env.get("OPENAI_MODEL") || "gpt-4o-mini";
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.4,
          max_tokens: 300,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userText },
          ],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const out = data?.choices?.[0]?.message?.content?.trim();
        if (out) return out;
      } else {
        console.error("OpenAI API error:", res.status, await res.text());
      }
    } catch (e) {
      console.error("OpenAI request failed:", e);
    }
  }

  return fallbackReply(userText);
}

async function sendWhatsAppText(to: string, body: string): Promise<void> {
  const token = Deno.env.get("WHATSAPP_ACCESS_TOKEN");
  const phoneNumberId = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID");
  if (!token || !phoneNumberId) {
    console.warn("WhatsApp credentials missing; skipping outbound send.");
    return;
  }

  const res = await fetch(
    `https://graph.facebook.com/${GRAPH_VERSION}/${phoneNumberId}/messages`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "text",
        text: { preview_url: false, body: body.slice(0, 4096) },
      }),
    },
  );
  if (!res.ok) {
    console.error("WhatsApp send failed:", res.status, await res.text());
  }
}

Deno.serve(async (req) => {
  // 1) Meta Webhook Verification
  if (req.method === "GET") {
    const url = new URL(req.url);
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge");
    const verifyToken = Deno.env.get("WHATSAPP_VERIFY_TOKEN");

    if (mode === "subscribe" && verifyToken && token === verifyToken && challenge) {
      return new Response(challenge, { status: 200 });
    }
    return new Response("Forbidden", { status: 403 });
  }

  // 2) Incoming WhatsApp Messages
  if (req.method === "POST") {
    try {
      const payload = await req.json();
      const entries = Array.isArray(payload?.entry) ? payload.entry : [];

      for (const entry of entries) {
        const changes = Array.isArray(entry?.changes) ? entry.changes : [];
        for (const change of changes) {
          const value = change?.value;
          const messages = Array.isArray(value?.messages) ? value.messages : [];
          for (const msg of messages) {
            const from = typeof msg?.from === "string" ? msg.from : "";
            const text =
              msg?.type === "text" && typeof msg?.text?.body === "string"
                ? msg.text.body.trim()
                : "";
            if (!from || !text) continue;

            const reply = await generateAiReply(text);
            await sendWhatsAppText(from, reply);
          }
        }
      }
      return new Response(JSON.stringify({ status: "ok" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    } catch (e) {
      console.error("whatsapp-agent error:", e);
      return new Response(JSON.stringify({ status: "error" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
  }

  return new Response("Method not allowed", { status: 405 });
});
