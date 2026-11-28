import { supabase } from '@/services/supabase';
import type { LeaderboardEntryRow } from '@/types/database';
import type {
  AchievementWithStatus,
  ActivityHistoryRecord,
  ChallengeCompletionRecord,
  DailyChartPoint,
  KinKithConnection,
  LeaderboardPeriod,
  LeaderboardScope,
  ProfileStatisticsBundle,
} from '@/types/social';

export const CO2_IMPACT_FORMULAS = [
  'Solo car to urban transit shift: ~0.12 kg CO2 avoided per km (0.18 kg/km passenger car minus ~0.06 kg/km transit).',
  'Short car trip replaced by walking/cycling: ~0.18 kg CO2 avoided per km.',
  'Vehicle idling avoided: ~0.035 kg CO2 per minute.',
  'Household electricity conservation: ~0.70 kg CO2 per kWh avoided (regional thermal-grid baseline).',
];

/**
 * Fetches verified leaderboard standings via `get_leaderboard_entries` scoped to All, Kin, or Kith.
 */
export async function fetchLeaderboard(
  scope: LeaderboardScope,
  period: LeaderboardPeriod
): Promise<{
  entries: LeaderboardEntryRow[];
  requiresAuth: boolean;
  schemaMissing: boolean;
  error?: string;
}> {
  if (!supabase) {
    return {
      entries: [],
      requiresAuth: false,
      schemaMissing: false,
      error: 'Supabase is not configured.',
    };
  }

  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) {
    return { entries: [], requiresAuth: true, schemaMissing: false };
  }

  const { data, error } = await supabase.rpc('get_leaderboard_entries', {
    p_scope: scope,
    p_period: period,
  });

  if (error) {
    const missing =
      error.code === '42883' ||
      error.code === '42P01' ||
      error.code === 'PGRST202';
    return {
      entries: [],
      requiresAuth: false,
      schemaMissing: missing,
      error: missing
        ? 'Leaderboard RPC not found yet. Apply supabase/migrations in SQL Editor.'
        : error.message,
    };
  }

  return {
    entries: (data ?? []) as LeaderboardEntryRow[],
    requiresAuth: false,
    schemaMissing: false,
  };
}

export async function fetchKinKithConnections(): Promise<{
  connections: KinKithConnection[];
  schemaMissing: boolean;
  error?: string;
}> {
  if (!supabase) {
    return { connections: [], schemaMissing: false, error: 'Supabase missing' };
  }
  const { data, error } = await supabase.rpc('get_kin_kith_connections');
  if (error) {
    const missing = error.code === '42883' || error.code === 'PGRST202';
    return {
      connections: [],
      schemaMissing: missing,
      error: missing
        ? 'Run 202611260005_connections_and_invites.sql to enable Kin/Kith invites.'
        : error.message,
    };
  }
  return {
    connections: (data ?? []) as KinKithConnection[],
    schemaMissing: false,
  };
}

export async function sendKinKithInvite(
  identifier: string,
  relationshipType: 'kin' | 'kith'
): Promise<void> {
  if (!supabase) throw new Error('Supabase not configured');
  const { error } = await supabase.rpc('invite_kin_kith_connection', {
    p_identifier: identifier,
    p_relationship_type: relationshipType,
  });
  if (error) throw new Error(error.message);
}

export async function respondToConnectionInvite(
  connectionId: string,
  status: 'accepted' | 'declined'
): Promise<void> {
  if (!supabase) throw new Error('Supabase not configured');
  const { error } = await supabase
    .from('user_connections')
    .update({ status })
    .eq('id', connectionId);
  if (error) throw new Error(error.message);
}

export async function toggleConnectionLocationShare(
  connectionId: string,
  shareLocation: boolean
): Promise<void> {
  if (!supabase) throw new Error('Supabase not configured');
  const { error } = await supabase
    .from('user_connections')
    .update({ share_location: shareLocation })
    .eq('id', connectionId);
  if (error) throw new Error(error.message);
}

export async function removeConnection(connectionId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase not configured');
  const { error } = await supabase
    .from('user_connections')
    .delete()
    .eq('id', connectionId);
  if (error) throw new Error(error.message);
}

/**
 * Aggregates weekly/monthly points, 7-day completion chart bars, recent history,
 * and achievement unlock statuses for the signed-in user.
 */
