# Supabase Backend Setup & RLS Verification Guide

## 1. Apply Database Migrations
You can apply the migrations either via the **Supabase Dashboard SQL Editor** or the **Supabase CLI**.

### Option A: Supabase Dashboard (No CLI required)
1. Open your project (`https://supabase.com/dashboard/project/nebsurhvrcwauzyjhzaz/sql`).
2. Run the SQL files in order:
   1. `supabase/migrations/202611260001_initial_schema.sql`
   2. `supabase/migrations/202611260002_rls_and_views.sql`
   3. `supabase/migrations/202611260003_seed_data.sql`
   4. `supabase/migrations/202611260004_group_challenge_progress.sql`
   5. `supabase/migrations/202611260005_connections_and_invites.sql`
   6. `supabase/migrations/202611260006_grants_and_permissions.sql`

### Option B: Supabase CLI
```bash
supabase link --project-ref nebsurhvrcwauzyjhzaz
supabase db push
```

## 2. Verify Row Level Security (RLS) & User Isolation
1. Open the Supabase SQL Editor.
2. Paste and execute `supabase/tests/rls_isolation_test.sql`.
3. Confirm it completes with no exceptions (`ROLLBACK` ensures no synthetic test data remains).
   The script verifies:
   - User A cannot read User B's `profiles`, `challenge_completions`, or `activity_history`.
   - Clients cannot directly update `profiles.total_points` or insert into `challenge_completions`.
   - `complete_user_challenge()` blocks unsafe outdoor challenges when `current_aqi > max_safe_aqi`.

## 3. Configure Backend Secrets (Edge Functions Only)
Never place secret keys in `.env` under `EXPO_PUBLIC_*`. Set them in Supabase Secrets:
```bash
supabase secrets set GEMINI_API_KEY="your-gemini-key"
supabase secrets set GOOGLE_MAPS_SERVER_KEY="your-restricted-google-server-key"
```
(`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` / secret key are automatically injected into Supabase Edge Functions.)
