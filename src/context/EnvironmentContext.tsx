import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { useAuth } from '@/context/AuthContext';
import { useLocationContext } from '@/context/LocationContext';
import {
  fetchEnvironmentalSnapshot,
  fetchRecommendations,
  loadCachedEnvironmentalSnapshot,
} from '@/services/environment';
import { supabase } from '@/services/supabase';
import {
  EnvironmentalSnapshot,
  RecommendationsPayload,
} from '@/types/environment';

interface EnvironmentContextValue {
  snapshot: EnvironmentalSnapshot | null;
  recommendations: RecommendationsPayload | null;
  isLoading: boolean;
  isRefreshing: boolean;
  errorMessage: string | null;
  isShowingCached: boolean;
  refreshEnvironment: () => Promise<void>;
}

const EnvironmentContext = createContext<EnvironmentContextValue | null>(null);

export function EnvironmentProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { location } = useLocationContext();
  const { preferences, user } = useAuth();

  const [snapshot, setSnapshot] = useState<EnvironmentalSnapshot | null>(null);
  const [recommendations, setRecommendations] =
    useState<RecommendationsPayload | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isShowingCached, setIsShowingCached] = useState(false);

  const aqiThreshold = preferences?.aqi_alert_threshold ?? 101;
  const sensitivity = preferences?.sensitivity_level ?? 'standard';
  const indoorPurifier = preferences?.indoor_purifier_available ?? false;
  const preferredMode = preferences?.preferred_commute_mode ?? 'transit';

  const loadData = useCallback(
    async (isManualRefresh: boolean) => {
      if (!location) return;
      if (isManualRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setErrorMessage(null);

      try {
        const nextSnapshot = await fetchEnvironmentalSnapshot(
          location,
          aqiThreshold,
          sensitivity
        );
        setSnapshot(nextSnapshot);
        setIsShowingCached(false);

        const nextRecs = await fetchRecommendations({
          snapshot: nextSnapshot,
          sensitivityLevel: sensitivity,
          indoorPurifierAvailable: indoorPurifier,
          preferredCommuteMode: preferredMode,
        });
        setRecommendations(nextRecs);

        // Persist history entry if authenticated and Supabase tables exist
        if (supabase && user?.id) {
          supabase
            .from('environmental_history')
            .insert({
              user_id: user.id,
              location_label: nextSnapshot.locationLabel,
              lat: Number(nextSnapshot.latitude.toFixed(5)),
              lng: Number(nextSnapshot.longitude.toFixed(5)),
              aqi: nextSnapshot.aqi,
              pm25: nextSnapshot.pm25,
              pm10: nextSnapshot.pm10,
              temperature_c: nextSnapshot.temperatureC,
              humidity_pct: nextSnapshot.humidityPct,
              wind_speed_kmh: nextSnapshot.windSpeedKmh,
              wind_direction_deg:
                nextSnapshot.windDirectionDeg !== null
                  ? Math.round(nextSnapshot.windDirectionDeg)
                  : null,
              data_source: nextSnapshot.dataSource,
              provenance: nextSnapshot.provenance,
            })
            .then(() => undefined, () => undefined);
        }
      } catch (err) {
        const cached = await loadCachedEnvironmentalSnapshot();
        if (cached) {
          setSnapshot(cached);
          setIsShowingCached(true);
        }
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Unable to fetch environmental intelligence.'
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [
      location,
      aqiThreshold,
      sensitivity,
      indoorPurifier,
      preferredMode,
      user,
    ]
  );

  useEffect(() => {
    if (!location) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        return loadData(false);
      }
      return undefined;
    });
    return () => {
      cancelled = true;
    };
  }, [location, loadData]);

  const refreshEnvironment = useCallback(async () => {
    await loadData(true);
  }, [loadData]);

  const value = useMemo<EnvironmentContextValue>(
    () => ({
      snapshot,
      recommendations,
      isLoading,
      isRefreshing,
      errorMessage,
      isShowingCached,
      refreshEnvironment,
    }),
    [
      snapshot,
      recommendations,
      isLoading,
      isRefreshing,
      errorMessage,
      isShowingCached,
      refreshEnvironment,
    ]
  );

  return (
    <EnvironmentContext.Provider value={value}>
      {children}
    </EnvironmentContext.Provider>
  );
}

export function useEnvironment(): EnvironmentContextValue {
  const ctx = useContext(EnvironmentContext);
  if (!ctx) {
    throw new Error('useEnvironment must be used inside EnvironmentProvider');
  }
  return ctx;
}
