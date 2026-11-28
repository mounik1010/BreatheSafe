-- ============================================================================
-- BreatheSafe: Explicit Least-Privilege Table & RPC Grants
-- Required when migrations are applied in the Supabase SQL Editor so
-- `authenticated` and `anon` roles have table privileges gated by RLS.
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Public read-only catalogs
GRANT SELECT ON public.challenges TO anon, authenticated;
GRANT SELECT ON public.achievements TO anon, authenticated;

-- User-owned tables (row access strictly enforced by RLS policies)
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.user_preferences TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.user_challenges TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_connections TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.activity_history TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.environmental_history TO authenticated;

-- Server-controlled ledgers: authenticated users can read own rows only,
-- never insert/update/delete directly (must go through SECURITY DEFINER RPCs)
GRANT SELECT ON public.challenge_completions TO authenticated;
GRANT SELECT ON public.user_achievements TO authenticated;

-- Explicitly restrict RPC execution to authenticated users
REVOKE ALL ON FUNCTION public.complete_user_challenge(text, text, integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.complete_user_challenge(text, text, integer, text) TO authenticated;

REVOKE ALL ON FUNCTION public.get_leaderboard_entries(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_leaderboard_entries(text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.get_group_challenge_progress(text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_group_challenge_progress(text[]) TO authenticated;

REVOKE ALL ON FUNCTION public.invite_kin_kith_connection(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.invite_kin_kith_connection(text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.get_kin_kith_connections() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_kin_kith_connections() TO authenticated;
