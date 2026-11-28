import AsyncStorage from '@react-native-async-storage/async-storage';

import { supabase } from '@/services/supabase';
import { getAqiCategory } from '@/theme/tokens';
import type { SensitivityLevel } from '@/types/database';
import type {
  CitySearchResult,
  EnvironmentalSnapshot,
  HourlyForecastPoint,
  LocationSelection,
  RecommendationRequestContext,
  RecommendationsPayload,
} from '@/types/environment';
import {
  buildRuleSafeRecommendations,
  computeEnvironmentalAlerts,
  degreesToCompass,
  weatherCodeToLabel,
} from '@/utils/environmental';

const SNAPSHOT_CACHE_KEY = 'breathesafe.last_env_snapshot';

interface EdgeEnvResponse {
  locationLabel: string;
  latitude: number;
  longitude: number;
  aqi: number | null;
  pm25: number | null;
  pm10: number | null;
  no2: number | null;
  o3: number | null;
  temperatureC: number | null;
  apparentTempC: number | null;
  humidityPct: number | null;
  windSpeedKmh: number | null;
  windDirectionDeg: number | null;
  weatherCode: number | null;
  hourly: {
    time?: string[];
    us_aqi?: (number | null)[];
    pm2_5?: (number | null)[];
    pm10?: (number | null)[];
    temperature_2m?: (number | null)[];
    relative_humidity_2m?: (number | null)[];
    wind_speed_10m?: (number | null)[];
  };
  dataSource: string;
  provenance: 'measured' | 'modelled_estimate';
  provenanceNote: string;
  googleAqStatus: 'active' | 'unavailable_billing_or_key' | 'not_configured';
  fetchedAtIso: string;
}

function buildHourlyForecast(
  hourly: EdgeEnvResponse['hourly']
): HourlyForecastPoint[] {
  const times = hourly.time ?? [];
  const nowMs = Date.now();
  const points: HourlyForecastPoint[] = [];

  for (let i = 0; i < times.length && points.length < 12; i += 1) {
    const t = times[i];
    const tMs = new Date(t).getTime();
    if (Number.isNaN(tMs) || tMs < nowMs - 3600000) continue;
    points.push({
      timeIso: t,
      aqi: hourly.us_aqi?.[i] ?? null,
      pm25: hourly.pm2_5?.[i] ?? null,
      pm10: hourly.pm10?.[i] ?? null,
      temperatureC: hourly.temperature_2m?.[i] ?? null,
      humidityPct: hourly.relative_humidity_2m?.[i] ?? null,
      windSpeedKmh: hourly.wind_speed_10m?.[i] ?? null,
    });
  }

  return points;
}

function mapRawToSnapshot(
  raw: EdgeEnvResponse,
  aqiThreshold: number,
  sensitivity: SensitivityLevel
): EnvironmentalSnapshot {
  const alerts = computeEnvironmentalAlerts(
    raw.aqi,
    raw.pm25,
    raw.windSpeedKmh,
    aqiThreshold,
    sensitivity
  );

  return {
    locationLabel: raw.locationLabel,
    latitude: raw.latitude,
    longitude: raw.longitude,
    aqi: raw.aqi,
    aqiCategory: raw.aqi !== null ? getAqiCategory(raw.aqi) : null,
    pm25: raw.pm25,
    pm10: raw.pm10,
    no2: raw.no2,
    o3: raw.o3,
    temperatureC: raw.temperatureC,
    apparentTempC: raw.apparentTempC,
    humidityPct: raw.humidityPct,
    windSpeedKmh: raw.windSpeedKmh,
    windDirectionDeg: raw.windDirectionDeg,
    windCompass: degreesToCompass(raw.windDirectionDeg),
    weatherSummary: weatherCodeToLabel(raw.weatherCode),
    dataSource: raw.dataSource,
    provenance: raw.provenance,
    provenanceNote: raw.provenanceNote,
    googleAqStatus: raw.googleAqStatus,
    fetchedAtIso: raw.fetchedAtIso,
    alerts,
    hourlyForecast: buildHourlyForecast(raw.hourly),
  };
}

