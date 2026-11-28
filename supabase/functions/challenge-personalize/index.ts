// Supabase Edge Function: challenge-personalize
// Uses Gemini on the backend to select & explain which vetted challenges from
// the database best fit the user's preferences and live environmental state.
// Never invents new challenges or awards points.

import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { callGeminiGenerateContent } from '../_shared/gemini.ts';

interface VettedChallengeSummary {
  id: string;
  title: string;
  category: string;
  duration: string;
  scope: string;
  min_safe_aqi: number | null;
  max_safe_aqi: number | null;
}

interface RequestBody {
  challenges: VettedChallengeSummary[];
  aqi: number | null;
  weatherSummary: string;
  sensitivityLevel?: string;
  preferredCommuteMode?: string;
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

    const body = (await req.json()) as RequestBody;
    const safePool = (body.challenges ?? []).filter((c) => {
      if (body.aqi === null) return true;
      if (c.max_safe_aqi !== null && body.aqi > c.max_safe_aqi) return false;
      if (c.min_safe_aqi !== null && body.aqi < c.min_safe_aqi) return false;
      return true;
    });

    if (safePool.length === 0) {
      return jsonResponse({ reasons: {} });
    }

    const systemInstruction = [
      'You are BreatheSafe Challenge Coach.',
      'Given ONLY the list of pre-vetted challenge IDs below and current environmental conditions,',
      'pick up to 4 most relevant challenge IDs and give a 1-sentence factual reason why each fits today.',
      'Never invent challenge IDs, points, or medical advice. Never recommend outdoor exercise if AQI > 100.',
      'Return ONLY JSON: {"reasons":{"<challenge_id>":"<short reason>"}}',
    ].join('\n');

    const geminiRes = await callGeminiGenerateContent(geminiKey, {
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: JSON.stringify({
                aqi: body.aqi,
                weather: body.weatherSummary,
                sensitivity_level: body.sensitivityLevel ?? 'standard',
                preferred_commute_mode:
                  body.preferredCommuteMode ?? 'transit',
                vetted_challenges: safePool,
              }),
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    });

    if (!geminiRes.ok || !geminiRes.data) {
      return jsonResponse(
        {
          code: 'GEMINI_UPSTREAM_ERROR',
          status: geminiRes.status,
          model: geminiRes.model,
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
    const validIds = new Set(safePool.map((c) => c.id));
    const reasons: Record<string, string> = {};

    if (parsed.reasons && typeof parsed.reasons === 'object') {
      for (const [id, text] of Object.entries(parsed.reasons)) {
        if (validIds.has(id) && typeof text === 'string' && text.trim()) {
          reasons[id] = text.trim();
        }
      }
    }

    return jsonResponse({ source: 'gemini_ai', reasons });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unexpected server error' },
      500
    );
  }
});
