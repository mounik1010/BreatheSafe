import assert from 'node:assert/strict';
import test from 'node:test';

import type { ChallengeRow } from '../src/types/database';
import type { EnvironmentalSnapshot } from '../src/types/environment';
import type { ScoredRouteOption } from '../src/types/routing';
import {
  getChallengeSafetyBlockReason,
  getPeriodKey,
} from '../src/utils/challenges';
import {
  buildRuleSafeRecommendations,
  computeEnvironmentalAlerts,
  degreesToCompass,
} from '../src/utils/environmental';
import {
  buildExternalNavigationUrl,
  classifyAndSortRoutes,
  computeRouteExposureScore,
  decodePolyline,
  generateRunningLoopWaypoints,
  rankRoutesByPreference,
} from '../src/utils/exposureScoring';

function makeSnapshot(aqi: number | null, pm25: number | null): EnvironmentalSnapshot {
  return {
    locationLabel: 'Test City',
    latitude: 28.6139,
    longitude: 77.209,
    aqi,
    aqiCategory: 'unhealthy',
    pm25,
    pm10: pm25 !== null ? pm25 * 1.4 : null,
    no2: 20,
    o3: 30,
    temperatureC: 18,
    apparentTempC: 17,
    humidityPct: 55,
    windSpeedKmh: 4,
    windDirectionDeg: 315,
    windCompass: degreesToCompass(315),
    weatherSummary: 'Clear sky',
    dataSource: 'Open-Meteo Weather & Air Quality',
    provenance: 'modelled_estimate',
    provenanceNote: 'Regional model',
    googleAqStatus: 'not_configured',
    fetchedAtIso: '2026-11-26T06:00:00.000Z',
    alerts: [],
    hourlyForecast: [],
  };
}

test('Rule safety engine blocks outdoor exercise and ventilation during unsafe AQI', () => {
  const highAqi = makeSnapshot(185, 82);
  const recs = buildRuleSafeRecommendations(highAqi, 'standard', true);

  assert.equal(recs.outdoorActivityVerdict, 'avoid_vigorous_outdoor');
  assert.equal(recs.source, 'rule_engine');
  assert.ok(recs.disclaimer.toLowerCase().includes('not constitute medical advice'));

  const indoorRec = recs.recommendations.find((r) => r.category === 'indoor');
  assert.ok(indoorRec);
  assert.ok(indoorRec.advice.toLowerCase().includes('keep windows'));
  assert.ok(!JSON.stringify(recs).toLowerCase().includes('plant'));
});

test('Rule safety engine permits ventilation and outdoor activity during good AQI', () => {
  const goodAqi = makeSnapshot(32, 7.5);
  const recs = buildRuleSafeRecommendations(goodAqi, 'standard', false);

  assert.equal(recs.outdoorActivityVerdict, 'suitable');
  const indoorRec = recs.recommendations.find((r) => r.category === 'indoor');
  assert.ok(indoorRec);
  assert.ok(indoorRec.advice.toLowerCase().includes('ventilation'));
});

test('Environmental alerts detect stagnant low-wind inversion episodes', () => {
  const alerts = computeEnvironmentalAlerts(160, 48, 3.5, 101, 'sensitive');
  assert.ok(alerts.some((a) => a.id === 'threshold-exceeded'));
  assert.ok(alerts.some((a) => a.id === 'stagnant-inversion'));
});

