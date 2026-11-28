import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { LocationSelection } from '@/types/environment';

const LOCATION_STORAGE_KEY = 'breathesafe.selected_location';

export type LocationStatus =
  | 'idle'
  | 'locating'
  | 'ready'
  | 'permission_denied'
  | 'unavailable';

interface LocationContextValue {
  location: LocationSelection | null;
  status: LocationStatus;
  errorMessage: string | null;
  requestGpsLocation: () => Promise<void>;
  selectManualLocation: (next: LocationSelection) => void;
}

const LocationContext = createContext<LocationContextValue | null>(null);

export function LocationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [location, setLocation] = useState<LocationSelection | null>(null);
  const [status, setStatus] = useState<LocationStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const requestGpsLocation = useCallback(async () => {
    setStatus('locating');
    setErrorMessage(null);

    try {
      const { status: permStatus } =
        await Location.requestForegroundPermissionsAsync();

      if (permStatus !== 'granted') {
        setStatus('permission_denied');
        setErrorMessage(
          'Location permission was denied. Enable location access or select a city manually.'
        );
        return;
      }

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const { latitude, longitude } = pos.coords;
      let label = `${latitude.toFixed(3)}, ${longitude.toFixed(3)}`;

      try {
        const geocoded = await Location.reverseGeocodeAsync({
          latitude,
          longitude,
        });
        if (geocoded.length > 0) {
          const place = geocoded[0];
          const parts = [
            place.district || place.subregion || place.city,
            place.region || place.country,
          ].filter(Boolean);
          if (parts.length > 0) {
            label = parts.join(', ');
          }
        }
      } catch {
        // Keep coordinate label if reverse geocode is unavailable.
      }

      const next: LocationSelection = {
        latitude,
        longitude,
        label,
        source: 'gps',
      };
      setLocation(next);
      setStatus('ready');
      AsyncStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(next)).catch(
        () => undefined
      );
    } catch {
      setStatus('unavailable');
      setErrorMessage(
        'Could not determine GPS position. Check device location services or select a city manually.'
      );
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(LOCATION_STORAGE_KEY)
      .then((saved) => {
        if (!mounted) return;
        if (saved) {
          try {
            const parsed = JSON.parse(saved) as LocationSelection;
            if (
              typeof parsed.latitude === 'number' &&
              typeof parsed.longitude === 'number'
            ) {
              setLocation(parsed);
              setStatus('ready');
              return;
            }
          } catch {
            // Ignore corrupt storage entry.
          }
        }
        void requestGpsLocation();
      })
      .catch(() => {
        if (mounted) void requestGpsLocation();
      });

    return () => {
      mounted = false;
    };
  }, [requestGpsLocation]);

  const selectManualLocation = useCallback((next: LocationSelection) => {
    setLocation(next);
    setStatus('ready');
    setErrorMessage(null);
    AsyncStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(next)).catch(
      () => undefined
    );
  }, []);

  const value = useMemo<LocationContextValue>(
    () => ({
      location,
      status,
      errorMessage,
      requestGpsLocation,
      selectManualLocation,
    }),
    [location, status, errorMessage, requestGpsLocation, selectManualLocation]
  );

  return (
    <LocationContext.Provider value={value}>
      {children}
    </LocationContext.Provider>
  );
}

export function useLocationContext(): LocationContextValue {
  const ctx = useContext(LocationContext);
  if (!ctx) {
    throw new Error('useLocationContext must be used inside LocationProvider');
  }
  return ctx;
}
