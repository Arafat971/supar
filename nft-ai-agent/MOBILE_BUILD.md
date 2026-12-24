# NFT AI AGENT — Android & iOS build guide

The mobile app lives in `mobile/` and is an **Expo React Native** application that
shares the **same Supabase backend and user accounts** as the web app in this
directory. The website keeps working — nothing about it changed.

> **Honest status:** the mobile app is a complete, reviewed *source scaffold*
> (navigation, auth, dashboard, chat, creator, research, profile). It has **not**
> been compiled or run on a device/simulator in this workspace (no Android SDK,
> Xcode or Expo runtime available here), and it is **not published** to the Play
> Store or App Store. Follow the steps below to build and publish it yourself.

## 1. Prerequisites

- Node.js 18+ and `npm i -g expo-cli` (or use `npx expo`)
- For Android: Android Studio (SDK 34+) or a physical device with Expo Go
- For iOS: macOS with Xcode 15+ (physical device or simulator)
- An Expo account (`npx expo login`) and EAS CLI: `npm i -g eas-cli`

## 2. Configure the backend

Create `mobile/.env` (never commit it):

```
EXPO_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_KEY
```

Apply `../supabase/schema.sql` to the same Supabase project used by the web app,
then deploy the edge functions:

```bash
supabase link --project-ref YOUR_PROJECT_REF
supabase secrets set AI_API_KEY=...        # server-side only
supabase functions deploy ai-chat
supabase functions deploy generate-artwork
```

## 3. Run in development

```bash
cd nft-ai-agent/mobile
npm install
npx expo start
```

- Scan the QR code with **Expo Go** (Android/iOS), or
- press `a` for an Android emulator / `i` for an iOS simulator.

## 4. Android build (APK / AAB)

```bash
npm install -g eas-cli
eas login
eas build:configure            # creates eas.json, sets projectId in app.json
eas build --platform android --profile preview    # APK for testing
eas build --platform android --profile production # AAB for Play Store
```

Play Store checklist:

1. Create a developer account ($25 one-time fee).
2. Upload the AAB, complete the Data Safety form (declare: email, app activity;
   no financial data, no location).
3. Provide the privacy policy URL (see `PRODUCTION_REVIEW.md` § Production
   Preparation) and content-rating questionnaire.
4. Start with an internal/closed track, then promote to production.

## 5. iOS build (TestFlight / App Store)

```bash
eas build --platform ios --profile production
eas submit --platform ios       # uploads via EAS (needs App Store Connect API key)
```

App Store checklist:

1. Apple Developer Program membership ($99/year).
2. Bundle id is configured as `com.nftaiagent.app` in `app.json`.
3. Privacy "Nutrition Labels": Email Address, App Interactions — no
   health/financial/location data is collected.
4. Provide the privacy policy URL and screenshots (6.7" + 5.5").
5. Submit for review; distribute internally via TestFlight first.

## 6. Version management

- App version / build number: `expo.version` and `android.versionCode` /
  `ios.buildNumber` in `app.json` (currently `0.1.0`).
- Bump with: `npx expo version 0.2.0` or edit `app.json`, then `eas build`.

## 7. Notifications

`expo-notifications` is configured (icon/color, Android permissions). To enable
push:

1. `eas notification:credentials` (or let EAS handle FCM/APNs keys).
2. Tap **Enable push notifications** in the Profile tab — it requests OS
   permission and uploads the Expo push token to the `push_tokens` table
   (already in `../supabase/schema.sql`, RLS owner-only).
3. Wire the scheduled report/announcement senders server-side (Edge Functions).
4. Users control preferences in Profile → Notification preferences (stored per
   user in `platform_settings`).

## 8. What is shared with the web app

| Item                | Web (`../src`) | Mobile (`mobile/src`) |
|---------------------|----------------|------------------------|
| Supabase project    | ✅ same        | ✅ same                |
| Auth (email/pw)     | ✅             | ✅ same session store via AsyncStorage |
| RLS / roles         | ✅ enforced by database — identical |
| Edge functions      | ✅ ai-chat, generate-artwork |
| Design language     | dark navy/purple/electric-blue |

## 9. Testing performed / not performed

- ✅ Source reviewed; TypeScript config included (`npm run typecheck` after install).
- ⚠ Not executed on Android/iOS in this workspace — run the flows below after
  `npx expo start`:
  1. Register / sign in / sign out / password reset
  2. Dashboard counts after creating records on the web
  3. AI chat (live when `ai-chat` deployed, labelled demo otherwise)
  4. Creator save draft → visible in web gallery
  5. Research watchlist add/remove syncs with web watchlist
  6. Bottom-tab navigation on small screens (iPhone SE, Pixel-size)
