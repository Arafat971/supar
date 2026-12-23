# FAST EMAIL

অস্থায়ী (temporary) ইমেইলের ওয়েবসাইট। ইংরেজি আর বাংলা দুই ভাষায় চলে। কোনো build বা server code নেই, শুধু static ফাইল।

## নিজের কম্পিউটারে চালানো

```bash
cd fast-email
python3 -m http.server 4173
```

তারপর `http://localhost:4173` খুলুন।

## প্রকাশ করা

Vercel-এর ফ্রি (Hobby) plan-এ আলাদা `fast-email-inbox` project হিসেবে চলে। **Root Directory** হলো `fast-email`, কোনো build command নেই। FUN PLACE-এর project এর সাথে যুক্ত নয়।

Hobby plan শুধু অবাণিজ্যিক ব্যবহারের জন্য। বিজ্ঞাপন বা paid plan যোগ করতে হলে Vercel-এর paid plan লাগবে।

## ইমেইল কোথা থেকে আসে

Browser সরাসরি দুটি বিনামূল্যের public mail service-এ যুক্ত হয়:

| Service | Domain | ইমেইল থাকে | Password | Attachment |
|---|---|---|---|---|
| Guerrilla Mail (মূল) | `guerrillamailblock.com`, `sharklasers.com`, `grr.la`, `pokemail.net`, `spam4.me`, `guerrillamail.com` (একই নামের inbox একটাই) | ১ ঘণ্টা | নেই | শুধু নাম |
| Mail.gw (বাড়তি) | নিজস্ব তালিকা | সর্বোচ্চ ৭ দিন | আছে | download হয় |

Mail.gw চালু না থাকলে তার domain তালিকায় দেখা যায় না। Guerrilla Mail বন্ধ থাকলে site নিজে থেকে Mail.gw ব্যবহার করে।

Mail.gw শুধু তাদের API দিয়ে বানানো app থেকে টাকা আয় করতে নিষেধ করে। বিজ্ঞাপন বা paid plan যোগ করার আগে দুই service-এর শর্ত পড়ে নিন। নিজের domain আর mail server থাকলে `js/mail.js`-এ নতুন provider যোগ করা যায়।

## ফাইল

- `js/mail.js`: ঠিকানা বানানো, inbox আর ইমেইল পড়া
- `js/gmail.js`: নিজের Gmail ঠিকানার ডট আর `+` দেওয়া রূপ বানানো
- `js/safe-html.js`: ইমেইলের ক্ষতিকর কোড আর tracking ছবি আটকানো
- `js/app.js`: পাতা, বাটন আর dialog
- `js/i18n.js`, `js/content.js`: দুই ভাষার সব লেখা
- `js/store.js`: এই browser-এ সেভ রাখা তথ্য

## ব্যবহৃত open source

DejaVu Sans Mono (Bitstream Vera licence), Montserrat ও Hind Siliguri (SIL OFL), Lucide icons (ISC), qrcode-generator (MIT)।
