import assert from 'node:assert/strict';
import test from 'node:test';

import type { ChallengeRow } from '../src/types/database.ts';
import type { EnvironmentalSnapshot } from '../src/types/environment.ts';
import { getChallengeSafetyBlockReason } from '../src/utils/challenges.ts';
import {
  buildRuleSafeRecommendations,
  computeEnvironmentalAlerts,
} from '../src/utils/environmental.ts';
import { classifyGoogleApiFailure } from '../supabase/functions/_shared/googleErrors.ts';
import {
  computeCongestionRatio,
  computeCorridorExposure,
  decodePolyline,
  deduplicateCandidateRoutes,
  parseSeconds,
  pickCorridorSamplePoints,
} from '../supabase/functions/_shared/routingMath.ts';

function makeEnv(overrides: Partial<EnvironmentalSnapshot>): EnvironmentalSnapshot {
  return {
    locationLabel: 'Delhi NCR',
    latitude: 28.6139,
    longitude: 77.209,
    aqi: 80,
    aqiCategory: null,
    pm25: 22,
    pm10: 45,
    no2: null,
    o3: null,
    temperatureC: 23,
    apparentTempC: 23,
    humidityPct: 50,
    windSpeedKmh: 10,
    windDirectionDeg: 270,
    windCompass: 'W',
    weatherSummary: 'Clear sky',
    hourlyForecast: [],
    dataSource: 'Open-Meteo Weather & Air Quality',
    provenance: 'modelled_estimate',
    provenanceNote: 'Regional estimate',
    googleAqStatus: 'not_configured',
    fetchedAtIso: new Date().toISOString(),
    alerts: [],
    ...overrides,
  };
}

test('edge routingMath decodes polylines, parses durations, and selects corridor sample points', () => {
  const decoded = decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@');
  assert.equal(decoded.length, 3);
  assert.ok(Math.abs(decoded[0].latitude - 38.5) < 0.001);

  assert.equal(parseSeconds('742s'), 742);
  assert.equal(parseSeconds(undefined), 0);
  assert.equal(parseSeconds('invalid'), 0);

  const origin = { latitude: 10, longitude: 20 };
  const dest = { latitude: 11, longitude: 21 };

  const sixCoords = Array.from({ length: 6 }, (_, i) => ({
    latitude: 10 + i * 0.2,
    longitude: 20 + i * 0.2,
  }));
  const fiveSamples = pickCorridorSamplePoints(sixCoords, origin, dest);
  assert.equal(fiveSamples.length, 5);
  assert.deepEqual(fiveSamples[0], sixCoords[0]);
  assert.deepEqual(fiveSamples[4], sixCoords[5]);

  const threeSamples = pickCorridorSamplePoints(sixCoords.slice(0, 3), origin, dest);
  assert.equal(threeSamples.length, 3);

  const twoFallback = pickCorridorSamplePoints([origin], origin, dest);
  assert.deepEqual(twoFallback, [origin, dest]);
});

test('edge routingMath computes congestion ratios, exposure bands, missing-PM handling, and route deduplication', () => {
  const congestion = computeCongestionRatio([
    { speed: 'NORMAL' },
    { speed: 'SLOW' },
    { speed: 'TRAFFIC_JAM' },
    { speed: 'NORMAL' },
  ]);
  assert.equal(congestion, 0.75);
  assert.equal(computeCongestionRatio([]), 0);

  // Missing PM data returns null score and unavailable band
  const missing = computeCorridorExposure({
    avgPm25: null,
    avgPm10: null,
    durationMin: 25,
    staticDurationMin: 20,
    congestionRatio: 0.4,
    mode: 'drive',
  });
  assert.deepEqual(missing, { exposureScore: null, exposureBand: 'unavailable' });

  // Running ventilation multiplier yields higher exposure than transit/drive on same PM
  const runScore = computeCorridorExposure({
    avgPm25: 35,
    avgPm10: 50,
    durationMin: 30,
    staticDurationMin: 30,
    congestionRatio: 0,
    mode: 'run',
  });
  const transitScore = computeCorridorExposure({
    avgPm25: 35,
    avgPm10: 50,
    durationMin: 30,
    staticDurationMin: 30,
    congestionRatio: 0,
    mode: 'transit',
  });
  assert.ok((runScore.exposureScore ?? 0) > (transitScore.exposureScore ?? 0));

  // Deduplicates identical corridors in same 300 m bucket while keeping distinct arterial vs highway
  const deduped = deduplicateCandidateRoutes([
    { description: 'Outer Ring Rd', distanceMeters: 10100 },
    { description: 'Outer Ring Rd', distanceMeters: 10050 },
    { description: 'Old Airport Rd', distanceMeters: 10800 },
  ]);
  assert.equal(deduped.length, 2);
});

