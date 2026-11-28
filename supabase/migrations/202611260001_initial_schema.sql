-- ============================================================================
-- BreatheSafe: Phase 2 Initial PostgreSQL Schema
-- Tables: profiles, user_preferences, challenges, user_challenges,
--         challenge_completions, user_connections, achievements,
--         user_achievements, activity_history, environmental_history
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Profiles (1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT 'BreatheSafe Member',
  avatar_url text,
  home_city text,
  home_lat numeric(8, 5),
  home_lng numeric(8, 5),
  location_sharing_enabled boolean NOT NULL DEFAULT false,
  leaderboard_opt_in boolean NOT NULL DEFAULT true,
  total_points integer NOT NULL DEFAULT 0 CHECK (total_points >= 0),
  current_streak integer NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
  longest_streak integer NOT NULL DEFAULT 0 CHECK (longest_streak >= 0),
  last_completion_date date,
  estimated_co2_avoided_kg numeric(10, 3) NOT NULL DEFAULT 0 CHECK (estimated_co2_avoided_kg >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. User Preferences
CREATE TABLE IF NOT EXISTS public.user_preferences (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  sensitivity_level text NOT NULL DEFAULT 'standard'
    CHECK (sensitivity_level IN ('standard', 'sensitive', 'asthma_respiratory', 'elderly_child')),
  preferred_commute_mode text NOT NULL DEFAULT 'transit'
    CHECK (preferred_commute_mode IN ('drive', 'walk', 'run', 'transit')),
  preferred_route_style text NOT NULL DEFAULT 'balanced'
    CHECK (preferred_route_style IN ('fast', 'balanced', 'peaceful')),
  theme_preference text NOT NULL DEFAULT 'system'
    CHECK (theme_preference IN ('light', 'dark', 'system')),
  indoor_purifier_available boolean NOT NULL DEFAULT false,
  aqi_alert_threshold integer NOT NULL DEFAULT 101
    CHECK (aqi_alert_threshold BETWEEN 25 AND 500),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Vetted Challenge Library
CREATE TABLE IF NOT EXISTS public.challenges (
  id text PRIMARY KEY,
  title text NOT NULL,
  description text NOT NULL,
  category text NOT NULL
    CHECK (category IN (
      'transportation',
      'indoor_air_quality',
      'energy_conservation',
      'sustainable_lifestyle',
      'community_participation'
    )),
  difficulty text NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
  duration text NOT NULL CHECK (duration IN ('daily', 'weekly', 'monthly')),
  scope text NOT NULL DEFAULT 'individual' CHECK (scope IN ('individual', 'kin_kith')),
  completion_criteria text NOT NULL,
  points integer NOT NULL CHECK (points > 0 AND points <= 500),
  min_safe_aqi integer,
  max_safe_aqi integer,
  estimated_co2_kg numeric(8, 3) NOT NULL DEFAULT 0 CHECK (estimated_co2_kg >= 0),
  impact_formula_note text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 4. User Active / Completed Challenges
CREATE TABLE IF NOT EXISTS public.user_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  challenge_id text NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'completed', 'abandoned')),
  progress_percent integer NOT NULL DEFAULT 0 CHECK (progress_percent BETWEEN 0 AND 100),
  period_key text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  UNIQUE (user_id, challenge_id, period_key)
);

-- 5. Server-Controlled Challenge Completions Ledger
CREATE TABLE IF NOT EXISTS public.challenge_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  user_challenge_id uuid NOT NULL REFERENCES public.user_challenges(id) ON DELETE CASCADE,
  challenge_id text NOT NULL REFERENCES public.challenges(id) ON DELETE RESTRICT,
  points_awarded integer NOT NULL CHECK (points_awarded > 0),
  co2_avoided_kg numeric(8, 3) NOT NULL DEFAULT 0 CHECK (co2_avoided_kg >= 0),
  verification_method text NOT NULL DEFAULT 'self_reported'
    CHECK (verification_method IN ('self_reported', 'route_verified', 'sensor_verified')),
  notes text,
  aqi_at_completion integer,
  completed_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Kin (Family) & Kith (Friends) Connections
CREATE TABLE IF NOT EXISTS public.user_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  addressee_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  relationship_type text NOT NULL CHECK (relationship_type IN ('kin', 'kith')),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'declined', 'blocked')),
  share_location boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (requester_id <> addressee_id),
  UNIQUE (requester_id, addressee_id)
);

-- 7. Achievement Definitions
CREATE TABLE IF NOT EXISTS public.achievements (
  id text PRIMARY KEY,
  title text NOT NULL,
  description text NOT NULL,
  category text NOT NULL,
  icon_name text NOT NULL DEFAULT 'award',
  points_threshold integer,
  streak_threshold integer,
  co2_threshold_kg numeric(8, 2),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 8. Unlocked User Achievements
CREATE TABLE IF NOT EXISTS public.user_achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  achievement_id text NOT NULL REFERENCES public.achievements(id) ON DELETE CASCADE,
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, achievement_id)
);

-- 9. User Activity History
CREATE TABLE IF NOT EXISTS public.activity_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  activity_type text NOT NULL
    CHECK (activity_type IN ('route_trip', 'challenge_completed', 'aqi_check', 'assistant_query')),
  travel_mode text CHECK (travel_mode IN ('drive', 'walk', 'run', 'transit')),
  route_preference text CHECK (route_preference IN ('fast', 'balanced', 'peaceful')),
  distance_km numeric(8, 2),
  duration_min numeric(8, 1),
  estimated_exposure_score numeric(10, 2),
  co2_avoided_kg numeric(8, 3) NOT NULL DEFAULT 0,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 10. Environmental History (Provenance explicitly tagged)
CREATE TABLE IF NOT EXISTS public.environmental_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  location_label text,
  lat numeric(8, 5) NOT NULL,
  lng numeric(8, 5) NOT NULL,
  aqi integer,
  pm25 numeric(7, 2),
  pm10 numeric(7, 2),
  temperature_c numeric(5, 2),
  humidity_pct numeric(5, 2),
  wind_speed_kmh numeric(6, 2),
  wind_direction_deg integer,
  data_source text NOT NULL,
  provenance text NOT NULL CHECK (provenance IN ('measured', 'modelled_estimate')),
  recorded_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes for query performance
CREATE INDEX IF NOT EXISTS idx_user_challenges_user_status
  ON public.user_challenges(user_id, status);
CREATE INDEX IF NOT EXISTS idx_challenge_completions_user_date
  ON public.challenge_completions(user_id, completed_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_connections_requester
  ON public.user_connections(requester_id, status);
CREATE INDEX IF NOT EXISTS idx_user_connections_addressee
  ON public.user_connections(addressee_id, status);
CREATE INDEX IF NOT EXISTS idx_activity_history_user_date
  ON public.activity_history(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_environmental_history_user_date
  ON public.environmental_history(user_id, recorded_at DESC);

-- Updated_at helper trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_user_preferences_updated_at ON public.user_preferences;
CREATE TRIGGER trg_user_preferences_updated_at
  BEFORE UPDATE ON public.user_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_user_connections_updated_at ON public.user_connections;
CREATE TRIGGER trg_user_connections_updated_at
  BEFORE UPDATE ON public.user_connections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Auto-provision profile + default preferences on new auth.users signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_display_name text;
BEGIN
  v_display_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'display_name'), ''),
    split_part(COALESCE(NEW.email, 'Member'), '@', 1)
  );

  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, v_display_name)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
