import { supabase } from '@/services/supabase';
import type { AppTabKey } from '@/types/app';
import type { AssistantMessage } from '@/types/assistant';
import type { ProfileRow, UserPreferencesRow } from '@/types/database';
import type { EnvironmentalSnapshot, LocationSelection } from '@/types/environment';
import { buildRuleSafeRecommendations, HEALTH_DISCLAIMER } from '@/utils/environmental';

interface AskAssistantParams {
  message: string;
  history: AssistantMessage[];
  activeTab: AppTabKey;
  location: LocationSelection | null;
  snapshot: EnvironmentalSnapshot | null;
  profile: ProfileRow | null;
  preferences: UserPreferencesRow | null;
}

function inferSuggestedNavigation(
  query: string
): { tab?: AppTabKey; label?: string } {
  const q = query.toLowerCase();
  if (/route|run|commute|walk|drive|transit|bus|metro/.test(q)) {
    return { tab: 'drive', label: 'Open Smart Routes (Drive)' };
  }
  if (/challenge|habit|streak|points/.test(q)) {
    return { tab: 'challenges', label: 'Open Challenges' };
  }
  if (/leaderboard|kin|kith|family|friend/.test(q)) {
    return { tab: 'leaderboards', label: 'Open Leaderboards' };
  }
  if (/aqi|weather|pm2\.5|pm10|indoor|window|outside/.test(q)) {
    return { tab: 'home', label: 'View Live Dashboard' };
  }
  return {};
}

function buildLocalGroundedReply(params: AskAssistantParams): AssistantMessage {
  const q = params.message.toLowerCase();
  const snap = params.snapshot;
  const sensitivity = params.preferences?.sensitivity_level ?? 'standard';
  const purifier = params.preferences?.indoor_purifier_available ?? false;
  const nav = inferSuggestedNavigation(params.message);
  const toolsUsed: string[] = [];

  if (/point|streak|stat|co2|profile/.test(q)) {
    toolsUsed.push('local_profile_stats');
    const text = params.profile
      ? `Your verified account stats: ${params.profile.total_points} points, ${params.profile.current_streak}-day streak, and ${Number(params.profile.estimated_co2_avoided_kg).toFixed(2)} kg estimated CO2 avoided.\n\n(Note: Live Gemini tool-calling activates once supabase/functions/ai-assistant is deployed with GEMINI_API_KEY.)`
      : `You are currently browsing in Guest mode, so personal points and streaks are not synced yet. Sign in from the Profile tab to track verified stats.`;

    return {
      id: `${Date.now()}-a`,
      role: 'assistant',
      text,
      source: 'local_tool_grounded',
      toolsUsed,
      suggestedTab: nav.tab ?? 'profile',
      suggestedTabLabel: nav.label ?? 'Open Profile',
      createdAtIso: new Date().toISOString(),
    };
  }

  if (!snap) {
    return {
      id: `${Date.now()}-a`,
      role: 'assistant',
      text: `Live environmental readings are not loaded yet. Select a location on the Home tab first so I can answer using real Open-Meteo AQI and weather data rather than guessing.\n\n${HEALTH_DISCLAIMER}`,
      source: 'local_tool_grounded',
      toolsUsed: ['check_location_state'],
      suggestedTab: 'home',
      suggestedTabLabel: 'Set Location on Home',
      createdAtIso: new Date().toISOString(),
    };
  }

  toolsUsed.push('live_open_meteo_snapshot');
  const recs = buildRuleSafeRecommendations(snap, sensitivity, purifier);
  const aqi = snap.aqi;
  const isRunOrExercise = /run|jog|cycl|workout|exercise|walk/.test(q);
  const isRouteQuery = /route|commute|30-minute|loop/.test(q);

  const lines: string[] = [
    `Based on live ${snap.dataSource} data for ${snap.locationLabel} (${snap.provenance === 'measured' ? 'Station' : 'Modelled Estimate'}): US AQI ${aqi ?? '--'}, PM2.5 ${snap.pm25 !== null ? `${snap.pm25.toFixed(1)} µg/m³` : '--'}, Temp ${snap.temperatureC !== null ? `${snap.temperatureC.toFixed(1)} °C` : '--'}, Wind ${snap.windSpeedKmh !== null ? `${snap.windSpeedKmh.toFixed(1)} km/h` : '--'}.`,
  ];

  if (isRunOrExercise) {
    const outdoorRec = recs.recommendations.find((r) => r.category === 'outdoor');
    if (outdoorRec) lines.push(`${outdoorRec.title}: ${outdoorRec.advice}`);
  } else if (/indoor|window|ventilat|air quality/.test(q)) {
    const indoorRec = recs.recommendations.find((r) => r.category === 'indoor');
    if (indoorRec) lines.push(`${indoorRec.title}: ${indoorRec.advice}`);
  } else {
    lines.push(recs.summary);
    for (const item of recs.recommendations.slice(0, 2)) {
      lines.push(`• ${item.title}: ${item.advice}`);
    }
  }

  if (isRouteQuery) {
    toolsUsed.push('route_safety_check');
    lines.push(
      'Open the Drive tab to compare Fast, Well-Balanced, and Peaceful alternatives scored with live segment exposure (requires Google Routes billing when active).'
    );
  }

  lines.push(
    `Gemini Edge Function status: awaiting deployment/GEMINI_API_KEY, so this reply uses deterministic safety rules on your live snapshot.\n\n${HEALTH_DISCLAIMER}`
  );

  return {
    id: `${Date.now()}-a`,
    role: 'assistant',
    text: lines.join('\n\n'),
    source: 'local_tool_grounded',
    toolsUsed,
    suggestedTab: nav.tab,
    suggestedTabLabel: nav.label,
    createdAtIso: new Date().toISOString(),
  };
}

