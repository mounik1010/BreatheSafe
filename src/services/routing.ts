import { searchCitiesOpenMeteo } from '@/services/environment';
import { supabase } from '@/services/supabase';
import type {
  LatLng,
  PlaceSuggestion,
  RoutePreference,
  RoutesComputationResult,
  ScoredRouteOption,
  TravelMode,
} from '@/types/routing';
import {
  classifyAndSortRoutes,
  generateRunningLoopWaypoints,
  rankRoutesByPreference,
  ROUTE_ESTIMATION_DISCLAIMER,
} from '@/utils/exposureScoring';

export interface PlaceSearchOutcome {
  places: PlaceSuggestion[];
  googlePlacesStatus: 'active' | 'unavailable_billing_or_key';
  notice?: string;
}

/**
 * Searches destination places via the `routes-scoring` Edge Function (Google Places)
 * and transparently falls back to Open-Meteo city geocoding if billing or deployment
 * is unavailable.
 */
export async function searchDestinationPlaces(
  query: string,
  biasLocation?: LatLng
): Promise<PlaceSearchOutcome> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return { places: [], googlePlacesStatus: 'active' };
  }

  if (supabase) {
    try {
      const { data, error } = await supabase.functions.invoke<{
        status: string;
        message?: string;
        places?: PlaceSuggestion[];
      }>('routes-scoring', {
        body: {
          action: 'search_places',
          query: trimmed,
          biasLocation,
        },
      });

      if (!error && data?.status === 'ok' && Array.isArray(data.places)) {
        return { places: data.places, googlePlacesStatus: 'active' };
      }

      if (data?.status === 'unavailable_billing_or_key') {
        const cities = await searchCitiesOpenMeteo(trimmed).catch(() => []);
        return {
          places: cities.map((c) => ({
            id: String(c.id),
            name: c.name,
            formattedAddress: [c.admin1, c.country].filter(Boolean).join(', '),
            latitude: c.latitude,
            longitude: c.longitude,
            source: 'open_meteo_geocoding',
          })),
          googlePlacesStatus: 'unavailable_billing_or_key',
          notice:
            data.message ??
            'Google Places requires GCP billing; showing Open-Meteo city search results instead.',
        };
      }
    } catch {
      // Edge Function not deployed yet — fall through transparently.
    }
  }

  const cities = await searchCitiesOpenMeteo(trimmed).catch(() => []);
  return {
    places: cities.map((c) => ({
      id: String(c.id),
      name: c.name,
      formattedAddress: [c.admin1, c.country].filter(Boolean).join(', '),
      latitude: c.latitude,
      longitude: c.longitude,
      source: 'open_meteo_geocoding',
    })),
    googlePlacesStatus: 'unavailable_billing_or_key',
    notice:
      'Google Places Edge Function is not deployed or billing is inactive. Showing Open-Meteo city search (or tap the map to drop a pin).',
  };
}

function buildPreferenceExplanation(
  route: ScoredRouteOption,
  idx: number,
  preference: RoutePreference,
  mode: TravelMode
): string {
  const rankPrefix = idx === 0 ? 'Top pick' : `Alternative #${idx + 1}`;
  const exposureText =
    route.exposureScore !== null
      ? `est. exposure ${route.exposureScore} (${route.exposureBand})`
      : 'exposure unavailable';

  if (preference === 'fast') {
    return `${rankPrefix} for fastest arrival (${route.durationMin} min${route.trafficDelayMin > 0 ? `, +${route.trafficDelayMin} min traffic` : ''}) with ${exposureText}.`;
  }
  if (preference === 'peaceful') {
    return `${rankPrefix} for lower modelled exposure (${exposureText}) over ${route.durationMin} min${mode === 'run' ? ' at running ventilation weighting' : ''}.`;
  }
  return `${rankPrefix} balancing ${route.durationMin} min travel time against ${exposureText}.`;
}

/**
 * Resolves a human-readable street or area label for a dropped map coordinate
 * via the `routes-scoring` Edge Function, falling back cleanly to formatted
 * coordinates when offline or geocoding billing is inactive.
 */
export async function reverseGeocodePoint(coord: LatLng): Promise<string> {
  const fallbackLabel = `Pinned (${coord.latitude.toFixed(4)}, ${coord.longitude.toFixed(4)})`;
  if (!supabase) {
    return fallbackLabel;
  }

  try {
    const { data, error } = await supabase.functions.invoke<{
      status?: string;
      label?: string;
    }>('routes-scoring', {
      body: {
        action: 'reverse_geocode',
        location: coord,
      },
    });
    if (!error && data?.status === 'ok' && typeof data.label === 'string' && data.label.trim()) {
      return data.label.trim();
    }
    return fallbackLabel;
  } catch {
    return fallbackLabel;
  }
}

