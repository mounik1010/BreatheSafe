import type {
  LatLng,
  RouteClassification,
  RoutePreference,
  ScoredRouteOption,
  TravelMode,
} from '@/types/routing';

export const ROUTE_ESTIMATION_DISCLAIMER =
  'Pollution exposure scores are modelled estimates combining regional air-quality grids with route duration and traffic delay ratios. They do not represent street-level sensor measurements.';

export function decodePolyline(encoded: string): LatLng[] {
  const points: LatLng[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    const dLat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += dLat;

    shift = 0;
    result = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    const dLng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += dLng;

    points.push({
      latitude: lat / 1e5,
      longitude: lng / 1e5,
    });
  }

  return points;
}

export function haversineKm(a: LatLng, b: LatLng): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const s1 =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(a.latitude)) *
      Math.cos(toRad(b.latitude)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(s1), Math.sqrt(1 - s1));
}

/**
 * Generates two intermediate waypoints for a pedestrian loop route starting
 * and ending at `origin` with approximate total distance `targetKm`.
 */
export function generateRunningLoopWaypoints(
  origin: LatLng,
  targetKm: number
): [LatLng, LatLng] {
  const clampedKm = Math.max(1.5, Math.min(targetKm, 25));
  const legKm = clampedKm / 3.2;
  const latDegPerKm = 1 / 111.32;
  const lngDegPerKm = 1 / (111.32 * Math.cos((origin.latitude * Math.PI) / 180));

  const wp1: LatLng = {
    latitude: origin.latitude + legKm * 0.85 * latDegPerKm,
    longitude: origin.longitude + legKm * 0.55 * lngDegPerKm,
  };
  const wp2: LatLng = {
    latitude: origin.latitude + legKm * 0.25 * latDegPerKm,
    longitude: origin.longitude + legKm * 1.05 * lngDegPerKm,
  };
  return [wp1, wp2];
}

export function classifyExposureBand(
  score: number | null
): ScoredRouteOption['exposureBand'] {
  if (score === null) return 'unavailable';
  if (score <= 12) return 'low';
  if (score <= 28) return 'moderate';
  if (score <= 50) return 'elevated';
  return 'high';
}

/**
 * Exposure = Sum of (Estimated pollutant concentration * Time spent on segment).
 * Adjusts moderately for traffic congestion on road corridors and higher
 * ventilation rate during walking/running.
 */
export function computeRouteExposureScore(params: {
  pm25: number | null;
  pm10: number | null;
  durationMin: number;
  staticDurationMin: number;
  mode: TravelMode;
}): number | null {
  if (params.pm25 === null && params.pm10 === null) return null;

  const baseConc =
    (params.pm25 ?? 0) + (params.pm10 !== null ? params.pm10 * 0.2 : 0);
  const hours = Math.max(params.durationMin, 1) / 60;

  const delayRatio =
    params.staticDurationMin > 0
      ? Math.max(1, params.durationMin / params.staticDurationMin)
      : 1;
  const trafficMultiplier =
    params.mode === 'drive' ? Math.min(1.4, 0.92 + (delayRatio - 1) * 0.6) : 1;

  const modeVentilationMultiplier =
    params.mode === 'run'
      ? 1.45
      : params.mode === 'walk'
        ? 1.15
        : params.mode === 'transit'
          ? 0.85
          : 0.78;

  return Number(
    (baseConc * hours * trafficMultiplier * modeVentilationMultiplier).toFixed(2)
  );
}

export function rankRoutesByPreference(
  routes: ScoredRouteOption[],
  preference: RoutePreference
): ScoredRouteOption[] {
  const scored = [...routes];
  scored.sort((a, b) => {
    if (preference === 'fast') {
      return a.durationMin - b.durationMin;
    }
    if (preference === 'peaceful') {
      const expA = a.exposureScore ?? Number.MAX_SAFE_INTEGER;
      const expB = b.exposureScore ?? Number.MAX_SAFE_INTEGER;
      if (expA !== expB) return expA - expB;
      return a.durationMin - b.durationMin;
    }
    // WELL-BALANCED: normalized blend of travel duration and exposure
    const maxDur = Math.max(...routes.map((r) => r.durationMin), 1);
    const maxExp = Math.max(...routes.map((r) => r.exposureScore ?? 0), 1);
    const scoreA =
      0.5 * (a.durationMin / maxDur) + 0.5 * ((a.exposureScore ?? maxExp) / maxExp);
    const scoreB =
      0.5 * (b.durationMin / maxDur) + 0.5 * ((b.exposureScore ?? maxExp) / maxExp);
    return scoreA - scoreB;
  });
  return scored;
}

