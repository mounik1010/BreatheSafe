import { supabase } from '@/services/supabase';
import type {
  ChallengeRow,
  SensitivityLevel,
  UserChallengeRow,
} from '@/types/database';
import {
  computeDeterministicPersonalization,
  getPeriodKey,
  VETTED_CHALLENGES_PREVIEW,
} from '@/utils/challenges';

export interface GroupProgressSummary {
  challenge_id: string;
  active_members: number;
  completed_members: number;
}

export interface ChallengesBundle {
  challenges: ChallengeRow[];
  userChallenges: UserChallengeRow[];
  groupProgress: Record<string, GroupProgressSummary>;
  catalogSource: 'supabase_live' | 'local_preview';
  schemaWarning?: string;
}

/**
 * Loads the active challenges catalog alongside the user's current-period participation
 * and Kin/Kith group completion counts, degrading to a vetted local preview if needed.
 */
export async function fetchChallengesBundle(
  userId?: string
): Promise<ChallengesBundle> {
  if (!supabase) {
    return {
      challenges: VETTED_CHALLENGES_PREVIEW,
      userChallenges: [],
      groupProgress: {},
      catalogSource: 'local_preview',
      schemaWarning: 'Supabase client not configured.',
    };
  }

  const { data: challengesData, error: challengesErr } = await supabase
    .from('challenges')
    .select('*')
    .eq('is_active', true)
    .order('points', { ascending: true })
    .returns<ChallengeRow[]>();

  if (challengesErr) {
    const isMissingTable =
      challengesErr.code === '42P01' || challengesErr.code === 'PGRST205';
    return {
      challenges: isMissingTable ? VETTED_CHALLENGES_PREVIEW : [],
      userChallenges: [],
      groupProgress: {},
      catalogSource: 'local_preview',
      schemaWarning: isMissingTable
        ? 'Database migrations have not been applied yet. Showing vetted catalog preview (starting/completing challenges requires running supabase/migrations).'
        : challengesErr.message,
    };
  }

  const periodKeys = [
    getPeriodKey('daily'),
    getPeriodKey('weekly'),
    getPeriodKey('monthly'),
  ];

  let userChallenges: UserChallengeRow[] = [];
  const groupProgress: Record<string, GroupProgressSummary> = {};

  if (userId) {
    const [ucRes, gpRes] = await Promise.all([
      supabase
        .from('user_challenges')
        .select('*')
        .eq('user_id', userId)
        .in('period_key', periodKeys)
        .returns<UserChallengeRow[]>(),
      supabase.rpc('get_group_challenge_progress', {
        p_period_keys: periodKeys,
      }),
    ]);

    if (!ucRes.error && ucRes.data) {
      userChallenges = ucRes.data;
    }
    if (!gpRes.error && Array.isArray(gpRes.data)) {
      for (const row of gpRes.data as GroupProgressSummary[]) {
        groupProgress[row.challenge_id] = row;
      }
    }
  }

  return {
    challenges: challengesData ?? [],
    userChallenges,
    groupProgress,
    catalogSource: 'supabase_live',
  };
}

/**
 * Persists a user's participation in a challenge for the current daily, weekly, or monthly period.
 */
export async function startChallenge(
  userId: string,
  challenge: ChallengeRow
): Promise<UserChallengeRow> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  const periodKey = getPeriodKey(challenge.duration);
  const { data, error } = await supabase
    .from('user_challenges')
    .upsert(
      {
        user_id: userId,
        challenge_id: challenge.id,
        status: 'active',
        progress_percent: 10,
        period_key: periodKey,
      },
      { onConflict: 'user_id,challenge_id,period_key' }
    )
    .select('*')
    .single<UserChallengeRow>();

  if (error) throw new Error(error.message);
  return data;
}

/**
 * Invokes the server-side `complete_user_challenge` RPC to atomically award points,
 * extend streaks, and enforce outdoor AQI safety rules.
 */
export async function completeChallengeOnBackend(
  challenge: ChallengeRow,
  currentAqi: number | null,
  notes?: string
): Promise<{
  points_awarded: number;
  total_points: number;
  current_streak: number;
  estimated_co2_avoided_kg: number;
}> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  const periodKey = getPeriodKey(challenge.duration);
  const { data, error } = await supabase.rpc('complete_user_challenge', {
    p_challenge_id: challenge.id,
    p_period_key: periodKey,
    p_current_aqi: currentAqi,
    p_notes: notes ?? null,
  });

  if (error) throw new Error(error.message);
  return data;
}

/**
 * Generates concise AQI- and sensitivity-aware rationale tags per challenge via Gemini,
 * falling back cleanly to deterministic scoring when unavailable.
 */
export async function fetchChallengePersonalization(
  challenges: ChallengeRow[],
  aqi: number | null,
  weatherSummary: string,
  sensitivity: SensitivityLevel,
  preferredCommuteMode: string
): Promise<{ source: 'gemini_ai' | 'rule_engine'; reasons: Record<string, string> }> {
  if (supabase && challenges.length > 0) {
    try {
      const { data, error } = await supabase.functions.invoke<{
        source?: 'gemini_ai';
        reasons?: Record<string, string>;
      }>('challenge-personalize', {
        body: {
          challenges: challenges.map((c) => ({
            id: c.id,
            title: c.title,
            category: c.category,
            duration: c.duration,
            scope: c.scope,
            min_safe_aqi: c.min_safe_aqi,
            max_safe_aqi: c.max_safe_aqi,
          })),
          aqi,
          weatherSummary,
          sensitivityLevel: sensitivity,
          preferredCommuteMode,
        },
      });
      if (!error && data?.reasons && Object.keys(data.reasons).length > 0) {
        return { source: 'gemini_ai', reasons: data.reasons };
      }
    } catch {
      // Fall through to deterministic safety ranking.
    }
  }

  return {
    source: 'rule_engine',
    reasons: computeDeterministicPersonalization(
      challenges,
      aqi,
      sensitivity,
      preferredCommuteMode
    ),
  };
}
