import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import {
  askBreatheSafeAssistant,
  createUserAssistantMessage,
} from '../src/services/assistant.ts';
import {
  fetchChallengePersonalization,
  fetchChallengesBundle,
} from '../src/services/challenges.ts';
import {
  fetchEnvironmentalSnapshot,
  fetchRecommendations,
  loadCachedEnvironmentalSnapshot,
  searchCitiesOpenMeteo,
} from '../src/services/environment.ts';
import {
  computePollutionAwareRoutes,
  rerankRoutesOutcome,
  reverseGeocodePoint,
  searchDestinationPlaces,
} from '../src/services/routing.ts';
import {
  CO2_IMPACT_FORMULAS,
  fetchLeaderboard,
  fetchProfileStatistics,
} from '../src/services/social.ts';
import type { ChallengeRow, ProfileRow } from '../src/types/database.ts';
import type { EnvironmentalSnapshot } from '../src/types/environment.ts';
import type { RoutesComputationResult } from '../src/types/routing.ts';
import { getAqiCategory } from '../src/theme/tokens.ts';
import { ROUTE_ESTIMATION_DISCLAIMER } from '../src/utils/exposureScoring.ts';

interface MockSupabase {
  getSession?: () => Promise<{ data: { session: { user: { id: string } } | null } }>;
  invoke?: (
    name: string,
    options?: { body?: unknown }
  ) => Promise<{ data: unknown; error: Error | null }>;
  rpc?: (name: string, params?: unknown) => Promise<{ data: unknown; error: { code?: string; message: string } | null }>;
  from?: (table: string) => unknown;
}

interface TestGlobals {
  __TEST_SUPABASE_MOCK__?: MockSupabase;
  __TEST_ASYNC_STORAGE__?: Map<string, string>;
}

const g = globalThis as unknown as TestGlobals;
const originalFetch = globalThis.fetch;

afterEach(() => {
  g.__TEST_SUPABASE_MOCK__ = undefined;
  g.__TEST_ASYNC_STORAGE__?.clear();
  globalThis.fetch = originalFetch;
});

function makeSnapshot(aqi: number | null): EnvironmentalSnapshot {
  return {
    locationLabel: 'Bengaluru',
    latitude: 12.9716,
    longitude: 77.5946,
    aqi,
    aqiCategory: aqi !== null ? getAqiCategory(aqi) : null,
    pm25: aqi !== null ? 38.4 : null,
    pm10: aqi !== null ? 62.1 : null,
    no2: null,
    o3: null,
    temperatureC: 24.5,
    apparentTempC: 25.0,
    humidityPct: 58,
    windSpeedKmh: 9.2,
    windDirectionDeg: 180,
    windCompass: 'S',
    weatherSummary: 'Partly cloudy',
    hourlyForecast: [],
    dataSource: 'Open-Meteo Weather & Air Quality',
    provenance: 'modelled_estimate',
    provenanceNote: 'Regional atmospheric model.',
    googleAqStatus: 'not_configured',
    fetchedAtIso: new Date().toISOString(),
    alerts: [],
  };
}

test('environment service falls back cleanly to Open-Meteo and caches offline snapshot', async () => {
  g.__TEST_SUPABASE_MOCK__ = {
    invoke: async () => {
      throw new Error('edge function offline');
    },
  };

  let calls = 0;
  globalThis.fetch = (async (input: string | URL | Request) => {
    calls += 1;
    const url = typeof input === 'string' ? input : input.toString();
    if (url.includes('air-quality-api.open-meteo.com')) {
      return new Response(
        JSON.stringify({
          current: { us_aqi: 142, pm2_5: 55.2, pm10: 84.0, nitrogen_dioxide: 21, ozone: 44 },
          hourly: { time: [], us_aqi: [], pm2_5: [], pm10: [] },
        }),
        { status: 200 }
      );
    }
    return new Response(
      JSON.stringify({
        current: {
          temperature_2m: 26.3,
          apparent_temperature: 27.1,
          relative_humidity_2m: 62,
          wind_speed_10m: 6.4,
          wind_direction_10m: 90,
          weather_code: 2,
        },
        hourly: { time: [], temperature_2m: [], relative_humidity_2m: [], wind_speed_10m: [] },
      }),
      { status: 200 }
    );
  }) as typeof fetch;

  const snap = await fetchEnvironmentalSnapshot(
    { latitude: 12.9716, longitude: 77.5946, label: 'Bengaluru', source: 'gps' },
    101,
    'standard'
  );

  assert.equal(calls, 2);
  assert.equal(snap.aqi, 142);
  assert.equal(snap.windCompass, 'E');
  assert.ok(snap.alerts.some((a) => a.id === 'threshold-exceeded'));

  const cached = await loadCachedEnvironmentalSnapshot();
  assert.equal(cached?.locationLabel, 'Bengaluru');
  assert.equal(cached?.aqi, 142);
});