/**
 * Re-sorts previously fetched routes according to a user preference
 * ('peaceful', 'balanced', or 'fast') and refreshes each route's explanation.
 */
export function rerankRoutesOutcome(
  outcome: RoutesComputationResult,
  preference: RoutePreference,
  mode: TravelMode
): RoutesComputationResult {
  if (outcome.status !== 'ok' || outcome.routes.length === 0) {
    return outcome;
  }
  const ranked = rankRoutesByPreference(outcome.routes, preference).map(
    (route, idx) => ({
      ...route,
      explanation: buildPreferenceExplanation(route, idx, preference, mode),
    })
  );
  return {
    ...outcome,
    routes: ranked,
  };
}

/**
 * Computes candidate routes via Google Routes in `routes-scoring`, attaches
 * 5-point Open-Meteo corridor exposure scores, and classifies them into distinct tags.
 */
export async function computePollutionAwareRoutes(params: {
  origin: LatLng;
  destination: LatLng;
  mode: TravelMode;
  preference?: RoutePreference;
  isRunningLoop?: boolean;
  runTargetKm?: number;
}): Promise<RoutesComputationResult> {
  if (!supabase) {
    return {
      status: 'unavailable_billing_or_key',
      message: 'Supabase client is not configured for Edge Function routing.',
      routes: [],
      dataFreshnessIso: new Date().toISOString(),
      aqSource: 'Open-Meteo Air Quality',
      estimationDisclaimer: ROUTE_ESTIMATION_DISCLAIMER,
      missingDataWarnings: [],
    };
  }

  const waypoints =
    params.mode === 'run' && params.isRunningLoop
      ? generateRunningLoopWaypoints(params.origin, params.runTargetKm ?? 5)
      : undefined;

  const destinationPoint =
    params.mode === 'run' && params.isRunningLoop
      ? params.origin
      : params.destination;

  try {
    const { data, error } = await supabase.functions.invoke<RoutesComputationResult>(
      'routes-scoring',
      {
        body: {
          action: 'compute_routes',
          origin: params.origin,
          destination: destinationPoint,
          waypoints,
          mode: params.mode,
          preference: params.preference ?? 'balanced',
        },
      }
    );

    if (error || !data) {
      return {
        status: 'unavailable_billing_or_key',
        message:
          'Routing backend (supabase/functions/routes-scoring) is not deployed yet or GOOGLE_MAPS_SERVER_KEY billing is inactive. Deploy the Edge Function and enable Routes API billing to compute live routes.',
        routes: [],
        dataFreshnessIso: new Date().toISOString(),
        aqSource: 'Open-Meteo Air Quality',
        estimationDisclaimer: ROUTE_ESTIMATION_DISCLAIMER,
        missingDataWarnings: ['No fabricated routes are shown when Google Routes API is unavailable.'],
      };
    }

    if (data.status !== 'ok' || !Array.isArray(data.routes)) {
      return data;
    }

    const classified = classifyAndSortRoutes(data.routes, params.mode);

    return {
      ...data,
      routes: classified,
    };
  } catch (err) {
    return {
      status: 'error',
      message:
        err instanceof Error ? err.message : 'Failed to compute routes.',
      routes: [],
      dataFreshnessIso: new Date().toISOString(),
      aqSource: 'Open-Meteo Air Quality',
      estimationDisclaimer: ROUTE_ESTIMATION_DISCLAIMER,
      missingDataWarnings: [],
    };
  }
}

/**
 * Records a user-initiated navigation handoff to `activity_history` so eco-stats
 * and saved-CO2 metrics stay accurate across tabs.
 */
export async function logRouteNavigationActivity(params: {
  userId?: string;
  mode: TravelMode;
  preference: RoutePreference;
  route: ScoredRouteOption;
}): Promise<void> {
  if (!supabase || !params.userId) return;
  const avoidedCo2 =
    params.mode === 'walk' || params.mode === 'run'
      ? Number((params.route.distanceKm * 0.18).toFixed(3))
      : params.mode === 'transit'
        ? Number((params.route.distanceKm * 0.12).toFixed(3))
        : 0;

  await supabase
    .from('activity_history')
    .insert({
      user_id: params.userId,
      activity_type: 'route_trip',
      travel_mode: params.mode,
      route_preference: params.preference,
      distance_km: params.route.distanceKm,
      duration_min: params.route.durationMin,
      estimated_exposure_score: params.route.exposureScore,
      co2_avoided_kg: avoidedCo2,
      metadata: {
        summary: params.route.summary,
        estimated_aqi: params.route.estimatedAqi,
      },
    })
    .then(() => undefined, () => undefined);
}
