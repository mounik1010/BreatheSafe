// Supabase Edge Function: env-intelligence
// Prioritizes free Open-Meteo Weather & Air Quality APIs so the dashboard works
// without Google Cloud billing. Optionally queries Google Air Quality API if
// GOOGLE_MAPS_SERVER_KEY is configured and billing is active.

import { corsHeaders, jsonResponse } from '../_shared/cors.ts';

interface RequestBody {
  latitude?: number;
  longitude?: number;
  locationLabel?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = (await req.json()) as RequestBody;
    const lat = Number(body.latitude);
    const lng = Number(body.longitude);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return jsonResponse({ error: 'Valid latitude and longitude required' }, 400);
    }

    const weatherUrl =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m` +
      `&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m&forecast_days=2&timezone=auto`;

    const aqUrl =
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lng}` +
      `&current=us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone&hourly=us_aqi,pm2_5,pm10&forecast_days=2&timezone=auto`;

    const googleServerKey = Deno.env.get('GOOGLE_MAPS_SERVER_KEY')?.trim();

    const googleAqPromise = googleServerKey
      ? fetch(
          `https://airquality.googleapis.com/v1/currentConditions:lookup?key=${encodeURIComponent(googleServerKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              location: { latitude: lat, longitude: lng },
              extraComputations: ['POLLUTANT_CONCENTRATION', 'DOMINANT_POLLUTANT_CONCENTRATION'],
            }),
          }
        ).catch(() => null)
      : Promise.resolve(null);

    const [weatherRes, aqRes, googleAqRes] = await Promise.all([
      fetch(weatherUrl),
      fetch(aqUrl),
      googleAqPromise,
    ]);

    if (!weatherRes.ok || !aqRes.ok) {
      return jsonResponse(
        {
          error: 'Upstream Open-Meteo service unavailable',
          weatherStatus: weatherRes.status,
          aqStatus: aqRes.status,
        },
        502
      );
    }

    const weatherData = await weatherRes.json();
    const aqData = await aqRes.json();

    let googleAqStatus: 'active' | 'unavailable_billing_or_key' | 'not_configured' =
      googleServerKey ? 'unavailable_billing_or_key' : 'not_configured';
    let googleAqi: number | null = null;
    let googlePm25: number | null = null;
    let googlePm10: number | null = null;

    if (googleAqRes && googleAqRes.ok) {
      const gJson = await googleAqRes.json();
      const uaqi = gJson.indexes?.find((i: { code?: string }) => i.code === 'uaqi');
      if (typeof uaqi?.aqi === 'number') {
        googleAqStatus = 'active';
        googleAqi = uaqi.aqi;
      }
      const pm25Obj = gJson.pollutants?.find((p: { code?: string }) => p.code === 'pm25');
      const pm10Obj = gJson.pollutants?.find((p: { code?: string }) => p.code === 'pm10');
      if (typeof pm25Obj?.concentration?.value === 'number') {
        googlePm25 = pm25Obj.concentration.value;
      }
      if (typeof pm10Obj?.concentration?.value === 'number') {
        googlePm10 = pm10Obj.concentration.value;
      }
    }

    const aqi = googleAqi ?? aqData.current?.us_aqi ?? null;
    const pm25 = googlePm25 ?? aqData.current?.pm2_5 ?? null;
    const pm10 = googlePm10 ?? aqData.current?.pm10 ?? null;

    return jsonResponse({
      locationLabel: body.locationLabel ?? `${lat.toFixed(3)}, ${lng.toFixed(3)}`,
      latitude: lat,
      longitude: lng,
      aqi,
      pm25,
      pm10,
      no2: aqData.current?.nitrogen_dioxide ?? null,
      o3: aqData.current?.ozone ?? null,
      temperatureC: weatherData.current?.temperature_2m ?? null,
      apparentTempC: weatherData.current?.apparent_temperature ?? null,
      humidityPct: weatherData.current?.relative_humidity_2m ?? null,
      windSpeedKmh: weatherData.current?.wind_speed_10m ?? null,
      windDirectionDeg: weatherData.current?.wind_direction_10m ?? null,
      weatherCode: weatherData.current?.weather_code ?? null,
      hourly: {
        time: aqData.hourly?.time ?? [],
        us_aqi: aqData.hourly?.us_aqi ?? [],
        pm2_5: aqData.hourly?.pm2_5 ?? [],
        pm10: aqData.hourly?.pm10 ?? [],
        temperature_2m: weatherData.hourly?.temperature_2m ?? [],
        relative_humidity_2m: weatherData.hourly?.relative_humidity_2m ?? [],
        wind_speed_10m: weatherData.hourly?.wind_speed_10m ?? [],
      },
      dataSource:
        googleAqStatus === 'active'
          ? 'Google Air Quality + Open-Meteo Weather'
          : 'Open-Meteo Weather & Air Quality',
      provenance: 'modelled_estimate',
      provenanceNote:
        googleAqStatus === 'active'
          ? 'Combines Google Air Quality estimates with Open-Meteo weather; regional models do not represent street-level sensors.'
          : 'Open-Meteo regional atmospheric model (~11 km grid). Treat as a modelled area estimate, not a street-level sensor.',
      googleAqStatus,
      fetchedAtIso: new Date().toISOString(),
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unexpected server error' },
      500
    );
  }
});
