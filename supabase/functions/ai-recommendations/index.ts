// Supabase Edge Function: ai-recommendations
// Calls Gemini on the backend using GEMINI_API_KEY and enforces strict
// health & safety validation on all environmental recommendations.

import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { callGeminiGenerateContent } from '../_shared/gemini.ts';

interface EnvPayload {
  locationLabel: string;
  aqi: number | null;
  pm25: number | null;
  pm10: number | null;
  temperatureC: number | null;
  humidityPct: number | null;
  windSpeedKmh: number | null;
  weatherSummary: string;
  dataSource: string;
  provenance: string;
}

interface RequestBody {
  snapshot: EnvPayload;
  sensitivityLevel?: string;
  indoorPurifierAvailable?: boolean;
  preferredCommuteMode?: string;
  timeOfDay?: string;
}

const SAFETY_DISCLAIMER =
  'Environmental guidance is informational only and does not constitute medical advice.';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const geminiKey = Deno.env.get('GEMINI_API_KEY')?.trim();
    if (!geminiKey) {
      return jsonResponse(
        {
          error: 'GEMINI_API_KEY not configured on backend',
          code: 'GEMINI_UNCONFIGURED',
        },
        503
      );
    }

    const body = (await req.json()) as RequestBody;
    const snap = body.snapshot;
    if (!snap) {
      return jsonResponse({ error: 'Environmental snapshot required' }, 400);
    }

    const sensitivity = body.sensitivityLevel ?? 'standard';
    const unsafeThreshold = sensitivity === 'standard' ? 125 : 100;
    const isOutdoorUnsafe = snap.aqi === null || snap.aqi > unsafeThreshold;
    const safeToVentilate = snap.aqi !== null && snap.aqi <= 75;

    const systemInstruction = [
      'You are BreatheSafe, an environmental health assistant.',
      'Use ONLY the provided environmental measurements/estimates. Never invent numbers.',
      'Mandatory safety rules:',
      `1. Current US AQI is ${snap.aqi ?? 'unknown'}. ${isOutdoorUnsafe ? 'OUTDOOR RUNNING AND CYCLING ARE UNSAFE — explicitly advise avoiding outdoor running/cycling and suggest indoor alternatives.' : 'Keep outdoor intensity proportionate to AQI.'}`,
      `2. ${safeToVentilate ? 'Natural window ventilation is acceptable.' : 'DO NOT recommend opening windows for ventilation because outdoor AQI is above 75.'}`,
      '3. NEVER claim that ordinary indoor houseplants significantly purify indoor air.',
      '4. Do NOT frame advice as medical diagnosis or medical prescription.',
      'Return ONLY valid JSON matching: {"outdoorActivityVerdict":"suitable|caution|avoid_vigorous_outdoor","summary":"string","recommendations":[{"category":"outdoor|indoor|commute|exposure","title":"string","advice":"string"}]}',
    ].join('\n');

    const prompt = JSON.stringify({
      location: snap.locationLabel,
      aqi: snap.aqi,
      pm25_ugm3: snap.pm25,
      pm10_ugm3: snap.pm10,
      temperature_c: snap.temperatureC,
      humidity_pct: snap.humidityPct,
      wind_kmh: snap.windSpeedKmh,
      weather: snap.weatherSummary,
      data_source: snap.dataSource,
      provenance: snap.provenance,
      sensitivity_level: sensitivity,
      indoor_purifier_available: Boolean(body.indoorPurifierAvailable),
      preferred_commute_mode: body.preferredCommuteMode ?? 'transit',
      time_of_day: body.timeOfDay ?? new Date().toISOString(),
    });

    const geminiRes = await callGeminiGenerateContent(geminiKey, {
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.3,
      },
    });

    if (!geminiRes.ok || !geminiRes.data) {
      return jsonResponse(
        {
          error: 'Gemini API request failed',
          status: geminiRes.status,
          model: geminiRes.model,
          details: geminiRes.errorText,
          code: 'GEMINI_UPSTREAM_ERROR',
        },
        502
      );
    }

    const geminiJson = geminiRes.data as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const rawText =
      geminiJson.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
    const parsed = JSON.parse(rawText);

    // Deterministic safety post-check to enforce rules even if LLM deviates
    let verdict = parsed.outdoorActivityVerdict;
    if (isOutdoorUnsafe) {
      verdict = 'avoid_vigorous_outdoor';
    } else if (!['suitable', 'caution', 'avoid_vigorous_outdoor'].includes(verdict)) {
      verdict = 'caution';
    }

    const sanitizedRecommendations = Array.isArray(parsed.recommendations)
      ? parsed.recommendations.filter(
          (item: { advice?: string }) =>
            typeof item?.advice === 'string' &&
            !/plant/i.test(item.advice)
        )
      : [];

    return jsonResponse({
      source: 'gemini_ai',
      generatedAtIso: new Date().toISOString(),
      outdoorActivityVerdict: verdict,
      summary:
        typeof parsed.summary === 'string'
          ? parsed.summary
          : `Conditions analyzed for ${snap.locationLabel}.`,
      recommendations: sanitizedRecommendations,
      disclaimer: SAFETY_DISCLAIMER,
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unexpected server error' },
      500
    );
  }
});
