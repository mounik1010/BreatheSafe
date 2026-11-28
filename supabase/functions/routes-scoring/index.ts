// Supabase Edge Function: routes-scoring
// Uses the single restricted GOOGLE_MAPS_SERVER_KEY (Routes, Places, Geocoding, AQ)
// combined with Open-Meteo for corridor pollution exposure scoring.
// Never fabricates routes, schedules, or pollution figures when billing/keys are unavailable.

import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import {
  AqSample,
  computeCongestionRatio,
  computeCorridorExposure,
  decodePolyline,
  deduplicateCandidateRoutes,
  LatLng,
  parseSeconds,
  pickCorridorSamplePoints,
  SpeedInterval,
  TravelMode,
} from '../_shared/routingMath.ts';

interface SearchPlacesBody {
  action: 'search_places';
  query: string;
  biasLocation?: LatLng;
}

interface ReverseGeocodeBody {
  action: 'reverse_geocode';
  location: LatLng;
}

interface ComputeRoutesBody {
  action: 'compute_routes';
  origin: LatLng;
  destination: LatLng;
  waypoints?: LatLng[];
  mode: TravelMode;
  preference: 'fast' | 'balanced' | 'peaceful';
}

type RequestBody = SearchPlacesBody | ReverseGeocodeBody | ComputeRoutesBody;

interface RawGoogleRoute {
  description?: string;
  distanceMeters?: number;
  duration?: string;
  staticDuration?: string;
  polyline?: { encodedPolyline?: string };
  travelAdvisory?: { speedReadingIntervals?: SpeedInterval[] };
  legs?: {
    steps?: {
      travelMode?: string;
      staticDuration?: string;
      transitDetails?: {
        stopDetails?: {
          departureStop?: { name?: string };
          arrivalStop?: { name?: string };
        };
        transitLine?: {
          nameShort?: string;
          name?: string;
          vehicle?: { type?: string };
        };
        stopCount?: number;
      };
    }[];
  }[];
}

