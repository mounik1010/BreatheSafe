import { AqiPalette, getAqiCategory } from '@/theme/tokens';
import type { SensitivityLevel } from '@/types/database';
import type {
  EnvironmentalAlert,
  EnvironmentalSnapshot,
  RecommendationItem,
  RecommendationsPayload,
} from '@/types/environment';

const COMPASS_POINTS = [
  'N',
  'NNE',
  'NE',
  'ENE',
  'E',
  'ESE',
  'SE',
  'SSE',
  'S',
  'SSW',
  'SW',
  'WSW',
  'W',
  'WNW',
  'NW',
  'NNW',
];

export function degreesToCompass(degrees: number | null): string {
  if (degrees === null || Number.isNaN(degrees)) return '--';
  const normalized = ((degrees % 360) + 360) % 360;
  const idx = Math.round(normalized / 22.5) % 16;
  return COMPASS_POINTS[idx];
}

export function weatherCodeToLabel(code: number | null): string {
  if (code === null) return 'Weather unavailable';
  if (code === 0) return 'Clear sky';
  if (code <= 3) return 'Partly cloudy';
  if (code === 45 || code === 48) return 'Fog / winter mist';
  if (code >= 51 && code <= 57) return 'Drizzle';
  if (code >= 61 && code <= 67) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Rain showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Mixed conditions';
}

