# Flash Remit Android app

This is the recovered mobile-app workspace added alongside the existing website. It uses the existing Expo project ID and Android application ID.

## Setup

1. Install Node.js 20+ and run `npm install` inside this directory.
2. Copy `.env.example` to `.env` and set the existing Supabase project URL and publishable/anon key. Never put a service-role key in the app.
3. Configure Android FCM v1 credentials for the existing EAS project using Expo's credential manager.
4. Apply `supabase/migrations/20261214000100_device_push_tokens.sql` to the existing Supabase project.
5. Deploy the `dispatch-push` Edge Function and set `PUSH_DISPATCH_SECRET` and `SUPABASE_SERVICE_ROLE_KEY` as server secrets.
6. Run `npx expo install --check`, `npm run typecheck`, then `eas build --platform android --profile preview`.

## Push notification dispatch

The app asks for permission after the user signs in and taps Enable push notifications. It registers the Expo push token in `device_push_tokens`. The Edge Function can send to all enabled devices for a user; call it only from trusted server-side transaction workflows using the `x-notification-secret` header.

Transaction events still need to be wired to the dispatcher for each approved status transition. Do not call the dispatcher directly from a customer device. Test on a physical Android device with a release/preview build; Expo Go does not support remote push notifications on Android SDK 53+.

## Scope

This initial recovered app provides email/password sign-in, notification permission/token registration and a recent-notifications list. It is not yet a full replacement for every website wallet, KYC, beneficiary, remittance and admin screen.
