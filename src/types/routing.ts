export interface LatLng {
  latitude: number;
  longitude: number;
}

export type TravelMode = 'drive' | 'walk' | 'run' | 'transit';
export type RoutePreference = 'fast' | 'balanced' | 'peaceful';
export type RouteClassification = 'peaceful' | 'balanced' | 'fast' | 'alternative';

export interface RoutePoint extends LatLng {
  label: string;
}

export interface PlaceSuggestion {
  id: string;
  name: string;
  formattedAddress: string;
  latitude: number;
  longitude: number;
  source: 'google_places' | 'open_meteo_geocoding';
}

export interface TransitStepSummary {
  lineName: string;
  vehicleType: string;
  departureStop: string;
  arrivalStop: string;
  numStops: number | null;
}

export interface ScoredRouteOption {
  id: string;
  summary: string;
  distanceKm: number;
  durationMin: number;
  staticDurationMin: number;
  trafficDelayMin: number;
  exposureScore: number | null;
  exposureBand: 'low' | 'moderate' | 'elevated' | 'high' | 'unavailable';
  avgPm25: number | null;
  avgPm10: number | null;
  estimatedAqi: number | null;
  confidence: 'moderate' | 'low' | 'unavailable';
  coordinates: LatLng[];
  classifications?: RouteClassification[];
  explanation: string;
  transitSteps: TransitStepSummary[];
  walkingTransferMin: number | null;
}

export interface RoutesComputationResult {
  status: 'ok' | 'unavailable_billing_or_key' | 'no_routes' | 'error';
  message: string;
  routes: ScoredRouteOption[];
  dataFreshnessIso: string;
  aqSource: string;
  estimationDisclaimer: string;
  missingDataWarnings: string[];
}
