-- ============================================================================
-- BreatheSafe: Phase 4 Kin/Kith Group Challenge Progress RPC
-- Safely aggregates how many accepted Kin/Kith connections are participating
-- in each challenge without exposing private profile data.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_group_challenge_progress(
  p_period_keys text[]
)
RETURNS TABLE (
  challenge_id text,
  active_members bigint,
  completed_members bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  RETURN QUERY
  WITH peer_ids AS (
    SELECT
      CASE
        WHEN uc.requester_id = v_uid THEN uc.addressee_id
        ELSE uc.requester_id
      END AS peer_id
    FROM public.user_connections uc
    WHERE uc.status = 'accepted'
      AND (uc.requester_id = v_uid OR uc.addressee_id = v_uid)
  )
  SELECT
    uch.challenge_id,
    COUNT(*) FILTER (WHERE uch.status = 'active')::bigint AS active_members,
    COUNT(*) FILTER (WHERE uch.status = 'completed')::bigint AS completed_members
  FROM public.user_challenges uch
  JOIN peer_ids p ON p.peer_id = uch.user_id
  WHERE uch.period_key = ANY(p_period_keys)
  GROUP BY uch.challenge_id;
END;
$$;