export async function fetchProfileStatistics(
  userId: string
): Promise<ProfileStatisticsBundle> {
  const empty: ProfileStatisticsBundle = {
    weeklyPoints: 0,
    weeklyCompletions: 0,
    weeklyCo2Kg: 0,
    monthlyPoints: 0,
    monthlyCompletions: 0,
    monthlyCo2Kg: 0,
    chartPoints: buildEmpty7DayChart(),
    recentCompletions: [],
    recentActivities: [],
    achievements: [],
  };

  if (!supabase) return empty;

  const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString();
  const sevenDaysAgoMs = Date.now() - 7 * 86400000;

  const [compRes, actRes, achRes, userAchRes] = await Promise.all([
    supabase
      .from('challenge_completions')
      .select(
        'id, challenge_id, points_awarded, co2_avoided_kg, completed_at, challenges(title, category)'
      )
      .eq('user_id', userId)
      .gte('completed_at', thirtyDaysAgo)
      .order('completed_at', { ascending: false }),
    supabase
      .from('activity_history')
      .select(
        'id, activity_type, travel_mode, route_preference, distance_km, duration_min, estimated_exposure_score, co2_avoided_kg, created_at'
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(12),
    supabase.from('achievements').select('*').order('points_threshold', { ascending: true }),
    supabase
      .from('user_achievements')
      .select('achievement_id, unlocked_at')
      .eq('user_id', userId),
  ]);

  const completionsRaw = (compRes.data ?? []) as {
    id: string;
    challenge_id: string;
    points_awarded: number;
    co2_avoided_kg: number;
    completed_at: string;
    challenges?: { title?: string; category?: string } | { title?: string; category?: string }[] | null;
  }[];

  let weeklyPoints = 0;
  let weeklyCompletions = 0;
  let weeklyCo2Kg = 0;
  let monthlyPoints = 0;
  let monthlyCompletions = 0;
  let monthlyCo2Kg = 0;

  const chartBuckets = buildEmpty7DayChartMap();

  const recentCompletions: ChallengeCompletionRecord[] = completionsRaw.map((row) => {
    const completedMs = new Date(row.completed_at).getTime();
    const co2 = Number(row.co2_avoided_kg ?? 0);
    monthlyPoints += row.points_awarded;
    monthlyCompletions += 1;
    monthlyCo2Kg += co2;

    if (completedMs >= sevenDaysAgoMs) {
      weeklyPoints += row.points_awarded;
      weeklyCompletions += 1;
      weeklyCo2Kg += co2;
    }

    const dateKey = row.completed_at.slice(0, 10);
    const bucket = chartBuckets.get(dateKey);
    if (bucket) {
      bucket.completions += 1;
      bucket.points += row.points_awarded;
    }

    const joined = Array.isArray(row.challenges)
      ? row.challenges[0]
      : row.challenges;

    return {
      id: row.id,
      challenge_id: row.challenge_id,
      challenge_title: joined?.title ?? row.challenge_id,
      category: joined?.category ?? 'sustainable_lifestyle',
      points_awarded: row.points_awarded,
      co2_avoided_kg: co2,
      completed_at: row.completed_at,
    };
  });

  const unlockedMap = new Map<string, string>();
  for (const ua of (userAchRes.data ?? []) as {
    achievement_id: string;
    unlocked_at: string;
  }[]) {
    unlockedMap.set(ua.achievement_id, ua.unlocked_at);
  }

  const achievements: AchievementWithStatus[] = (
    (achRes.data ?? []) as Omit<
      AchievementWithStatus,
      'unlocked' | 'unlocked_at'
    >[]
  ).map((a) => ({
    ...a,
    unlocked: unlockedMap.has(a.id),
    unlocked_at: unlockedMap.get(a.id) ?? null,
  }));

  return {
    weeklyPoints,
    weeklyCompletions,
    weeklyCo2Kg: Number(weeklyCo2Kg.toFixed(2)),
    monthlyPoints,
    monthlyCompletions,
    monthlyCo2Kg: Number(monthlyCo2Kg.toFixed(2)),
    chartPoints: Array.from(chartBuckets.values()),
    recentCompletions: recentCompletions.slice(0, 8),
    recentActivities: (actRes.data ?? []) as ActivityHistoryRecord[],
    achievements,
  };
}

function buildEmpty7DayChartMap(): Map<string, DailyChartPoint> {
  const map = new Map<string, DailyChartPoint>();
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(Date.now() - i * 86400000);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString(undefined, { weekday: 'short' });
    map.set(iso, { label, completions: 0, points: 0 });
  }
  return map;
}

function buildEmpty7DayChart(): DailyChartPoint[] {
  return Array.from(buildEmpty7DayChartMap().values());
}
