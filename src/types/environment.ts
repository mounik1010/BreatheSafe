import { AqiCategoryKey } from '@/theme/tokens';
import { SensitivityLevel } from '@/types/database';

export interface LocationSelection {
  latitude: number;
  longitude: number;
  label: string;
  source: 'gps' | 'manual_search' | 'preset';
}

export interface HourlyForecastPoint {
  timeIso: string;
  aqi: number | null;
  pm25: number | null;
  pm10: number | null;
  temperatureC: number | null;
  humidityPct: number | null;
  windSpeedKmh: number | null;
}

export interface EnvironmentalAlert {
  id: string;
  severity: 'info' | 'warning' | 'danger';
  title: string;
  message: string;
}

export interface EnvironmentalSnapshot {
  locationLabel: string;
  latitude: number;
  longitude: number;
  aqi: number | null;
  aqiCategory: AqiCategoryKey | null;
  pm25: number | null;
  pm10: number | null;
  no2: number | null;
  o3: number | null;
  temperatureC: number | null;
  apparentTempC: number | null;
  humidityPct: number | null;
  windSpeedKmh: number | null;
  windDirectionDeg: number | null;
  windCompass: string;
  weatherSummary: string;
  dataSource: string;
  provenance: 'measured' | 'modelled_estimate';
  provenanceNote: string;
  googleAqStatus: 'active' | 'unavailable_billing_or_key' | 'not_configured';
  fetchedAtIso: string;
  alerts: EnvironmentalAlert[];
  hourlyForecast: HourlyForecastPoint[];
}

export interface RecommendationItem {
  category: 'outdoor' | 'indoor' | 'commute' | 'exposure';
  title: string;
  advice: string;
}

export interface RecommendationsPayload {
  source: 'gemini_ai' | 'rule_engine';
  generatedAtIso: string;
  outdoorActivityVerdict: 'suitable' | 'caution' | 'avoid_vigorous_outdoor';
  summary: string;
  recommendations: RecommendationItem[];
  disclaimer: string;
  aiUnavailableReason?: string;
}

export interface CitySearchResult {
  id: number;
  name: string;
  admin1?: string;
  country: string;
  latitude: number;
  longitude: number;
}

export interface RecommendationRequestContext {
  snapshot: EnvironmentalSnapshot;
  sensitivityLevel: SensitivityLevel;
  indoorPurifierAvailable: boolean;
  preferredCommuteMode: 'drive' | 'walk' | 'run' | 'transit';
}