test('Exposure scoring returns null on missing PM data and ranks preferences properly', () => {
  const missingScore = computeRouteExposureScore({
    pm25: null,
    pm10: null,
    durationMin: 20,
    staticDurationMin: 20,
    mode: 'drive',
  });
  assert.equal(missingScore, null);

  const scoreDrive = computeRouteExposureScore({
    pm25: 60,
    pm10: 90,
    durationMin: 30,
    staticDurationMin: 20,
    mode: 'drive',
  });
  assert.ok(scoreDrive !== null && scoreDrive > 0);

  const routes: ScoredRouteOption[] = [
    {
      id: 'fast-polluted',
      summary: 'Highway',
      distanceKm: 10,
      durationMin: 18,
      staticDurationMin: 15,
      trafficDelayMin: 3,
      exposureScore: 42,
      exposureBand: 'elevated',
      avgPm25: 80,
      avgPm10: 110,
      estimatedAqi: 160,
      confidence: 'moderate',
      coordinates: [],
      explanation: '',
      transitSteps: [],
      walkingTransferMin: null,
    },
    {
      id: 'quiet-longer',
      summary: 'Parkway',
      distanceKm: 11,
      durationMin: 26,
      staticDurationMin: 25,
      trafficDelayMin: 1,
      exposureScore: 15,
      exposureBand: 'moderate',
      avgPm25: 30,
      avgPm10: 50,
      estimatedAqi: 88,
      confidence: 'moderate',
      coordinates: [],
      explanation: '',
      transitSteps: [],
      walkingTransferMin: null,
    },
  ];

  assert.equal(rankRoutesByPreference(routes, 'fast')[0].id, 'fast-polluted');
  assert.equal(rankRoutesByPreference(routes, 'peaceful')[0].id, 'quiet-longer');

  const classified = classifyAndSortRoutes(
    [
      ...routes,
      {
        id: 'middle-balanced',
        summary: 'Arterial Rd',
        distanceKm: 10.5,
        durationMin: 21,
        staticDurationMin: 19,
        trafficDelayMin: 2,
        exposureScore: 22,
        exposureBand: 'moderate',
        avgPm25: 45,
        avgPm10: 65,
        estimatedAqi: 120,
        confidence: 'moderate',
        coordinates: [],
        explanation: '',
        transitSteps: [],
        walkingTransferMin: null,
      },
      {
        id: 'extra-alt',
        summary: 'Outer Detour',
        distanceKm: 15,
        durationMin: 34,
        staticDurationMin: 30,
        trafficDelayMin: 4,
        exposureScore: 38,
        exposureBand: 'elevated',
        avgPm25: 55,
        avgPm10: 80,
        estimatedAqi: 135,
        confidence: 'moderate',
        coordinates: [],
        explanation: '',
        transitSteps: [],
        walkingTransferMin: null,
      },
    ],
    'drive'
  );

  assert.equal(classified[0].id, 'quiet-longer');
  assert.ok(classified[0].classifications?.includes('peaceful'));
  assert.ok(
    classified.find((r) => r.id === 'middle-balanced')?.classifications?.includes('balanced')
  );
  assert.ok(
    classified.find((r) => r.id === 'fast-polluted')?.classifications?.includes('fast')
  );
  assert.ok(
    classified.find((r) => r.id === 'extra-alt')?.classifications?.includes('alternative')
  );
});

test('Polyline decoder, running loop generator, and external nav URL work cleanly', () => {
  const pts = decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@');
  assert.equal(pts.length, 3);
  assert.ok(Math.abs(pts[0].latitude - 38.5) < 0.01);

  const [wp1, wp2] = generateRunningLoopWaypoints(
    { latitude: 28.6139, longitude: 77.209 },
    5
  );
  assert.notEqual(wp1.latitude, wp2.latitude);

  const navUrl = buildExternalNavigationUrl(
    { latitude: 28.61, longitude: 77.2 },
    { latitude: 28.65, longitude: 77.25 },
    'transit'
  );
  assert.ok(navUrl.includes('travelmode=transit'));
});

test('Challenge safety gate blocks outdoor walk challenge in unhealthy AQI', () => {
  const walkChallenge: ChallengeRow = {
    id: 'tr-clean-walk-commute',
    title: 'Clean-Air Walkable Errand',
    description: 'Walk under 2 km',
    category: 'transportation',
    difficulty: 'easy',
    duration: 'daily',
    scope: 'individual',
    completion_criteria: 'Walk under 2 km',
    points: 35,
    min_safe_aqi: null,
    max_safe_aqi: 100,
    estimated_co2_kg: 0.36,
    impact_formula_note: null,
    is_active: true,
  };

  assert.ok(getChallengeSafetyBlockReason(walkChallenge, 155, 'standard'));
  assert.equal(getChallengeSafetyBlockReason(walkChallenge, 65, 'standard'), null);
  assert.match(getPeriodKey('daily'), /^\d{4}-\d{2}-\d{2}$/);
  assert.match(getPeriodKey('weekly'), /^\d{4}-W\d{2}$/);
  assert.match(getPeriodKey('monthly'), /^\d{4}-\d{2}$/);
});
