// Supabase Edge Function: ai-assistant
// Orchestrates Gemini structured function calling against real backend tools:
// - get_environmental_conditions (Open-Meteo + optional Google AQ)
// - get_recommended_challenges (Supabase vetted challenges filtered by AQI)
// - get_user_stats (Authenticated user's profile & preferences via RLS)
// - plan_low_exposure_route (Google Routes/Places if billed, else honest unavailable)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { callGeminiGenerateContent } from '../_shared/gemini.ts';

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface RequestBody {
  message: string;
  history?: ChatTurn[];
  activeTab?: string;
  location?: {
    latitude: number;
    longitude: number;
    label: string;
  } | null;
}

const TOOL_DECLARATIONS = [
  {
    name: 'get_environmental_conditions',
    description:
      'Fetch live air quality (US AQI, PM2.5, PM10) and weather (temperature, humidity, wind) for given coordinates.',
    parameters: {
      type: 'OBJECT',
      properties: {
        latitude: { type: 'NUMBER' },
        longitude: { type: 'NUMBER' },
      },
      required: ['latitude', 'longitude'],
    },
  },
  {
    name: 'get_recommended_challenges',
    description:
      'Fetch vetted sustainability and exposure-reduction challenges from the database filtered safely by current US AQI.',
    parameters: {
      type: 'OBJECT',
      properties: {
        current_aqi: { type: 'NUMBER' },
        category: { type: 'STRING' },
      },
    },
  },
  {
    name: 'get_user_stats',
    description:
      'Fetch the signed-in user profile totals (points, streak, estimated CO2 avoided) and respiratory preferences.',
    parameters: {
      type: 'OBJECT',
      properties: {},
    },
  },
  {
    name: 'plan_low_exposure_route',
    description:
      'Check live route availability and exposure guidance for Drive, Walk, Run, or Transit requests.',
    parameters: {
      type: 'OBJECT',
      properties: {
        mode: { type: 'STRING' },
        destination_query: { type: 'STRING' },
        duration_minutes: { type: 'NUMBER' },
      },
      required: ['mode'],
    },
  },
];