test('environment recommendations and city search validate inputs and fall back transparently', async () => {
  assert.deepEqual(await searchCitiesOpenMeteo('a'), []);

  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({
        results: [
          { id: 101, name: 'Pune', admin1: 'Maharashtra', country: 'India', latitude: 18.52, longitude: 73.85 },
        ],
      }),
      { status: 200 }
    )) as typeof fetch;

  const cities = await searchCitiesOpenMeteo('Pune');
  assert.equal(cities.length, 1);
  assert.equal(cities[0].name, 'Pune');

  g.__TEST_SUPABASE_MOCK__ = {
    invoke: async () => ({ data: null, error: new Error('Gemini key unset') }),
  };

  const recs = await fetchRecommendations({
    snapshot: makeSnapshot(165),
    sensitivityLevel: 'asthma_respiratory',
    indoorPurifierAvailable: true,
    preferredCommuteMode: 'transit',
  });
  assert.equal(recs.source, 'rule_engine');
  assert.equal(recs.outdoorActivityVerdict, 'avoid_vigorous_outdoor');
  assert.ok(recs.aiUnavailableReason);
});

test('routing service handles Places billing fallback, reverse geocode, classification, and reranking', async () => {
  g.__TEST_SUPABASE_MOCK__ = {
    invoke: async (name, opts) => {
      const body = opts?.body as { action?: string } | undefined;
      if (name === 'routes-scoring' && body?.action === 'search_places') {
        return {
          data: { status: 'unavailable_billing_or_key', message: 'Billing disabled' },
          error: null,
        };
      }
      if (name === 'routes-scoring' && body?.action === 'reverse_geocode') {
        return {
          data: { status: 'ok', label: 'MG Road, Bengaluru, India' },
          error: null,
        };
      }
      return { data: null, error: new Error('Edge unavailable') };
    },
  };

  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({
        results: [
          { id: 7, name: 'Mysuru', admin1: 'Karnataka', country: 'India', latitude: 12.2958, longitude: 76.6394 },
        ],
      }),
      { status: 200 }
    )) as typeof fetch;

  const placeRes = await searchDestinationPlaces('Mysuru');
  assert.equal(placeRes.googlePlacesStatus, 'unavailable_billing_or_key');
  assert.equal(placeRes.places[0]?.source, 'open_meteo_geocoding');

  const label = await reverseGeocodePoint({ latitude: 12.975, longitude: 77.605 });
  assert.equal(label, 'MG Road, Bengaluru, India');

  g.__TEST_SUPABASE_MOCK__ = {
    invoke: async () => ({
      data: {
        status: 'ok',
        message: 'Computed 2 routes',
        dataFreshnessIso: '2026-11-28T10:00:00.000Z',
        aqSource: 'Open-Meteo Air Quality',
        estimationDisclaimer: ROUTE_ESTIMATION_DISCLAIMER,
        missingDataWarnings: [],
        routes: [
          {
            id: 'fast',
            summary: 'Inner Ring Rd',
            distanceKm: 10,
            durationMin: 18,
            staticDurationMin: 16,
            trafficDelayMin: 2,
            exposureScore: 44,
            exposureBand: 'elevated',
            avgPm25: 50,
            avgPm10: 70,
            estimatedAqi: 130,
            confidence: 'moderate',
            coordinates: [],
            explanation: '',
          },
          {
            id: 'peaceful',
            summary: 'Cubbon Park Blvd',
            distanceKm: 11.4,
            durationMin: 24,
            staticDurationMin: 24,
            trafficDelayMin: 0,
            exposureScore: 18,
            exposureBand: 'moderate',
            avgPm25: 22,
            avgPm10: 35,
            estimatedAqi: 72,
            confidence: 'moderate',
            coordinates: [],
            explanation: '',
          },
        ],
      },
      error: null,
    }),
  };

  const computed = await computePollutionAwareRoutes({
    origin: { latitude: 12.97, longitude: 77.59 },
    destination: { latitude: 12.93, longitude: 77.62 },
    mode: 'drive',
  });
  assert.equal(computed.status, 'ok');
  assert.equal(computed.routes.length, 2);

  const rerankedFast = rerankRoutesOutcome(computed, 'fast', 'drive');
  assert.equal(rerankedFast.routes[0]?.id, 'fast');
  assert.ok(rerankedFast.routes[0]?.explanation.includes('fastest arrival'));

  // Non-fabrication check when edge throws
  g.__TEST_SUPABASE_MOCK__ = {
    invoke: async () => {
      throw new Error('network down');
    },
  };
  const offlineRoutes: RoutesComputationResult = await computePollutionAwareRoutes({
    origin: { latitude: 12.97, longitude: 77.59 },
    destination: { latitude: 12.93, longitude: 77.62 },
    mode: 'walk',
  });
  assert.equal(offlineRoutes.status, 'error');
  assert.equal(offlineRoutes.routes.length, 0);
});

