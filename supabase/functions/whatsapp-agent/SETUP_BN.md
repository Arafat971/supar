# FUN PLACE WhatsApp AI Agent — সেটআপ গাইড (বাংলা)

এই ফাংশনটি (`supabase/functions/whatsapp-agent/index.ts`) Meta WhatsApp Cloud API থেকে আসা মেসেজ গ্রহণ করে এবং আরবি, ইংরেজি ও বাংলায় উত্তর পাঠায়।

- **`GEMINI_API_KEY`** (বা `OPENAI_API_KEY`) দিলে AI স্বাভাবিকভাবে উত্তর দেবে।
- কোনো AI key না দিলেও **built-in fallback** চালু থাকবে (টিকেটের দাম, সময়, ঠিকানা, ম্যাপ লিংক)।

---

## ধাপ ১: Meta Developer অ্যাকাউন্ট ও WhatsApp API চালু করুন
1. [developers.facebook.com](https://developers.facebook.com)-এ Facebook অ্যাকাউন্ট দিয়ে লগইন করে **My Apps → Create App** করুন।
2. App type: **Other → Business** সিলেক্ট করুন।
3. App-এর ড্যাশবোর্ডে **WhatsApp → Set up** ক্লিক করুন।
4. **API Setup** পেজ থেকে কপি করে রাখুন:
   - **Temporary / Permanent Access Token** (`WHATSAPP_ACCESS_TOKEN`)
   - **Phone Number ID** (`WHATSAPP_PHONE_NUMBER_ID`)
5. পরে **`+966 53 587 8046`** নাম্বারটি যোগ করতে **Add phone number** অপশনে গিয়ে OTP দিয়ে ভেরিফাই করুন। (মনে রাখবেন: কোনো নাম্বার Cloud API-তে নিলে সেটি সাধারণ WhatsApp অ্যাপ থেকে লগআউট হয়ে যেতে পারে।)

## ধাপ ২: একটি AI API Key নিন (ফ্রি শুরু করতে পারেন)
- **Gemini (সুপারিশকৃত, ফ্রি টিয়ার আছে):** [aistudio.google.com/apikey](https://aistudio.google.com/apikey)-এ গিয়ে **Create API key** দিন।
- অথবা **OpenAI:** `platform.openai.com` থেকে `OPENAI_API_KEY` নিন।

## ধাপ ৩: Supabase-এ Secrets সেট করুন ও ফাংশন Deploy করুন
টার্মিনালে (বা Supabase Dashboard → Edge Functions → Secrets-এ) চালান:

```bash
supabase secrets set WHATSAPP_VERIFY_TOKEN="funplace-verify-2026"
supabase secrets set WHATSAPP_ACCESS_TOKEN="YOUR_META_ACCESS_TOKEN"
supabase secrets set WHATSAPP_PHONE_NUMBER_ID="YOUR_PHONE_NUMBER_ID"
supabase secrets set GEMINI_API_KEY="YOUR_GEMINI_API_KEY"

supabase functions deploy whatsapp-agent --no-verify-jwt
```

Deploy শেষ হলে আপনার **Webhook URL** হবে:
```
https://sedokatijghilxbimtyc.supabase.co/functions/v1/whatsapp-agent
```

## ধাপ ৪: Meta-তে Webhook যুক্ত করুন
1. Meta App Dashboard → **WhatsApp → Configuration → Webhook → Edit**।
2. **Callback URL:** উপরের Webhook URL দিন।
3. **Verify token:** `funplace-verify-2026` (আপনি যেটা সেট করেছেন)।
4. **Verify and Save** চাপুন।
5. এরপর **Webhook fields → Manage**-এ গিয়ে **`messages`** অপশনটি **Subscribe** করুন।

ব্যস! এবার টেস্ট নাম্বারে যেকোনো মেসেজ পাঠালেই বট সাথে সাথে রিপ্লাই দেবে।