/**
 * Classifies all returned candidate routes in one unified view into:
 * - PEACEFUL (lowest modelled exposure)
 * - FAST (shortest travel time)
 * - WELL-BALANCED (best combined time + exposure trade-off)
 * - ALTERNATIVE (any remaining candidate routes)
 */
export function classifyAndSortRoutes(
  routes: ScoredRouteOption[],
  mode: TravelMode
): ScoredRouteOption[] {
  if (routes.length === 0) return [];

  const maxDur = Math.max(...routes.map((r) => r.durationMin), 1);
  const maxExp = Math.max(...routes.map((r) => r.exposureScore ?? 0), 1);

  const byFast = [...routes].sort((a, b) =>
    a.durationMin !== b.durationMin
      ? a.durationMin - b.durationMin
      : a.distanceKm - b.distanceKm
  );

  const byPeaceful = [...routes].sort((a, b) => {
    const expA = a.exposureScore ?? Number.MAX_SAFE_INTEGER;
    const expB = b.exposureScore ?? Number.MAX_SAFE_INTEGER;
    if (expA !== expB) return expA - expB;
    if (a.trafficDelayMin !== b.trafficDelayMin) {
      return a.trafficDelayMin - b.trafficDelayMin;
    }
    return a.durationMin - b.durationMin;
  });

  const balanceScore = (r: ScoredRouteOption) =>
    0.5 * (r.durationMin / maxDur) + 0.5 * ((r.exposureScore ?? maxExp) / maxExp);

  const byBalanced = [...routes].sort(
    (a, b) => balanceScore(a) - balanceScore(b)
  );

  const fastId = byFast[0].id;
  const peacefulId =
    byPeaceful[0].exposureScore !== null ? byPeaceful[0].id : null;

  let balancedId: string | null = null;
  if (routes.length >= 3) {
    const unusedBalanced = byBalanced.find(
      (r) => r.id !== fastId && r.id !== peacefulId
    );
    balancedId = unusedBalanced?.id ?? byBalanced[0].id;
  } else if (routes.length === 2 && fastId === peacefulId) {
    balancedId = routes.find((r) => r.id !== fastId)?.id ?? null;
  }

  const classified = routes.map((route) => {
    const tags: RouteClassification[] = [];
    if (peacefulId === route.id) tags.push('peaceful');
    if (balancedId === route.id) tags.push('balanced');
    if (fastId === route.id) tags.push('fast');
    if (tags.length === 0) tags.push('alternative');

    const expStr =
      route.exposureScore !== null
        ? `est. exposure ${route.exposureScore} (${route.exposureBand})`
        : 'exposure unavailable';
    const trafficStr =
      route.trafficDelayMin > 0 ? `, +${route.trafficDelayMin} min traffic` : '';

    let explanation = `Alternative option: ${route.durationMin} min (${route.distanceKm} km${trafficStr}) with ${expStr}.`;
    if (tags.includes('peaceful') && tags.includes('fast')) {
      explanation = `Best overall on this corridor: both fastest (${route.durationMin} min${trafficStr}) and lowest ${mode} ${expStr}.`;
    } else if (tags.includes('peaceful')) {
      explanation = `Peaceful pick: lowest modelled ${mode} ${expStr} across ${route.durationMin} min${trafficStr}.`;
    } else if (tags.includes('fast')) {
      explanation = `Fast pick: shortest arrival time (${route.durationMin} min${trafficStr}) with ${expStr}.`;
    } else if (tags.includes('balanced')) {
      explanation = `Well-Balanced pick: strong trade-off between ${route.durationMin} min travel time and ${expStr}.`;
    }

    return {
      ...route,
      classifications: tags,
      explanation,
    };
  });

  const rankWeight = (tags: RouteClassification[] | undefined): number => {
    if (!tags || tags.length === 0) return 9;
    if (tags.includes('peaceful')) return 0;
    if (tags.includes('balanced')) return 1;
    if (tags.includes('fast')) return 2;
    return 3;
  };

  return [...classified].sort(
    (a, b) => rankWeight(a.classifications) - rankWeight(b.classifications)
  );
}

export function buildExternalNavigationUrl(
  origin: LatLng,
  destination: LatLng,
  mode: TravelMode
): string {
  const travelmode =
    mode === 'drive'
      ? 'driving'
      : mode === 'transit'
        ? 'transit'
        : 'walking';

  return (
    `https://www.google.com/maps/dir/?api=1` +
    `&origin=${origin.latitude},${origin.longitude}` +
    `&destination=${destination.latitude},${destination.longitude}` +
    `&travelmode=${travelmode}`
  );
}
