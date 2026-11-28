-- ============================================================================
-- BreatheSafe: Phase 2 Row Level Security, Tamper Guards & Server RPCs
-- ============================================================================

-- Enable RLS on every table (default deny)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.environmental_history ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- Guard trigger: prevent direct client tampering with server-controlled totals
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_profile_gamification_columns()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF COALESCE(current_setting('app.allow_gamification_update', true), '') <> 'on'
     AND current_user NOT IN ('postgres', 'supabase_admin', 'service_role') THEN
    IF NEW.total_points IS DISTINCT FROM OLD.total_points
       OR NEW.current_streak IS DISTINCT FROM OLD.current_streak
       OR NEW.longest_streak IS DISTINCT FROM OLD.longest_streak
       OR NEW.last_completion_date IS DISTINCT FROM OLD.last_completion_date
       OR NEW.estimated_co2_avoided_kg IS DISTINCT FROM OLD.estimated_co2_avoided_kg THEN
      RAISE EXCEPTION 'Gamification totals are controlled by the backend';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_gamification ON public.profiles;
CREATE TRIGGER trg_guard_profile_gamification
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_gamification_columns();

-- ----------------------------------------------------------------------------
-- RLS Policies
-- ----------------------------------------------------------------------------

-- 1. profiles: strictly owner-only read/update (connections use safe RPCs)
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- 2. user_preferences: strictly owner-only
DROP POLICY IF EXISTS "preferences_select_own" ON public.user_preferences;
CREATE POLICY "preferences_select_own"
  ON public.user_preferences FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "preferences_insert_own" ON public.user_preferences;
CREATE POLICY "preferences_insert_own"
  ON public.user_preferences FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "preferences_update_own" ON public.user_preferences;
CREATE POLICY "preferences_update_own"
  ON public.user_preferences FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 3. challenges & achievements: read-only catalog for authenticated & anon preview
DROP POLICY IF EXISTS "challenges_read_active" ON public.challenges;
CREATE POLICY "challenges_read_active"
  ON public.challenges FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS "achievements_read_all" ON public.achievements;
CREATE POLICY "achievements_read_all"
  ON public.achievements FOR SELECT
  TO anon, authenticated
  USING (true);

-- 4. user_challenges: owner-only
DROP POLICY IF EXISTS "user_challenges_select_own" ON public.user_challenges;
CREATE POLICY "user_challenges_select_own"
  ON public.user_challenges FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_challenges_insert_own" ON public.user_challenges;
CREATE POLICY "user_challenges_insert_own"
  ON public.user_challenges FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id AND status = 'active');

DROP POLICY IF EXISTS "user_challenges_update_own" ON public.user_challenges;
CREATE POLICY "user_challenges_update_own"
  ON public.user_challenges FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND status IN ('active', 'abandoned'));

-- 5. challenge_completions: owner read-only (writes strictly via server RPC)
DROP POLICY IF EXISTS "challenge_completions_select_own" ON public.challenge_completions;
CREATE POLICY "challenge_completions_select_own"
  ON public.challenge_completions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- 6. user_connections: only requester or addressee
DROP POLICY IF EXISTS "connections_select_participant" ON public.user_connections;
CREATE POLICY "connections_select_participant"
  ON public.user_connections FOR SELECT
  TO authenticated
  USING (auth.uid() = requester_id OR auth.uid() = addressee_id);

DROP POLICY IF EXISTS "connections_insert_requester" ON public.user_connections;
CREATE POLICY "connections_insert_requester"
  ON public.user_connections FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = requester_id AND status = 'pending');

DROP POLICY IF EXISTS "connections_update_participant" ON public.user_connections;
CREATE POLICY "connections_update_participant"
  ON public.user_connections FOR UPDATE
  TO authenticated
  USING (auth.uid() = requester_id OR auth.uid() = addressee_id)
  WITH CHECK (
    (auth.uid() = addressee_id AND status IN ('accepted', 'declined', 'blocked'))
    OR (auth.uid() = requester_id)
  );

DROP POLICY IF EXISTS "connections_delete_participant" ON public.user_connections;
CREATE POLICY "connections_delete_participant"
  ON public.user_connections FOR DELETE
  TO authenticated
  USING (auth.uid() = requester_id OR auth.uid() = addressee_id);

