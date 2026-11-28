// Shared Gemini API helper for Supabase Edge Functions.
// Rotates across Flash models on 404 (not found), 429 (rate limit), or
// 5xx (temporary high demand / unavailable), and dynamically discovers
// available generateContent models via ListModels if needed.

const PREFERRED_MODELS = [
  'gemini-2.5-flash',
  'gemini-3.6-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-2.0-flash',
];

let cachedWorkingModel: string | null = null;

async function discoverFlashModels(apiKey: string): Promise<string[]> {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
    );
    if (!res.ok) return [];
    const data = await res.json();
    const models = Array.isArray(data.models) ? data.models : [];
    return models
      .filter(
        (m: { name?: string; supportedGenerationMethods?: string[] }) =>
          typeof m.name === 'string' &&
          m.name.includes('flash') &&
          !m.name.includes('image') &&
          !m.name.includes('tts') &&
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes('generateContent')
      )
      .map((m: { name: string }) => m.name.replace(/^models\//, ''));
  } catch {
    return [];
  }
}

function isRetryableModelStatus(status: number): boolean {
  return status === 404 || status === 429 || status >= 500;
}

export async function callGeminiGenerateContent(
  apiKey: string,
  payload: Record<string, unknown>
): Promise<{
  ok: boolean;
  status: number;
  model: string;
  data?: Record<string, unknown>;
  errorText?: string;
}> {
  const candidates = cachedWorkingModel
    ? [cachedWorkingModel, ...PREFERRED_MODELS.filter((m) => m !== cachedWorkingModel)]
    : [...PREFERRED_MODELS];

  let lastStatus = 502;
  let lastModel = candidates[0];
  let lastError = 'No Gemini model succeeded';

  for (const model of candidates) {
    lastModel = model;
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );

    if (res.ok) {
      cachedWorkingModel = model;
      return {
        ok: true,
        status: res.status,
        model,
        data: (await res.json()) as Record<string, unknown>,
      };
    }

    lastStatus = res.status;
    lastError = await res.text();
    if (!isRetryableModelStatus(res.status)) {
      return { ok: false, status: res.status, model, errorText: lastError };
    }
  }

  const discovered = await discoverFlashModels(apiKey);
  for (const model of discovered) {
    if (candidates.includes(model)) continue;
    lastModel = model;
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );
    if (res.ok) {
      cachedWorkingModel = model;
      return {
        ok: true,
        status: res.status,
        model,
        data: (await res.json()) as Record<string, unknown>,
      };
    }
    lastStatus = res.status;
    lastError = await res.text();
    if (!isRetryableModelStatus(res.status)) {
      return { ok: false, status: res.status, model, errorText: lastError };
    }
  }

  return {
    ok: false,
    status: lastStatus,
    model: lastModel,
    errorText: lastError,
  };
}
