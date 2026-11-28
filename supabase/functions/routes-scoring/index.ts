// Supabase Edge Function: routes-scoring
// Uses the single restricted GOOGLE_MAPS_SERVER_KEY (Routes, Places, Geocoding, AQ)
// combined with Open-Meteo / Google Air Quality for pollution exposure scoring.
// Never fabricates routes, schedules, or pollution figures when billing/keys are unavailable.

import { corsHeaders, jsonResponse } from '../_shared/cors.ts';

interface LatLng {
  latitude: number;
  longitude: number;
}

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
  mode: 'drive' | 'walk' | 'run' | 'transit';
  preference: 'fast' | 'balanced' | 'peaceful';
}

type RequestBody = SearchPlacesBody | ReverseGeocodeBody | ComputeRoutesBody;

function decodePolyline(encoded: string): LatLng[] {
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

function parseSeconds(durationStr?: string): number {
  if (!durationStr) return 0;
  const val = Number(durationStr.replace('s', ''));
  return Number.isFinite(val) ? val : 0;
}

async function fetchPointAq(point: LatLng): Promise<{
  pm25: number | null;
  pm10: number | null;
  aqi: number | null;
}> {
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

    if (body.action === 'reverse_geocode') {
      const geoRes = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${body.location.latitude},${body.location.longitude}&key=${encodeURIComponent(serverKey)}`
      );
      if (!geoRes.ok) {
        return jsonResponse({
          status: 'unavailable_billing_or_key',
          label: `${body.location.latitude.toFixed(4)}, ${body.location.longitude.toFixed(4)}`,
        });
      }
      const geoJson = await geoRes.json();
      const label =
        geoJson.results?.[0]?.formatted_address ??
        `${body.location.latitude.toFixed(4)}, ${body.location.longitude.toFixed(4)}`;
      return jsonResponse({ status: 'ok', label });
    }

    if (body.action === 'compute_routes') {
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

      const combinedRaw = [
        ...(Array.isArray(routesJson.routes) ? routesJson.routes : []),
        ...(Array.isArray(nonHighwayJson?.routes) ? nonHighwayJson.routes : []),
      ];

      // Deduplicate identical corridors while keeping distinct highway vs arterial options
      const seenKeys = new Set<string>();
      const rawRoutes = combinedRaw.filter(
        (r: { description?: string; distanceMeters?: number }) => {
          const key = `${(r.description ?? '').trim()}|${Math.round((r.distanceMeters ?? 0) / 300)}`;
          if (seenKeys.has(key)) return false;
          seenKeys.add(key);
          return true;
        }
      );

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
        rawRoutes.map(
          async (
            r: {
              description?: string;
              distanceMeters?: number;
              duration?: string;
              staticDuration?: string;
              polyline?: { encodedPolyline?: string };
              travelAdvisory?: {
                speedReadingIntervals?: { speed?: string }[];
              };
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
            },
            idx: number
          ) => {
            const coords = r.polyline?.encodedPolyline
              ? decodePolyline(r.polyline.encodedPolyline)
              : [body.origin, body.destination];

            const samplePoints =
              coords.length >= 5
                ? [
                    coords[0],
                    coords[Math.floor(coords.length * 0.25)],
                    coords[Math.floor(coords.length * 0.5)],
                    coords[Math.floor(coords.length * 0.75)],
                    coords[coords.length - 1],
                  ]
                : coords.length >= 3
                  ? [
                      coords[0],
                      coords[Math.floor(coords.length / 2)],
                      coords[coords.length - 1],
                    ]
                  : [body.origin, body.destination];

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
                ? Math.round(
                    aqiVals.reduce((a, b) => a + b, 0) / aqiVals.length
                  )
                : null;

            const durationMin = Math.max(
              1,
              Math.round(parseSeconds(r.duration) / 60)
            );
            const staticDurationMin = Math.max(
              1,
              Math.round(parseSeconds(r.staticDuration) / 60) || durationMin
            );
            const trafficDelayMin = Math.max(0, durationMin - staticDurationMin);

            const speedIntervals = r.travelAdvisory?.speedReadingIntervals ?? [];
            const slowCount = speedIntervals.filter(
              (s) => s.speed === 'SLOW'
            ).length;
            const jamCount = speedIntervals.filter(
              (s) => s.speed === 'TRAFFIC_JAM'
            ).length;
            const congestionRatio =
              speedIntervals.length > 0
                ? (slowCount + jamCount * 2) / speedIntervals.length
                : 0;

            let exposureScore: number | null = null;
            if (avgPm25 !== null || avgPm10 !== null) {
              const baseConc =
                (avgPm25 ?? 0) + (avgPm10 !== null ? avgPm10 * 0.2 : 0);
              const hours = durationMin / 60;
              const delayRatio =
                staticDurationMin > 0
                  ? Math.max(1, durationMin / staticDurationMin)
                  : 1;
              const trafficMult =
                body.mode === 'drive'
                  ? Math.min(
                      1.45,
                      0.92 + (delayRatio - 1) * 0.6 + congestionRatio * 0.25
                    )
                  : 1;
              const modeMult =
                body.mode === 'run'
                  ? 1.45
                  : body.mode === 'walk'
                    ? 1.15
                    : body.mode === 'transit'
                      ? 0.85
                      : 0.78;
              exposureScore = Number(
                (baseConc * hours * trafficMult * modeMult).toFixed(2)
              );
            }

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
                      step.transitDetails.stopDetails?.departureStop?.name ??
                      'Origin stop',
                    arrivalStop:
                      step.transitDetails.stopDetails?.arrivalStop?.name ??
                      'Destination stop',
                    numStops: step.transitDetails.stopCount ?? null,
                  });
                }
              }
            }

            const exposureBand =
              exposureScore === null
                ? 'unavailable'
                : exposureScore <= 12
                  ? 'low'
                  : exposureScore <= 28
                    ? 'moderate'
                    : exposureScore <= 50
                      ? 'elevated'
                      : 'high';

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
                avgPm25 !== null
                  ? body.mode === 'drive'
                    ? 'moderate'
                    : 'low'
                  : 'unavailable',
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
        )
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
