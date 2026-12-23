# FAST EMAIL

অস্থায়ী (temporary) ইমেইলের ওয়েবসাইট। ইংরেজি আর বাংলা দুই ভাষায় চলে। পাতাগুলো static ফাইল। শুধু নতুন Gmail ঠিকানার জন্য ছোট একটি server function আছে (`api/gmail.js`)।

## নিজের কম্পিউটারে চালানো

```bash
cd fast-email
python3 -m http.server 4173
```

তারপর `http://localhost:4173` খুলুন। এভাবে চালালে নতুন Gmail ঠিকানার বাটন আসে না, বাকি সব চলে।

Server function-এর পরীক্ষা: `npm install`, তারপর `npm test`।

## প্রকাশ করা

Vercel-এর ফ্রি (Hobby) plan-এ আলাদা `fast-email-inbox` project হিসেবে চলে। **Root Directory** হলো `fast-email`, বাকি settings `vercel.json`-এ। FUN PLACE-এর project এর সাথে যুক্ত নয়।

Hobby plan শুধু অবাণিজ্যিক ব্যবহারের জন্য। বিজ্ঞাপন বা paid plan যোগ করতে হলে Vercel-এর paid plan লাগবে।

## ইমেইল কোথা থেকে আসে

Browser সরাসরি দুটি বিনামূল্যের public mail service-এ যুক্ত হয়:

| Service | Domain | ইমেইল থাকে | Password | Attachment |
|---|---|---|---|---|
| Guerrilla Mail (মূল) | `guerrillamailblock.com`, `sharklasers.com`, `grr.la`, `pokemail.net`, `spam4.me`, `guerrillamail.com` (একই নামের inbox একটাই) | ১ ঘণ্টা | নেই | শুধু নাম |
| Mail.gw (বাড়তি) | নিজস্ব তালিকা | সর্বোচ্চ ৭ দিন | আছে | download হয় |

Mail.gw চালু না থাকলে তার domain তালিকায় দেখা যায় না। Guerrilla Mail বন্ধ থাকলে site নিজে থেকে Mail.gw ব্যবহার করে।

Mail.gw শুধু তাদের API দিয়ে বানানো app থেকে টাকা আয় করতে নিষেধ করে। বিজ্ঞাপন বা paid plan যোগ করার আগে দুই service-এর শর্ত পড়ে নিন। নিজের domain আর mail server থাকলে `js/mail.js`-এ নতুন provider যোগ করা যায়।

## নতুন Gmail ঠিকানা চালু করা

সব ঠিকানা আলাদা একটি Gmail-এর রূপ, যেমন `fast.mailbox26@gmail.com`। প্রত্যেকে শুধু নিজের ঠিকানার ইমেইল দেখে।

1. শুধু এই কাজের জন্য একটি Gmail খুলুন। নিজের আসল Gmail দেবেন না। নাম ১২ অক্ষর বা বেশি হলে বেশি ঠিকানা বানানো যায়।
2. সেই Gmail-এ 2-Step Verification চালু করে https://myaccount.google.com/apppasswords থেকে App password নিন।
3. Vercel-এর `fast-email-inbox` project-এ Settings → Environment Variables-এ Production-এর জন্য দিন:
   - `GMAIL_USER`: পুরো Gmail ঠিকানা
   - `GMAIL_APP_PASSWORD`: ১৬ অক্ষরের App password
4. আবার deploy করুন। `/api/gmail` খুললে `{"status":"ready"}` দেখাবে। `setup` মানে মান দেওয়া হয়নি, `no-address` মানে Gmail ঠিকানা পাওয়া যায়নি, `no-password` মানে ১৬ অক্ষরের App password পাওয়া যায়নি, `login` মানে Google password নেয়নি।

ঠিকানা ২৪ ঘণ্টা চলে, আর একই ঠিকানা দুই সপ্তাহের মধ্যে আর কাউকে দেওয়া হয় না। হিসাবটা ওই Gmail-এর `FAST EMAIL addresses` label-এ থাকে, সেটি মুছবেন না। এক IP থেকে ঘণ্টায় ২০টির বেশি ঠিকানা বানানো যায় না। Google-এর নিজের পাঠানো ইমেইল কাউকে দেখানো হয় না, কারণ সেগুলো মেইলবক্সের নিরাপত্তা নিয়ে হতে পারে।

## ফাইল

- `api/gmail.js`, `server/`: নতুন Gmail ঠিকানা দেওয়া আর সেগুলোর ইমেইল পড়া

- `js/mail.js`: ঠিকানা বানানো, inbox আর ইমেইল পড়া
- `js/gmail.js`: নিজের Gmail ঠিকানার ডট আর `+` দেওয়া রূপ বানানো
- `js/safe-html.js`: ইমেইলের ক্ষতিকর কোড আর tracking ছবি আটকানো
- `js/app.js`: পাতা, বাটন আর dialog
- `js/i18n.js`, `js/content.js`: দুই ভাষার সব লেখা
- `js/store.js`: এই browser-এ সেভ রাখা তথ্য

## ব্যবহৃত open source

DejaVu Sans Mono (Bitstream Vera licence), Montserrat ও Hind Siliguri (SIL OFL), Lucide icons (ISC), qrcode-generator (MIT), ImapFlow (MIT), PostalMime (MIT-0)।
