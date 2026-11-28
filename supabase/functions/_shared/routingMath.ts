export interface LatLng {
  latitude: number;
  longitude: number;
}

export type TravelMode = 'drive' | 'walk' | 'run' | 'transit';

export type ExposureBand =
  | 'low'
  | 'moderate'
  | 'elevated'
  | 'high'
  | 'unavailable';

export interface AqSample {
  pm25: number | null;
  pm10: number | null;
  aqi: number | null;
}

export interface SpeedInterval {
  speed?: string;
}

/**
 * Decodes a Google encoded polyline string into geographic coordinates.
 */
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
    lat += result & 1 ? ~(result >> 1) : result >> 1;

    shift = 0;
    result = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;
    points.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
  }
  return points;
}

/**
 * Parses a Google Routes duration string such as `'742s'` into numeric seconds.
 */
export function parseSeconds(durationStr?: string): number {
  if (!durationStr) return 0;
  const val = Number(durationStr.replace('s', ''));
  return Number.isFinite(val) ? val : 0;
}

/**
 * Picks up to 5 evenly distributed corridor points (0%, 25%, 50%, 75%, 100%)
 * from a route polyline for multi-point regional air-quality sampling.
 */
export function pickCorridorSamplePoints(
  coords: LatLng[],
  origin: LatLng,
  destination: LatLng
): LatLng[] {
  if (coords.length >= 5) {
    return [
      coords[0],
      coords[Math.floor(coords.length * 0.25)],
      coords[Math.floor(coords.length * 0.5)],
      coords[Math.floor(coords.length * 0.75)],
      coords[coords.length - 1],
    ];
  }
  if (coords.length >= 3) {
    return [
      coords[0],
      coords[Math.floor(coords.length / 2)],
      coords[coords.length - 1],
    ];
  }
  return [origin, destination];
}

/**
 * Computes a normalized `[0..2]` congestion severity ratio from Google Routes
 * `speedReadingIntervals`, weighting `TRAFFIC_JAM` twice as heavily as `SLOW`.
 */
export function computeCongestionRatio(intervals: SpeedInterval[]): number {
  if (intervals.length === 0) return 0;
  const slowCount = intervals.filter((s) => s.speed === 'SLOW').length;
  const jamCount = intervals.filter((s) => s.speed === 'TRAFFIC_JAM').length;
  return (slowCount + jamCount * 2) / intervals.length;
}

/**
 * Computes the regional particulate exposure index and qualitative exposure band
 * across a route corridor, returning `null` and `'unavailable'` if PM data is missing.
 */
export function computeCorridorExposure(params: {
  avgPm25: number | null;
  avgPm10: number | null;
  durationMin: number;
  staticDurationMin: number;
  congestionRatio: number;
  mode: TravelMode;
}): { exposureScore: number | null; exposureBand: ExposureBand } {
  const {
    avgPm25,
    avgPm10,
    durationMin,
    staticDurationMin,
    congestionRatio,
    mode,
  } = params;

  if (avgPm25 === null && avgPm10 === null) {
    return { exposureScore: null, exposureBand: 'unavailable' };
  }

  const baseConc = (avgPm25 ?? 0) + (avgPm10 !== null ? avgPm10 * 0.2 : 0);
  const hours = durationMin / 60;
  const delayRatio =
    staticDurationMin > 0 ? Math.max(1, durationMin / staticDurationMin) : 1;
  const trafficMult =
    mode === 'drive'
      ? Math.min(1.45, 0.92 + (delayRatio - 1) * 0.6 + congestionRatio * 0.25)
      : 1;
  const modeMult =
    mode === 'run' ? 1.45 : mode === 'walk' ? 1.15 : mode === 'transit' ? 0.85 : 0.78;

  const exposureScore = Number(
    (baseConc * hours * trafficMult * modeMult).toFixed(2)
  );
  const exposureBand: ExposureBand =
    exposureScore <= 12
      ? 'low'
      : exposureScore <= 28
        ? 'moderate'
        : exposureScore <= 50
          ? 'elevated'
          : 'high';

  return { exposureScore, exposureBand };
}

/**
 * Deduplicates candidate Google Routes sharing the same street description and
 * ~300 m distance bucket while retaining distinct highway vs arterial options.
 */
export function deduplicateCandidateRoutes<
  T extends { description?: string; distanceMeters?: number },
>(routes: T[]): T[] {
  const seenKeys = new Set<string>();
  return routes.filter((r) => {
    const key = `${(r.description ?? '').trim()}|${Math.round((r.distanceMeters ?? 0) / 300)}`;
    if (seenKeys.has(key)) return false;
    seenKeys.add(key);
    return true;
  });
}
