-- ============================================================================
-- BreatheSafe: Phase 6 Kin/Kith Invite & Connection Management RPCs
-- Keeps profiles private while enabling safe family/friend invitations.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.invite_kin_kith_connection(
  p_identifier text,
  p_relationship_type text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_target_id uuid;
  v_clean text := TRIM(COALESCE(p_identifier, ''));
  v_connection_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_relationship_type NOT IN ('kin', 'kith') THEN
    RAISE EXCEPTION 'Relationship type must be kin or kith';
  END IF;

  IF v_clean = '' THEN
    RAISE EXCEPTION 'Enter an email address or user ID';
  END IF;

  -- Match by UUID or auth.users email without exposing auth.users to clients
  IF v_clean ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    SELECT id INTO v_target_id FROM public.profiles WHERE id = v_clean::uuid;
  ELSE
    SELECT u.id INTO v_target_id
    FROM auth.users u
    JOIN public.profiles p ON p.id = u.id
    WHERE lower(u.email) = lower(v_clean)
    LIMIT 1;
  END IF;

  IF v_target_id IS NULL THEN
    RAISE EXCEPTION 'No BreatheSafe user found for "%"', v_clean;
  END IF;

  IF v_target_id = v_uid THEN
    RAISE EXCEPTION 'You cannot send a connection invite to yourself';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.user_connections uc
    WHERE (uc.requester_id = v_uid AND uc.addressee_id = v_target_id)
       OR (uc.requester_id = v_target_id AND uc.addressee_id = v_uid)
  ) THEN
    RAISE EXCEPTION 'A connection or pending invite already exists with this user';
  END IF;

  INSERT INTO public.user_connections (
    requester_id, addressee_id, relationship_type, status
  )
  VALUES (v_uid, v_target_id, p_relationship_type, 'pending')
  RETURNING id INTO v_connection_id;

  RETURN jsonb_build_object(
    'connection_id', v_connection_id,
    'relationship_type', p_relationship_type,
    'status', 'pending'
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_kin_kith_connections()
RETURNS TABLE (
  connection_id uuid,
  peer_id uuid,
  display_name text,
  avatar_url text,
  relationship_type text,
  status text,
  direction text,
  total_points integer,
  current_streak integer,
  estimated_co2_avoided_kg numeric,
  share_location boolean,
  peer_city text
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
  SELECT
    uc.id AS connection_id,
    p.id AS peer_id,
    p.display_name,
    p.avatar_url,
    uc.relationship_type,
    uc.status,
    CASE WHEN uc.requester_id = v_uid THEN 'outgoing' ELSE 'incoming' END AS direction,
    CASE WHEN uc.status = 'accepted' THEN p.total_points ELSE 0 END AS total_points,
    CASE WHEN uc.status = 'accepted' THEN p.current_streak ELSE 0 END AS current_streak,
    CASE WHEN uc.status = 'accepted' THEN p.estimated_co2_avoided_kg ELSE 0 END AS estimated_co2_avoided_kg,
    uc.share_location,
    CASE
      WHEN uc.status = 'accepted'
       AND uc.share_location = true
       AND p.location_sharing_enabled = true
      THEN p.home_city
      ELSE NULL
    END AS peer_city
  FROM public.user_connections uc
  JOIN public.profiles p
    ON p.id = CASE
      WHEN uc.requester_id = v_uid THEN uc.addressee_id
      ELSE uc.requester_id
    END
  WHERE uc.requester_id = v_uid OR uc.addressee_id = v_uid
  ORDER BY uc.created_at DESC;
END;
$$;
