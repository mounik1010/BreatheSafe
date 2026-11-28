# BreatheSafe — AI-Powered Pollution Assistant

A modern React Native + Expo mobile application built with TypeScript, Expo Router, Supabase (PostgreSQL + RLS + Edge Functions), Open-Meteo, Google Maps Platform, and Google Gemini to help individuals, families (**Kin**), and friends (**Kith**) reduce daily air-pollution exposure.

---

## Architecture & Key Safeguards

- **5-Tab Mobile Navigation (`src/app/(tabs)/`)**:
  1. **Home** (`index.tsx`): Live AQI radial gauge, PM2.5, PM10, temperature, humidity, wind speed/direction, data source & freshness, provenance tags (`Modelled Area Estimate` vs `Station Observation`), personal alerts, 12-hour forecast bars, and safety-validated recommendations.
  2. **Challenges** (`challenges.tsx`): Individual & Kin/Kith challenges across Daily/Weekly/Monthly filters and 5 categories, with backend-controlled completions, points, streaks, and AQI safety gates.
  3. **Drive** (`drive.tsx`): Smart mobility across **Drive, Walk, Run (loop & distance options + unsafe-AQI indoor warning), and Public Transport**, ranking alternatives across **Fast, Well-Balanced, and Peaceful** via `Exposure = Sum(Concentration × Segment Time)` and handing off turn-by-turn navigation externally.
  4. **Leaderboards** (`leaderboards.tsx`): Weekly & monthly **All / Kin / Kith** rankings with optional, decoupled location sharing.
  5. **Profile** (`profile.tsx`): User info, weekly/monthly statistics, 7-day SVG completion chart, unlocked achievements, challenge & trip history, transparent CO2 impact formulas, Light/Dark/System theme persistence, and privacy controls.
- **Global Floating AI Assistant**: Accessible across all 5 tabs (`src/components/assistant/`), backed by `supabase/functions/ai-assistant` with Gemini structured tool calls (`get_environmental_conditions`, `get_recommended_challenges`, `get_user_stats`, `plan_low_exposure_route`).
- **Security**:
  - `GEMINI_API_KEY`, `GOOGLE_MAPS_SERVER_KEY`, and `SUPABASE_SECRET_KEY` live **exclusively** in Supabase Edge Function secrets — never in `EXPO_PUBLIC_*` client code.
  - Separate `GOOGLE_MAPS_ANDROID_KEY` and `GOOGLE_MAPS_IOS_KEY` are injected at build/config time via `app.config.ts`.
  - Strict Supabase RLS + `guard_profile_gamification_columns()` trigger prevent direct client tampering with points, streaks, or peer data.

---

## Free vs. Billed Integrations

- **Works Without Google Cloud Billing**:
  - Open-Meteo Weather, Air Quality, and Geocoding APIs (prioritized for Home & city search).
  - Supabase Free Tier (Auth, PostgreSQL, RLS, Edge Functions).
  - Google Gemini Free Tier (via backend Edge Functions).
  - Expo Go Android testing & external Maps turn-by-turn handoff.
- **Requires Active GCP Billing**:
  - Google Maps SDK for Android/iOS (custom app-restricted keys in Development Builds), Google Routes API, Places API (New), Geocoding API, and Google Air Quality API (`GOOGLE_MAPS_SERVER_KEY`).
  - When GCP billing is inactive, the app transparently falls back to Open-Meteo for Home/city search and displays explicit unavailable states on Google Routes/Places without fabricating data.

---

## Setup & Running Locally

### 1. Environment Variables
Copy `.env.example` to `.env` and populate your Supabase URL & publishable key:
```bash
cp .env.example .env
```

### 2. Apply Supabase SQL Migrations & RLS Verification
Follow [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md) to run migrations `202611260001` through `202611260005` in the Supabase SQL Editor and verify isolation with `supabase/tests/rls_isolation_test.sql`.

### 3. Deploy Edge Functions (Optional AI & Google Routes/AQ)
```bash
supabase secrets set GEMINI_API_KEY="your-gemini-key"
supabase secrets set GOOGLE_MAPS_SERVER_KEY="your-restricted-server-key"
supabase functions deploy env-intelligence ai-recommendations challenge-personalize routes-scoring ai-assistant
```

### 4. Start the Mobile App
```bash
npx expo start
```
Scan the QR code in **Expo Go** on Android.

### Expo Go vs. Expo Development Build
- **Expo Go Compatible**: All 5 tabs, Open-Meteo live dashboard, Supabase Auth/Challenges/Leaderboards/Profile, `expo-location`, basic Android map rendering (`react-native-maps`), and external navigation handoff.
- **Requires Expo Development Build (`eas build --profile development` or `npx expo run:android`)**: Injecting custom app-restricted `GOOGLE_MAPS_ANDROID_KEY` / `GOOGLE_MAPS_IOS_KEY` binaries or adding future native turn-by-turn navigation SDKs.

---

## Verification Commands
```bash
npm run typecheck
npm run lint
npm test
npx expo-doctor
```
