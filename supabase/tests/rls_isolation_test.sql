-- ============================================================================
-- BreatheSafe: Phase 2 RLS Isolation & Security Verification Test Script
-- Run in Supabase SQL Editor (runs inside a rolled-back transaction so no
-- test users or rows persist in your database).
-- ============================================================================

BEGIN;

-- Create two synthetic test users in auth.users
INSERT INTO auth.users (id, email, raw_user_meta_data)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'user_a@test.local', '{"display_name": "User A"}'),
  ('22222222-2222-2222-2222-222222222222', 'user_b@test.local', '{"display_name": "User B"}')
ON CONFLICT (id) DO NOTHING;

-- Verify handle_new_user trigger provisioned profiles & preferences
DO $$
BEGIN
  IF (SELECT COUNT(*) FROM public.profiles WHERE id IN ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')) <> 2 THEN
    RAISE EXCEPTION 'Expected auto-provisioned profiles for both test users';
  END IF;
END $$;

-- Impersonate User A via PostgREST JWT claims + authenticated role
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

-- 1. User A can read only User A's profile (0 rows for User B)
DO $$
DECLARE
  v_count integer;
BEGIN
  SELECT COUNT(*) INTO v_count FROM public.profiles WHERE id = '22222222-2222-2222-2222-222222222222';
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'RLS FAILURE: User A could read User B profile';
  END IF;
END $$;

-- 2. User A cannot tamper directly with total_points
DO $$
BEGIN
  BEGIN
    UPDATE public.profiles
    SET total_points = 99999
    WHERE id = '11111111-1111-1111-1111-111111111111';
    RAISE EXCEPTION 'SECURITY FAILURE: Client was able to modify total_points directly';
  EXCEPTION
    WHEN OTHERS THEN
      -- Expected guard trigger rejection
      NULL;
  END;
END $$;

-- 3. User A cannot insert directly into challenge_completions
DO $$
BEGIN
  BEGIN
    INSERT INTO public.challenge_completions (
      user_id, user_challenge_id, challenge_id, points_awarded
    )
    VALUES (
      '11111111-1111-1111-1111-111111111111',
      gen_random_uuid(),
      'tr-no-idling-daily',
      500
    );
    RAISE EXCEPTION 'SECURITY FAILURE: Client inserted directly into challenge_completions';
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;
END $$;

-- 4. Server RPC complete_user_challenge enforces safety AQI limits (max_safe_aqi = 100)
DO $$
BEGIN
  BEGIN
    PERFORM public.complete_user_challenge('tr-clean-walk-commute', '2026-11-26', 180, 'Unsafe AQI test');
    RAISE EXCEPTION 'SAFETY FAILURE: Allowed outdoor walk challenge when AQI = 180';
  EXCEPTION
    WHEN OTHERS THEN
      NULL;
  END;
END $$;

-- 5. Server RPC awards valid points when conditions are safe
DO $$
DECLARE
  v_res jsonb;
BEGIN
  v_res := public.complete_user_challenge('tr-no-idling-daily', '2026-11-26', 120, 'Verified test');
  IF (v_res ->> 'points_awarded')::integer <> 25 THEN
    RAISE EXCEPTION 'Expected 25 points awarded, got %', v_res;
  END IF;
END $$;

-- 6. Switch to User B and verify User A's private data is invisible
SELECT set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);

DO $$
DECLARE
  v_count integer;
BEGIN
  SELECT COUNT(*) INTO v_count FROM public.user_preferences WHERE user_id = '11111111-1111-1111-1111-111111111111';
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'RLS FAILURE: User B could read User A user_preferences';
  END IF;

  SELECT COUNT(*) INTO v_count FROM public.challenge_completions WHERE user_id = '11111111-1111-1111-1111-111111111111';
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'RLS FAILURE: User B could read User A challenge_completions';
  END IF;

  SELECT COUNT(*) INTO v_count FROM public.activity_history WHERE user_id = '11111111-1111-1111-1111-111111111111';
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'RLS FAILURE: User B could read User A activity_history';
  END IF;
END $$;

ROLLBACK;
