# Flash Remit Android app

This is the recovered Expo Android app workspace, maintained alongside the existing website. It reuses the existing EAS project ID, Android application ID and Supabase notification infrastructure.

## Setup

1. Install Node.js 20+ and run `npm install` inside this directory.
2. Copy `.env.example` to `.env` and set the existing Supabase project URL and publishable/anon key. Never put a service-role key in the app.
3. Configure Android FCM v1 credentials for the existing EAS project using Expo's credential manager.
4. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` in the EAS build environment.
5. Run `npx expo install --check`, `npm run typecheck`, then `eas build --platform android --profile preview`.

## Push notifications

The live Supabase project already has `customer_push_tokens` and `customer_notifications` tables, protected by RLS, plus the active `send-customer-push` Edge Function. The app registers its Expo token in `customer_push_tokens`; it does not create a parallel token table.

The existing sender is admin-authenticated and writes the in-app notification before sending the Expo push. Existing admin workflows must call it for each appropriate customer event. The token registration and notification inbox can be tested independently from push delivery.

The Android notification channel is `flash-remit-updates`, matching the existing sender. Test on a physical Android device with a preview/release build. Expo Go does not support remote push notifications on Android SDK 53+.

## Scope

This initial recovered app provides email/password sign-in, notification permission/token registration and a recent-notifications list. It is not yet a full replacement for every website wallet, KYC, beneficiary, remittance and admin screen.