async function executeEnvTool(lat: number, lng: number) {
  const weatherUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
    `&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m&timezone=auto`;
  const aqUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lng}` +
    `&current=us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone&timezone=auto`;

  const [wRes, aRes] = await Promise.all([fetch(weatherUrl), fetch(aqUrl)]);
  if (!wRes.ok || !aRes.ok) {
    return { available: false, error: 'Open-Meteo unavailable' };
  }
  const [w, a] = await Promise.all([wRes.json(), aRes.json()]);
  return {
    available: true,
    source: 'Open-Meteo Weather & Air Quality (modelled regional estimate)',
    us_aqi: a.current?.us_aqi ?? null,
    pm2_5_ugm3: a.current?.pm2_5 ?? null,
    pm10_ugm3: a.current?.pm10 ?? null,
    temperature_c: w.current?.temperature_2m ?? null,
    humidity_pct: w.current?.relative_humidity_2m ?? null,
    wind_speed_kmh: w.current?.wind_speed_10m ?? null,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const geminiKey = Deno.env.get('GEMINI_API_KEY')?.trim();
    if (!geminiKey) {
      return jsonResponse({ code: 'GEMINI_UNCONFIGURED' }, 503);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnon = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const authHeader = req.headers.get('Authorization') ?? '';

    const sb =
      supabaseUrl && supabaseAnon
        ? createClient(supabaseUrl, supabaseAnon, {
            global: { headers: authHeader ? { Authorization: authHeader } : {} },
          })
        : null;

    const body = (await req.json()) as RequestBody;
    const userMessage = body.message?.trim();
    if (!userMessage) {
      return jsonResponse({ error: 'Message is required' }, 400);
    }

    const systemInstruction = [
      'You are BreatheSafe AI Assistant.',
      'ALWAYS call backend tools for live AQI, weather, challenges, user statistics, or route checks before answering questions that depend on them.',
      'NEVER fabricate AQI values, weather measurements, route distances, bus/metro schedules, or user points.',
      'Mandatory safety rules:',
      '- Never recommend outdoor running or cycling when US AQI > 125 (or > 100 for sensitive/asthma users); suggest indoor alternatives instead.',
      '- Recommend natural window ventilation ONLY when outdoor US AQI <= 75.',
      '- Never claim ordinary indoor plants significantly purify indoor air.',
      '- Never present guidance as medical advice; remind users that estimates are informational.',
      '- Never claim to award points or complete challenges via chat.',
      body.location
        ? `User active location: ${body.location.label} (${body.location.latitude}, ${body.location.longitude}). Active screen: ${body.activeTab ?? 'home'}.`
        : `User location is currently unset. Active screen: ${body.activeTab ?? 'home'}.`,
    ].join('\n');

    const contents: { role: string; parts: Record<string, unknown>[] }[] = (
      body.history ?? []
    )
      .slice(-6)
      .map((turn) => ({
        role: turn.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: turn.text }],
      }));

    contents.push({ role: 'user', parts: [{ text: userMessage }] });

    const toolsUsed: string[] = [];
    let finalReply = '';

    for (let step = 0; step < 4; step += 1) {
      const geminiRes = await callGeminiGenerateContent(geminiKey, {
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents,
        tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
        generationConfig: { temperature: 0.3 },
      });

      if (!geminiRes.ok || !geminiRes.data) {
        return jsonResponse(
          {
            code: 'GEMINI_UPSTREAM_ERROR',
            status: geminiRes.status,
            model: geminiRes.model,
            details: geminiRes.errorText,
          },
          502
        );
      }

      const geminiJson = geminiRes.data as {
        candidates?: {
          content?: {
            parts?: { text?: string; functionCall?: unknown }[];
          };
        }[];
      };
      const parts = geminiJson.candidates?.[0]?.content?.parts ?? [];
      const functionCalls = parts.filter(
        (p: { functionCall?: unknown }) => Boolean(p.functionCall)
      );

      if (functionCalls.length === 0) {
        finalReply = parts
          .map((p: { text?: string }) => p.text ?? '')
          .join('\n')
          .trim();
        break;
      }

      contents.push({ role: 'model', parts });
      const functionResponses: Record<string, unknown>[] = [];

      for (const callPart of functionCalls) {
        const fc = callPart.functionCall as {
          name: string;
          args?: Record<string, unknown>;
        };
        toolsUsed.push(fc.name);
        let result: unknown = { error: 'Unknown tool' };

        if (fc.name === 'get_environmental_conditions') {
          const lat = Number(fc.args?.latitude ?? body.location?.latitude);
          const lng = Number(fc.args?.longitude ?? body.location?.longitude);
          result =
            Number.isFinite(lat) && Number.isFinite(lng)
              ? await executeEnvTool(lat, lng)
              : { available: false, error: 'Coordinates unavailable' };
        } else if (fc.name === 'get_recommended_challenges') {
          if (!sb) {
            result = { available: false, error: 'Supabase not configured' };
          } else {
            const aqi =
              typeof fc.args?.current_aqi === 'number'
                ? fc.args.current_aqi
                : null;
            const { data } = await sb
              .from('challenges')
              .select('id, title, category, duration, points, max_safe_aqi, min_safe_aqi')
              .eq('is_active', true)
              .limit(15);
            const safe = (data ?? []).filter((c) => {
              if (aqi === null) return true;
              if (c.max_safe_aqi !== null && aqi > c.max_safe_aqi) return false;
              if (c.min_safe_aqi !== null && aqi < c.min_safe_aqi) return false;
              return true;
            });
            result = { challenges: safe.slice(0, 5) };
          }
        } else if (fc.name === 'get_user_stats') {
          if (!sb) {
            result = { authenticated: false };
          } else {
            const { data: authData } = await sb.auth.getUser();
            if (!authData.user) {
              result = { authenticated: false };
            } else {
              const [{ data: profile }, { data: prefs }] = await Promise.all([
                sb
                  .from('profiles')
                  .select(
                    'display_name, total_points, current_streak, estimated_co2_avoided_kg'
                  )
                  .eq('id', authData.user.id)
                  .maybeSingle(),
                sb
                  .from('user_preferences')
                  .select(
                    'sensitivity_level, preferred_commute_mode, indoor_purifier_available, aqi_alert_threshold'
                  )
                  .eq('user_id', authData.user.id)
                  .maybeSingle(),
              ]);
              result = { authenticated: true, profile, preferences: prefs };
            }
          }
        } else if (fc.name === 'plan_low_exposure_route') {
          const envData = body.location
            ? await executeEnvTool(body.location.latitude, body.location.longitude)
            : null;
          const googleKey = Deno.env.get('GOOGLE_MAPS_SERVER_KEY')?.trim();
          const mode = String(fc.args?.mode ?? 'walk');
          const durationMin = Number(fc.args?.duration_minutes ?? 30);
          const aqi =
            envData && 'us_aqi' in envData && typeof envData.us_aqi === 'number'
              ? envData.us_aqi
              : null;

          if (mode === 'run' && aqi !== null && aqi > 125) {
            result = {
              outdoor_run_safe: false,
              us_aqi: aqi,
              guidance:
                'Outdoor running is unsafe at this AQI. Recommend indoor workout alternatives and open the Drive tab only for non-exertion transit if needed.',
            };
          } else {
            result = {
              google_routes_configured: Boolean(googleKey),
              mode,
              requested_duration_min: durationMin,
              current_aqi: aqi,
              note: googleKey
                ? 'Direct the user to the Drive tab to compute and inspect live scored polylines.'
                : 'Google Routes live polyline computation requires GOOGLE_MAPS_SERVER_KEY billing; do not fabricate route distances or street names.',
            };
          }
        }

        functionResponses.push({
          functionResponse: {
            name: fc.name,
            response: { result },
          },
        });
      }

      contents.push({ role: 'user', parts: functionResponses });
    }

    return jsonResponse({
      source: 'gemini_ai',
      reply:
        finalReply ||
        'I could not complete a grounded response right now. Please retry.',
      toolsUsed: Array.from(new Set(toolsUsed)),
      generatedAtIso: new Date().toISOString(),
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unexpected server error' },
      500
    );
  }
});