async function fetchDirectOpenMeteo(
  location: LocationSelection
): Promise<EdgeEnvResponse> {
  const lat = location.latitude;
  const lng = location.longitude;

  const weatherUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m` +
    `&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m&forecast_days=2&timezone=auto`;

  const aqUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lng}` +
    `&current=us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone&hourly=us_aqi,pm2_5,pm10&forecast_days=2&timezone=auto`;

  const [weatherRes, aqRes] = await Promise.all([
    fetch(weatherUrl),
    fetch(aqUrl),
  ]);

  if (!weatherRes.ok || !aqRes.ok) {
    throw new Error(
      `Open-Meteo returned HTTP ${weatherRes.status}/${aqRes.status}`
    );
  }

  const [weatherJson, aqJson] = await Promise.all([
    weatherRes.json(),
    aqRes.json(),
  ]);

  return {
    locationLabel: location.label,
    latitude: lat,
    longitude: lng,
    aqi: aqJson.current?.us_aqi ?? null,
    pm25: aqJson.current?.pm2_5 ?? null,
    pm10: aqJson.current?.pm10 ?? null,
    no2: aqJson.current?.nitrogen_dioxide ?? null,
    o3: aqJson.current?.ozone ?? null,
    temperatureC: weatherJson.current?.temperature_2m ?? null,
    apparentTempC: weatherJson.current?.apparent_temperature ?? null,
    humidityPct: weatherJson.current?.relative_humidity_2m ?? null,
    windSpeedKmh: weatherJson.current?.wind_speed_10m ?? null,
    windDirectionDeg: weatherJson.current?.wind_direction_10m ?? null,
    weatherCode: weatherJson.current?.weather_code ?? null,
    hourly: {
      time: aqJson.hourly?.time ?? [],
      us_aqi: aqJson.hourly?.us_aqi ?? [],
      pm2_5: aqJson.hourly?.pm2_5 ?? [],
      pm10: aqJson.hourly?.pm10 ?? [],
      temperature_2m: weatherJson.hourly?.temperature_2m ?? [],
      relative_humidity_2m: weatherJson.hourly?.relative_humidity_2m ?? [],
      wind_speed_10m: weatherJson.hourly?.wind_speed_10m ?? [],
    },
    dataSource: 'Open-Meteo Weather & Air Quality',
    provenance: 'modelled_estimate',
    provenanceNote:
      'Open-Meteo regional atmospheric model (~11 km grid). Modelled area estimate, not a street-level sensor.',
    googleAqStatus: 'not_configured',
    fetchedAtIso: new Date().toISOString(),
  };
}

/**
 * Fetches a live environmental snapshot via the `env-intelligence` Edge Function
 * with automatic direct Open-Meteo fallback, computes personalized alerts, and caches it locally.
 */
export async function fetchEnvironmentalSnapshot(
  location: LocationSelection,
  aqiThreshold = 101,
  sensitivity: SensitivityLevel = 'standard'
): Promise<EnvironmentalSnapshot> {
  let raw: EdgeEnvResponse | null = null;

  if (supabase) {
    try {
      const { data, error } = await supabase.functions.invoke<EdgeEnvResponse>(
        'env-intelligence',
        {
          body: {
            latitude: location.latitude,
            longitude: location.longitude,
            locationLabel: location.label,
          },
        }
      );
      if (!error && data && typeof data.fetchedAtIso === 'string') {
        raw = data;
      }
    } catch {
      // Edge Function may not be deployed yet; prioritize Open-Meteo directly.
    }
  }

  if (!raw) {
    raw = await fetchDirectOpenMeteo(location);
  }

  const snapshot = mapRawToSnapshot(raw, aqiThreshold, sensitivity);
  AsyncStorage.setItem(SNAPSHOT_CACHE_KEY, JSON.stringify(snapshot)).catch(
    () => undefined
  );
  return snapshot;
}

/**
 * Reads the most recently cached offline environmental snapshot from AsyncStorage.
 */
export async function loadCachedEnvironmentalSnapshot(): Promise<EnvironmentalSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(SNAPSHOT_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as EnvironmentalSnapshot;
  } catch {
    return null;
  }
}

/**
 * Fetches Gemini-powered health guidance from `ai-recommendations`, falling back
 * deterministically to rule-validated guidance if the Edge Function is unavailable.
 */
export async function fetchRecommendations(
  ctx: RecommendationRequestContext
): Promise<RecommendationsPayload> {
  if (supabase) {
    try {
      const { data, error } =
        await supabase.functions.invoke<RecommendationsPayload>(
          'ai-recommendations',
          {
            body: {
              snapshot: {
                locationLabel: ctx.snapshot.locationLabel,
                aqi: ctx.snapshot.aqi,
                pm25: ctx.snapshot.pm25,
                pm10: ctx.snapshot.pm10,
                temperatureC: ctx.snapshot.temperatureC,
                humidityPct: ctx.snapshot.humidityPct,
                windSpeedKmh: ctx.snapshot.windSpeedKmh,
                weatherSummary: ctx.snapshot.weatherSummary,
                dataSource: ctx.snapshot.dataSource,
                provenance: ctx.snapshot.provenance,
              },
              sensitivityLevel: ctx.sensitivityLevel,
              indoorPurifierAvailable: ctx.indoorPurifierAvailable,
              preferredCommuteMode: ctx.preferredCommuteMode,
              timeOfDay: new Date().toLocaleTimeString(),
            },
          }
        );

      if (!error && data && Array.isArray(data.recommendations)) {
        return data;
      }
    } catch {
      // Fall through transparently to deterministic safety engine.
    }
  }

  return buildRuleSafeRecommendations(
    ctx.snapshot,
    ctx.sensitivityLevel,
    ctx.indoorPurifierAvailable,
    'Gemini backend Edge Function is not deployed or GEMINI_API_KEY is unset. Showing deterministic safety-validated guidance based on live readings.'
  );
}

/**
 * Searches matching global cities using the Open-Meteo geocoding endpoint without billing.
 */
export async function searchCitiesOpenMeteo(
  query: string
): Promise<CitySearchResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=6&language=en&format=json`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`City search failed (${res.status})`);
  }
  const data = await res.json();
  const results = Array.isArray(data.results) ? data.results : [];
  return results.map(
    (r: {
      id: number;
      name: string;
      admin1?: string;
      country?: string;
      latitude: number;
      longitude: number;
    }) => ({
      id: r.id,
      name: r.name,
      admin1: r.admin1,
      country: r.country ?? '',
      latitude: r.latitude,
      longitude: r.longitude,
    })
  );
}