test('assistant service stays grounded on live snapshot, refuses ungrounded fabrication, and formats user messages', async () => {
  const userMsg = createUserAssistantMessage('Should I run outside?');
  assert.equal(userMsg.role, 'user');

  // Edge offline + missing snapshot => refuses fabrication and suggests Home
  g.__TEST_SUPABASE_MOCK__ = {
    invoke: async () => ({ data: null, error: new Error('offline') }),
  };

  const noDataReply = await askBreatheSafeAssistant({
    message: 'Should I run outside?',
    history: [],
    activeTab: 'drive',
    location: null,
    snapshot: null,
    profile: null,
    preferences: null,
  });
  assert.equal(noDataReply.source, 'local_tool_grounded');
  assert.equal(noDataReply.suggestedTab, 'home');
  assert.ok(noDataReply.text.includes('rather than guessing'));

  // Stats query uses real verified profile fields
  const mockProfile = {
    id: 'u1',
    display_name: 'Mounik',
    total_points: 240,
    current_streak: 6,
    estimated_co2_avoided_kg: 14.5,
  } as ProfileRow;

  const statsReply = await askBreatheSafeAssistant({
    message: 'How many points and CO2 have I saved?',
    history: [],
    activeTab: 'profile',
    location: null,
    snapshot: makeSnapshot(65),
    profile: mockProfile,
    preferences: null,
  });
  assert.ok(statsReply.text.includes('240 points'));
  assert.ok(statsReply.text.includes('6-day streak'));
});

test('challenges and social services gracefully handle missing schema and RLS auth gates', async () => {
  g.__TEST_SUPABASE_MOCK__ = {
    from: () => {
      const chain = {
        select: () => chain,
        eq: () => chain,
        order: () => chain,
        returns: async () => ({
          data: null,
          error: { code: '42P01', message: 'relation "challenges" does not exist' },
        }),
      };
      return chain;
    },
  };

  const bundle = await fetchChallengesBundle();
  assert.equal(bundle.catalogSource, 'local_preview');
  assert.ok(bundle.challenges.length > 0);
  assert.ok(bundle.schemaWarning?.includes('migrations'));

  const personalization = await fetchChallengePersonalization(
    bundle.challenges.slice(0, 2) as ChallengeRow[],
    160,
    'Haze',
    'sensitive',
    'transit'
  );
  assert.equal(personalization.source, 'rule_engine');
  assert.equal(Object.keys(personalization.reasons).length, 2);

  g.__TEST_SUPABASE_MOCK__ = {
    getSession: async () => ({ data: { session: null } }),
  };
  const board = await fetchLeaderboard('all', 'weekly');
  assert.equal(board.requiresAuth, true);
  assert.deepEqual(board.entries, []);

  assert.ok(CO2_IMPACT_FORMULAS.length >= 4);
  const stats = await fetchProfileStatistics('user-1');
  assert.equal(stats.chartPoints.length, 7);
});