/**
 * Creates a timestamped user message object for the assistant conversation log.
 */
export function createUserAssistantMessage(text: string): AssistantMessage {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-u`,
    role: 'user',
    text,
    createdAtIso: new Date().toISOString(),
  };
}

/**
 * Sends a prompt to the grounded `ai-assistant` Gemini Edge Function and falls back
 * transparently to a local snapshot-grounded response when the backend is unavailable.
 */
export async function askBreatheSafeAssistant(
  params: AskAssistantParams
): Promise<AssistantMessage> {
  const nav = inferSuggestedNavigation(params.message);

  if (supabase) {
    try {
      const { data, error } = await supabase.functions.invoke<{
        source?: 'gemini_ai';
        reply?: string;
        toolsUsed?: string[];
        generatedAtIso?: string;
        code?: string;
      }>('ai-assistant', {
        body: {
          message: params.message,
          history: params.history.map((m) => ({ role: m.role, text: m.text })),
          activeTab: params.activeTab,
          location: params.location
            ? {
                latitude: params.location.latitude,
                longitude: params.location.longitude,
                label: params.location.label,
              }
            : null,
        },
      });

      if (!error && data?.reply) {
        if (params.profile?.id) {
          supabase
            .from('activity_history')
            .insert({
              user_id: params.profile.id,
              activity_type: 'assistant_query',
              metadata: {
                active_tab: params.activeTab,
                tools_used: data.toolsUsed ?? [],
              },
            })
            .then(() => undefined, () => undefined);
        }

        return {
          id: `${Date.now()}-a`,
          role: 'assistant',
          text: data.reply,
          source: 'gemini_ai',
          toolsUsed: data.toolsUsed ?? [],
          suggestedTab: nav.tab,
          suggestedTabLabel: nav.label,
          createdAtIso: data.generatedAtIso ?? new Date().toISOString(),
        };
      }
    } catch {
      // Edge function not deployed yet; fall back transparently to local live data.
    }
  }

  return buildLocalGroundedReply(params);
}