export function formatRelativeFreshness(isoString: string): string {
  const diffMs = Date.now() - new Date(isoString).getTime();
  if (Number.isNaN(diffMs) || diffMs < 0) return 'Just now';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ago`;
}

export function computeEnvironmentalAlerts(
  aqi: number | null,
  pm25: number | null,
  windSpeedKmh: number | null,
  aqiThreshold: number,
  sensitivity: SensitivityLevel
): EnvironmentalAlert[] {
  const alerts: EnvironmentalAlert[] = [];

  if (aqi === null) {
    alerts.push({
      id: 'missing-aqi',
      severity: 'info',
      title: 'Air Quality Reading Unavailable',
      message:
        'Live AQI is currently unavailable for these coordinates. Retry when connectivity returns.',
    });
    return alerts;
  }

  const effectiveLimit =
    sensitivity === 'standard' ? aqiThreshold : Math.min(aqiThreshold, 100);

  if (aqi > 200) {
    alerts.push({
      id: 'severe-aqi',
      severity: 'danger',
      title: 'Severe Pollution Episode',
      message: `US AQI is ${aqi} (${AqiPalette[getAqiCategory(aqi)].label}). Avoid strenuous outdoor exertion and keep windows closed.`,
    });
  } else if (aqi > effectiveLimit) {
    alerts.push({
      id: 'threshold-exceeded',
      severity: 'warning',
      title: 'Air Quality Alert Triggered',
      message: `US AQI (${aqi}) exceeds your personal alert threshold (${effectiveLimit}). Limit prolonged outdoor exposure.`,
    });
  }

  if (pm25 !== null && pm25 >= 35.5 && windSpeedKmh !== null && windSpeedKmh < 6) {
    alerts.push({
      id: 'stagnant-inversion',
      severity: 'warning',
      title: 'Low Dispersion / Stagnant Air',
      message: `Calm winds (${windSpeedKmh.toFixed(1)} km/h) with elevated PM2.5 (${pm25.toFixed(1)} µg/m³) can trap winter smog near ground level.`,
    });
  }

  if (alerts.length === 0) {
    alerts.push({
      id: 'within-threshold',
      severity: 'info',
      title: 'Within Your Alert Threshold',
      message: `Current US AQI (${aqi}) is below your configured alert threshold (${effectiveLimit}).`,
    });
  }

  return alerts;
}

export const HEALTH_DISCLAIMER =
  'Environmental estimates and lifestyle suggestions are informational only and do not constitute medical advice. Consult a clinician for respiratory or cardiovascular conditions.';

/**
 * Deterministic safety-validated guidance grounded strictly in live numbers.
 * Never recommends outdoor running/cycling during unsafe AQI, never recommends
 * ventilation during high AQI, and never claims indoor plants purify air.
 */
export function buildRuleSafeRecommendations(
  snapshot: EnvironmentalSnapshot,
  sensitivity: SensitivityLevel,
  indoorPurifierAvailable: boolean,
  aiUnavailableReason?: string
): RecommendationsPayload {
  const aqi = snapshot.aqi;
  const isSensitiveGroup = sensitivity !== 'standard';
  const unsafeForVigorousOutdoor =
    aqi === null || aqi > (isSensitiveGroup ? 100 : 125);
  const safeToVentilate = aqi !== null && aqi <= 75;

  let verdict: RecommendationsPayload['outdoorActivityVerdict'] = 'suitable';
  if (aqi === null) {
    verdict = 'caution';
  } else if (unsafeForVigorousOutdoor) {
    verdict = 'avoid_vigorous_outdoor';
  } else if (aqi > 50) {
    verdict = 'caution';
  }

  const recommendations: RecommendationItem[] = [];

  if (aqi === null) {
    recommendations.push({
      category: 'outdoor',
      title: 'Outdoor Exercise Status Unknown',
      advice:
        'Air quality metrics could not be retrieved. Hold off on high-intensity outdoor workouts until a live reading is available.',
    });
  } else if (unsafeForVigorousOutdoor) {
    recommendations.push({
      category: 'outdoor',
      title: 'Choose Indoor Exercise Today',
      advice: `At US AQI ${aqi}${snapshot.pm25 !== null ? ` (PM2.5 ${snapshot.pm25.toFixed(1)} µg/m³)` : ''}, avoid outdoor running or cycling. Opt for indoor bodyweight, yoga, treadmill, or mobility sessions instead.`,
    });
  } else if (aqi > 50) {
    recommendations.push({
      category: 'outdoor',
      title: 'Moderate Outdoor Pace',
      advice: `US AQI is ${aqi}. Light outdoor walks are reasonable for most users, while sensitive individuals should monitor symptoms and shorten intense outdoor sessions.`,
    });
  } else {
    recommendations.push({
      category: 'outdoor',
      title: 'Favorable Conditions for Outdoor Activity',
      advice: `US AQI is ${aqi} (${snapshot.weatherSummary}). Outdoor walking, running, or cycling are within good air-quality bounds.`,
    });
  }

  if (safeToVentilate) {
    recommendations.push({
      category: 'indoor',
      title: 'Brief Natural Ventilation Suitable',
      advice: `Outdoor AQI (${aqi}) is low enough for a 10–15 minute cross-ventilation window to refresh indoor air.`,
    });
  } else {
    recommendations.push({
      category: 'indoor',
      title: 'Keep Windows Closed & Control Indoor Dust',
      advice: indoorPurifierAvailable
        ? 'Outdoor air is elevated—keep windows sealed, run your HEPA air purifier, and wipe surfaces with a damp cloth rather than dry sweeping.'
        : 'Outdoor air is elevated—keep windows and door gaps sealed during peak smog hours and wipe settled dust with a damp cloth.',
    });
  }

  recommendations.push({
    category: 'commute',
    title: 'Lower-Exposure Commuting',
    advice:
      aqi !== null && aqi > 100
        ? 'Use public transit or carpool with recirculated cabin air instead of walking beside heavy traffic corridors; carry a well-fitting N95/KN95 respirator if outdoors.'
        : 'Prefer transit or peaceful low-traffic corridors over idling in congested vehicle lanes.',
  });

  const summary =
    aqi === null
      ? `Environmental data is incomplete for ${snapshot.locationLabel}.`
      : unsafeForVigorousOutdoor
        ? `US AQI is ${aqi} in ${snapshot.locationLabel}. Prioritize indoor workouts, sealed indoor air, and low-exposure transit.`
        : `US AQI is ${aqi} in ${snapshot.locationLabel} (${snapshot.weatherSummary}). Conditions support mindful outdoor movement.`;

  return {
    source: 'rule_engine',
    generatedAtIso: new Date().toISOString(),
    outdoorActivityVerdict: verdict,
    summary,
    recommendations,
    disclaimer: HEALTH_DISCLAIMER,
    aiUnavailableReason,
  };
}