test('safety edge cases handle null AQI, sensitive thresholds, stagnant smog alerts, and anti-plant-myth indoor guidance', () => {
  const missingAlerts = computeEnvironmentalAlerts(null, null, null, 101, 'standard');
  assert.equal(missingAlerts[0]?.id, 'missing-aqi');

  // Sensitive user gets an earlier threshold alert than user threshold 120 (clamped to 100)
  const sensitiveAlerts = computeEnvironmentalAlerts(105, 42, 3.2, 120, 'asthma_respiratory');
  assert.ok(sensitiveAlerts.some((a) => a.id === 'threshold-exceeded'));
  assert.ok(sensitiveAlerts.some((a) => a.id === 'stagnant-inversion'));

  // Missing AQI recommendations never declare outdoor workouts "suitable"
  const unknownRecs = buildRuleSafeRecommendations(makeEnv({ aqi: null, pm25: null }), 'standard', false);
  assert.equal(unknownRecs.outdoorActivityVerdict, 'caution');

  // High AQI guidance forbids outdoor running, keeps windows sealed, and never repeats plant purification myths
  const highAqiRecs = buildRuleSafeRecommendations(makeEnv({ aqi: 185, pm25: 95 }), 'sensitive', true);
  assert.equal(highAqiRecs.outdoorActivityVerdict, 'avoid_vigorous_outdoor');
  const combinedAdvice = highAqiRecs.recommendations.map((r) => `${r.title} ${r.advice}`).join(' ');
  assert.ok(!/houseplant|indoor plant/i.test(combinedAdvice));
  assert.ok(/HEPA/i.test(combinedAdvice));

  // Sensitive challenge gate clamps outdoor challenge max AQI to <= 90
  const outdoorRun: ChallengeRow = {
    id: 'run-outdoor',
    title: 'Outdoor Walk / Run',
    description: 'Walk 20m outdoors',
    category: 'transportation',
    duration: 'daily',
    scope: 'individual',
    points: 20,
    co2_impact_kg: 0.4,
    is_outdoor: true,
    min_safe_aqi: null,
    max_safe_aqi: 120,
    is_active: true,
  };
  assert.equal(getChallengeSafetyBlockReason(outdoorRun, 95, 'standard'), null);
  assert.ok(getChallengeSafetyBlockReason(outdoorRun, 95, 'elderly_child') !== null);
});

test('edge googleErrors helper classifies billing/quota vs transient HTTP failures accurately', () => {
  const billing403 = classifyGoogleApiFailure('Google Routes API', 403, 'PERMISSION_DENIED');
  assert.equal(billing403.status, 'unavailable_billing_or_key');
  assert.equal(billing403.isBillingOrQuota, true);
  assert.ok(billing403.message.includes('billing or quota'));

  const quotaBody = classifyGoogleApiFailure('Google Places API', 400, 'Quota exceeded for billing account');
  assert.equal(quotaBody.status, 'unavailable_billing_or_key');

  const transient502 = classifyGoogleApiFailure('Google Routes API', 502, 'Bad Gateway');
  assert.equal(transient502.status, 'error');
  assert.equal(transient502.isBillingOrQuota, false);
  assert.equal(transient502.message, 'Google Routes API error (502)');
});