-- 7. user_achievements: owner read-only (writes strictly via server RPC)
DROP POLICY IF EXISTS "user_achievements_select_own" ON public.user_achievements;
CREATE POLICY "user_achievements_select_own"
  ON public.user_achievements FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- 8. activity_history: strictly owner-only
DROP POLICY IF EXISTS "activity_history_select_own" ON public.activity_history;
CREATE POLICY "activity_history_select_own"
  ON public.activity_history FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "activity_history_insert_own" ON public.activity_history;
CREATE POLICY "activity_history_insert_own"
  ON public.activity_history FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "activity_history_delete_own" ON public.activity_history;
CREATE POLICY "activity_history_delete_own"
  ON public.activity_history FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 9. environmental_history: strictly owner-only
DROP POLICY IF EXISTS "environmental_history_select_own" ON public.environmental_history;
CREATE POLICY "environmental_history_select_own"
  ON public.environmental_history FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "environmental_history_insert_own" ON public.environmental_history;
CREATE POLICY "environmental_history_insert_own"
  ON public.environmental_history FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "environmental_history_delete_own" ON public.environmental_history;
CREATE POLICY "environmental_history_delete_own"
  ON public.environmental_history FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Server-Controlled RPC: complete_user_challenge
-- Enforces safety AQI limits, duplicate prevention, points, streaks & badges.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.complete_user_challenge(
  p_challenge_id text,
  p_period_key text,
  p_current_aqi integer DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_challenge public.challenges%ROWTYPE;
  v_user_challenge_id uuid;
  v_profile public.profiles%ROWTYPE;
  v_today date := (now() AT TIME ZONE 'UTC')::date;
  v_new_streak integer;
  v_new_points integer;
  v_new_co2 numeric(10, 3);
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_challenge
  FROM public.challenges
  WHERE id = p_challenge_id AND is_active = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Challenge not found or inactive';
  END IF;

  -- Safety enforcement: block outdoor exercise/active challenges if AQI exceeds limit
  IF p_current_aqi IS NOT NULL AND v_challenge.max_safe_aqi IS NOT NULL
     AND p_current_aqi > v_challenge.max_safe_aqi THEN
    RAISE EXCEPTION 'Safety restriction: current AQI (%) exceeds safe limit (%) for this challenge',
      p_current_aqi, v_challenge.max_safe_aqi;
  END IF;

  IF p_current_aqi IS NOT NULL AND v_challenge.min_safe_aqi IS NOT NULL
     AND p_current_aqi < v_challenge.min_safe_aqi THEN
    RAISE EXCEPTION 'Challenge condition not met for current AQI (%)', p_current_aqi;
  END IF;

  -- Upsert or verify user_challenges row for this period
  SELECT id INTO v_user_challenge_id
  FROM public.user_challenges
  WHERE user_id = v_user_id
    AND challenge_id = p_challenge_id
    AND period_key = p_period_key
  FOR UPDATE;

  IF FOUND THEN
    IF EXISTS (
      SELECT 1 FROM public.user_challenges
      WHERE id = v_user_challenge_id AND status = 'completed'
    ) THEN
      RAISE EXCEPTION 'Challenge already completed for period %', p_period_key;
    END IF;

    UPDATE public.user_challenges
    SET status = 'completed',
        progress_percent = 100,
        completed_at = now()
    WHERE id = v_user_challenge_id;
  ELSE
    INSERT INTO public.user_challenges (
      user_id, challenge_id, status, progress_percent, period_key, completed_at
    )
    VALUES (v_user_id, p_challenge_id, 'completed', 100, p_period_key, now())
    RETURNING id INTO v_user_challenge_id;
  END IF;

  INSERT INTO public.challenge_completions (
    user_id, user_challenge_id, challenge_id, points_awarded, co2_avoided_kg,
    verification_method, notes, aqi_at_completion
  )
  VALUES (
    v_user_id, v_user_challenge_id, p_challenge_id, v_challenge.points,
    v_challenge.estimated_co2_kg, 'self_reported', p_notes, p_current_aqi
  );

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = v_user_id
  FOR UPDATE;

  IF v_profile.last_completion_date = v_today THEN
    v_new_streak := GREATEST(v_profile.current_streak, 1);
  ELSIF v_profile.last_completion_date = (v_today - 1) THEN
    v_new_streak := v_profile.current_streak + 1;
  ELSE
    v_new_streak := 1;
  END IF;

  v_new_points := v_profile.total_points + v_challenge.points;
  v_new_co2 := v_profile.estimated_co2_avoided_kg + v_challenge.estimated_co2_kg;

  PERFORM set_config('app.allow_gamification_update', 'on', true);

  UPDATE public.profiles
  SET total_points = v_new_points,
      current_streak = v_new_streak,
      longest_streak = GREATEST(v_profile.longest_streak, v_new_streak),
      last_completion_date = v_today,
      estimated_co2_avoided_kg = v_new_co2
  WHERE id = v_user_id;

  -- Unlock eligible achievements
  INSERT INTO public.user_achievements (user_id, achievement_id)
  SELECT v_user_id, a.id
  FROM public.achievements a
  WHERE (a.points_threshold IS NULL OR v_new_points >= a.points_threshold)
    AND (a.streak_threshold IS NULL OR v_new_streak >= a.streak_threshold)
    AND (a.co2_threshold_kg IS NULL OR v_new_co2 >= a.co2_threshold_kg)
    AND (
      a.points_threshold IS NOT NULL
      OR a.streak_threshold IS NOT NULL
      OR a.co2_threshold_kg IS NOT NULL
    )
  ON CONFLICT (user_id, achievement_id) DO NOTHING;

  INSERT INTO public.activity_history (
    user_id, activity_type, co2_avoided_kg, metadata
  )
  VALUES (
    v_user_id,
    'challenge_completed',
    v_challenge.estimated_co2_kg,
    jsonb_build_object(
      'challenge_id', p_challenge_id,
      'points_awarded', v_challenge.points,
      'period_key', p_period_key
    )
  );

  RETURN jsonb_build_object(
    'challenge_id', p_challenge_id,
    'points_awarded', v_challenge.points,
    'total_points', v_new_points,
    'current_streak', v_new_streak,
    'estimated_co2_avoided_kg', v_new_co2
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- Safe Leaderboard RPC (never exposes coordinates or private profile fields)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_leaderboard_entries(
  p_scope text DEFAULT 'all',
  p_period text DEFAULT 'weekly'
)
RETURNS TABLE (
  rank_position bigint,
  user_id uuid,
  display_name text,
  avatar_url text,
  points bigint,
  completed_challenges bigint,
  co2_avoided_kg numeric,
  is_current_user boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_since timestamptz;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_scope NOT IN ('all', 'kin', 'kith') THEN
    RAISE EXCEPTION 'Invalid leaderboard scope: %', p_scope;
  END IF;

  IF p_period = 'weekly' THEN
    v_since := now() - interval '7 days';
  ELSIF p_period = 'monthly' THEN
    v_since := now() - interval '30 days';
  ELSE
    RAISE EXCEPTION 'Invalid leaderboard period: %', p_period;
  END IF;

  RETURN QUERY
  WITH eligible_users AS (
    SELECT p.id, p.display_name, p.avatar_url
    FROM public.profiles p
    WHERE p.leaderboard_opt_in = true
      AND (
        p_scope = 'all'
        OR p.id = v_uid
        OR EXISTS (
          SELECT 1
          FROM public.user_connections uc
          WHERE uc.status = 'accepted'
            AND uc.relationship_type = p_scope
            AND (
              (uc.requester_id = v_uid AND uc.addressee_id = p.id)
              OR (uc.addressee_id = v_uid AND uc.requester_id = p.id)
            )
        )
      )
  ),
  aggregated AS (
    SELECT
      eu.id,
      eu.display_name,
      eu.avatar_url,
      COALESCE(SUM(cc.points_awarded), 0)::bigint AS period_points,
      COUNT(cc.id)::bigint AS period_completions,
      COALESCE(SUM(cc.co2_avoided_kg), 0)::numeric AS period_co2
    FROM eligible_users eu
    LEFT JOIN public.challenge_completions cc
      ON cc.user_id = eu.id
     AND cc.completed_at >= v_since
    GROUP BY eu.id, eu.display_name, eu.avatar_url
  )
  SELECT
    DENSE_RANK() OVER (ORDER BY a.period_points DESC, a.period_completions DESC, a.display_name ASC) AS rank_position,
    a.id AS user_id,
    a.display_name,
    a.avatar_url,
    a.period_points AS points,
    a.period_completions AS completed_challenges,
    a.period_co2 AS co2_avoided_kg,
    (a.id = v_uid) AS is_current_user
  FROM aggregated a
  ORDER BY rank_position ASC, a.display_name ASC
  LIMIT 50;
END;
$$;