async function fetchPointAq(point: LatLng): Promise<AqSample> {
  try {
    const res = await fetch(
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${point.latitude}&longitude=${point.longitude}&current=us_aqi,pm2_5,pm10`
    );
    if (!res.ok) return { pm25: null, pm10: null, aqi: null };
    const data = await res.json();
    return {
      pm25: data.current?.pm2_5 ?? null,
      pm10: data.current?.pm10 ?? null,
      aqi: data.current?.us_aqi ?? null,
    };
  } catch {
    return { pm25: null, pm10: null, aqi: null };
  }
}

async function handleSearchPlaces(
  body: SearchPlacesBody,
  serverKey: string
): Promise<Response> {
  const query = body.query?.trim() ?? '';
  if (query.length < 2) return jsonResponse({ status: 'ok', places: [] });

  const placesRes = await fetch(
    'https://places.googleapis.com/v1/places:searchText',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': serverKey,
        'X-Goog-FieldMask':
          'places.id,places.displayName,places.formattedAddress,places.location',
      },
      body: JSON.stringify({
        textQuery: query,
        maxResultCount: 6,
        ...(body.biasLocation
          ? {
              locationBias: {
                circle: {
                  center: {
                    latitude: body.biasLocation.latitude,
                    longitude: body.biasLocation.longitude,
                  },
                  radius: 25000,
                },
              },
            }
          : {}),
      }),
    }
  );

  if (!placesRes.ok) {
    const errText = await placesRes.text();
    const isBilling =
      placesRes.status === 403 ||
      placesRes.status === 429 ||
      /billing|quota|permission/i.test(errText);
    return jsonResponse({
      status: isBilling ? 'unavailable_billing_or_key' : 'error',
      message: isBilling
        ? 'Google Places API requires active billing or quota on the GCP project.'
        : `Places API error (${placesRes.status})`,
      places: [],
    });
  }

  const data = await placesRes.json();
  const places = (data.places ?? []).map(
    (p: {
      id: string;
      displayName?: { text?: string };
      formattedAddress?: string;
      location?: { latitude: number; longitude: number };
    }) => ({
      id: p.id,
      name: p.displayName?.text ?? 'Destination',
      formattedAddress: p.formattedAddress ?? '',
      latitude: p.location?.latitude ?? 0,
      longitude: p.location?.longitude ?? 0,
      source: 'google_places',
    })
  );
  return jsonResponse({ status: 'ok', places });
}

async function handleReverseGeocode(
  body: ReverseGeocodeBody,
  serverKey: string
): Promise<Response> {
  const fallbackLabel = `${body.location.latitude.toFixed(4)}, ${body.location.longitude.toFixed(4)}`;
  const geoRes = await fetch(
    `https://maps.googleapis.com/maps/api/geocode/json?latlng=${body.location.latitude},${body.location.longitude}&key=${encodeURIComponent(serverKey)}`
  );
  if (!geoRes.ok) {
    return jsonResponse({
      status: 'unavailable_billing_or_key',
      label: fallbackLabel,
    });
  }
  const geoJson = await geoRes.json();
  const label = geoJson.results?.[0]?.formatted_address ?? fallbackLabel;
  return jsonResponse({ status: 'ok', label });
}

async function scoreCandidateRoute(
  r: RawGoogleRoute,
  idx: number,
  body: ComputeRoutesBody
) {
  const coords = r.polyline?.encodedPolyline
    ? decodePolyline(r.polyline.encodedPolyline)
    : [body.origin, body.destination];

  const samplePoints = pickCorridorSamplePoints(coords, body.origin, body.destination);
  const aqSamples = await Promise.all(samplePoints.map(fetchPointAq));

  const pm25Vals = aqSamples
    .map((s) => s.pm25)
    .filter((v): v is number => typeof v === 'number');
  const pm10Vals = aqSamples
    .map((s) => s.pm10)
    .filter((v): v is number => typeof v === 'number');
  const aqiVals = aqSamples
    .map((s) => s.aqi)
    .filter((v): v is number => typeof v === 'number');

  const avgPm25 =
    pm25Vals.length > 0
      ? pm25Vals.reduce((a, b) => a + b, 0) / pm25Vals.length
      : null;
  const avgPm10 =
    pm10Vals.length > 0
      ? pm10Vals.reduce((a, b) => a + b, 0) / pm10Vals.length
      : null;
  const estimatedAqi =
    aqiVals.length > 0
      ? Math.round(aqiVals.reduce((a, b) => a + b, 0) / aqiVals.length)
      : null;

  const durationMin = Math.max(1, Math.round(parseSeconds(r.duration) / 60));
  const staticDurationMin = Math.max(
    1,
    Math.round(parseSeconds(r.staticDuration) / 60) || durationMin
  );
  const trafficDelayMin = Math.max(0, durationMin - staticDurationMin);
  const congestionRatio = computeCongestionRatio(
    r.travelAdvisory?.speedReadingIntervals ?? []
  );

  const { exposureScore, exposureBand } = computeCorridorExposure({
    avgPm25,
    avgPm10,
    durationMin,
    staticDurationMin,
    congestionRatio,
    mode: body.mode,
  });

  const transitSteps: {
    lineName: string;
    vehicleType: string;
    departureStop: string;
    arrivalStop: string;
    numStops: number | null;
  }[] = [];
  let walkingSeconds = 0;

  for (const leg of r.legs ?? []) {
    for (const step of leg.steps ?? []) {
      if (step.travelMode === 'WALK') {
        walkingSeconds += parseSeconds(step.staticDuration);
      } else if (step.transitDetails) {
        transitSteps.push({
          lineName:
            step.transitDetails.transitLine?.nameShort ||
            step.transitDetails.transitLine?.name ||
            'Transit line',
          vehicleType:
            step.transitDetails.transitLine?.vehicle?.type ?? 'TRANSIT',
          departureStop:
            step.transitDetails.stopDetails?.departureStop?.name ?? 'Origin stop',
          arrivalStop:
            step.transitDetails.stopDetails?.arrivalStop?.name ??
            'Destination stop',
          numStops: step.transitDetails.stopCount ?? null,
        });
      }
    }
  }

  return {
    id: `route-${idx + 1}`,
    summary: r.description?.trim() || `Option ${idx + 1}`,
    distanceKm: Number(((r.distanceMeters ?? 0) / 1000).toFixed(2)),
    durationMin,
    staticDurationMin,
    trafficDelayMin,
    exposureScore,
    exposureBand,
    avgPm25: avgPm25 !== null ? Number(avgPm25.toFixed(1)) : null,
    avgPm10: avgPm10 !== null ? Number(avgPm10.toFixed(1)) : null,
    estimatedAqi,
    confidence:
      avgPm25 !== null ? (body.mode === 'drive' ? 'moderate' : 'low') : 'unavailable',
    coordinates: coords,
    explanation:
      exposureScore !== null
        ? `Estimated ${exposureScore} exposure index across ${durationMin} min${trafficDelayMin > 0 ? ` (+${trafficDelayMin} min traffic)` : ''}.`
        : 'Exposure score unavailable because air-quality readings were missing.',
    transitSteps,
    walkingTransferMin:
      body.mode === 'transit' && walkingSeconds > 0
        ? Math.round(walkingSeconds / 60)
        : null,
  };
}

async function handleComputeRoutes(
  body: ComputeRoutesBody,
  serverKey: string
): Promise<Response> {
  const travelMode =
    body.mode === 'drive'
      ? 'DRIVE'
      : body.mode === 'transit'
        ? 'TRANSIT'
        : 'WALK';

  const intermediates =
    body.waypoints?.map((wp) => ({
      location: { latLng: { latitude: wp.latitude, longitude: wp.longitude } },
    })) ?? [];

  const buildPayload = (avoidHighways: boolean): Record<string, unknown> => {
    const payload: Record<string, unknown> = {
      origin: {
        location: {
          latLng: {
            latitude: body.origin.latitude,
            longitude: body.origin.longitude,
          },
        },
      },
      destination: {
        location: {
          latLng: {
            latitude: body.destination.latitude,
            longitude: body.destination.longitude,
          },
        },
      },
      travelMode,
      computeAlternativeRoutes: intermediates.length === 0,
      languageCode: 'en-US',
      units: 'METRIC',
    };

    if (intermediates.length > 0 && travelMode === 'WALK') {
      payload.intermediates = intermediates;
    }
    if (travelMode === 'DRIVE') {
      payload.routingPreference = 'TRAFFIC_AWARE';
      if (avoidHighways) {
        payload.routeModifiers = { avoidHighways: true };
      }
    }
    return payload;
  };

  const fieldMask =
    'routes.description,routes.distanceMeters,routes.duration,routes.staticDuration,routes.polyline.encodedPolyline,routes.travelAdvisory.speedReadingIntervals,routes.legs.steps.travelMode,routes.legs.steps.staticDuration,routes.legs.steps.transitDetails';

  const fetchGoogleRoutes = (avoidHighways: boolean) =>
    fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': serverKey,
        'X-Goog-FieldMask': fieldMask,
      },
      body: JSON.stringify(buildPayload(avoidHighways)),
    });

  const [routesRes, nonHighwayRes] = await Promise.all([
    fetchGoogleRoutes(false),
    travelMode === 'DRIVE' && intermediates.length === 0
      ? fetchGoogleRoutes(true).catch(() => null)
      : Promise.resolve(null),
  ]);

  if (!routesRes.ok) {
    const errText = await routesRes.text();
    const isBilling =
      routesRes.status === 403 ||
      routesRes.status === 429 ||
      /billing|quota|permission/i.test(errText);
    return jsonResponse({
      status: isBilling ? 'unavailable_billing_or_key' : 'error',
      message: isBilling
        ? 'Google Routes API is unavailable because GCP billing or API quota is not active.'
        : `Google Routes API error (${routesRes.status})`,
      routes: [],
      dataFreshnessIso: new Date().toISOString(),
      aqSource: 'Open-Meteo Air Quality',
      estimationDisclaimer:
        'Routes unavailable without active Google Routes API billing.',
      missingDataWarnings: ['Routes could not be computed.'],
    });
  }

  const routesJson = await routesRes.json();
  const nonHighwayJson =
    nonHighwayRes && nonHighwayRes.ok ? await nonHighwayRes.json() : null;

  const combinedRaw: RawGoogleRoute[] = [
    ...(Array.isArray(routesJson.routes) ? routesJson.routes : []),
    ...(Array.isArray(nonHighwayJson?.routes) ? nonHighwayJson.routes : []),
  ];
  const rawRoutes = deduplicateCandidateRoutes(combinedRaw);

  if (rawRoutes.length === 0) {
    return jsonResponse({
      status: 'no_routes',
      message: 'No routes found for the selected mode and locations.',
      routes: [],
      dataFreshnessIso: new Date().toISOString(),
      aqSource: 'Open-Meteo Air Quality',
      estimationDisclaimer: '',
      missingDataWarnings: [],
    });
  }

  const scoredRoutes = await Promise.all(
    rawRoutes.map((route, idx) => scoreCandidateRoute(route, idx, body))
  );

  return jsonResponse({
    status: 'ok',
    message: `Computed ${scoredRoutes.length} candidate route(s).`,
    routes: scoredRoutes,
    dataFreshnessIso: new Date().toISOString(),
    aqSource: 'Open-Meteo Air Quality (regional corridor model)',
    estimationDisclaimer:
      'Exposure scores combine regional Open-Meteo PM estimates with route duration and traffic delay ratios; they are not street-level measurements.',
    missingDataWarnings: scoredRoutes.some((r) => r.exposureScore === null)
      ? ['Air quality samples were missing along part of a candidate route.']
      : [],
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const serverKey = Deno.env.get('GOOGLE_MAPS_SERVER_KEY')?.trim();
    const body = (await req.json()) as RequestBody;

    if (!serverKey) {
      return jsonResponse({
        status: 'unavailable_billing_or_key',
        message:
          'GOOGLE_MAPS_SERVER_KEY is not configured in Supabase Edge Function secrets.',
        routes: [],
      });
    }

    if (body.action === 'search_places') {
      return await handleSearchPlaces(body, serverKey);
    }
    if (body.action === 'reverse_geocode') {
      return await handleReverseGeocode(body, serverKey);
    }
    if (body.action === 'compute_routes') {
      return await handleComputeRoutes(body, serverKey);
    }

    return jsonResponse({ error: 'Unsupported routing action' }, 400);
  } catch (err) {
    return jsonResponse(
      {
        status: 'error',
        message: err instanceof Error ? err.message : 'Unexpected server error',
        routes: [],
      },
      500
    );
  }
});
