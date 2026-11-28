import Constants, { ExecutionEnvironment } from 'expo-constants';
import { MapPin } from 'lucide-react-native';
import React, { useEffect, useRef } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import MapView, {
  MapPressEvent,
  Marker,
  Polyline,
  PROVIDER_GOOGLE,
} from 'react-native-maps';

import { Card } from '@/components/ui/Card';
import { useTheme } from '@/context/ThemeContext';
import { ClientConfig } from '@/services/config';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { LatLng, RoutePoint, ScoredRouteOption } from '@/types/routing';

interface MapCanvasProps {
  origin: RoutePoint | null;
  destination: RoutePoint | null;
  routes: ScoredRouteOption[];
  selectedRouteId: string | null;
  pickTarget: 'none' | 'origin' | 'destination';
  onMapPick: (coord: LatLng) => void;
  onSelectRoute: (routeId: string) => void;
}

export function MapCanvas({
  origin,
  destination,
  routes,
  selectedRouteId,
  pickTarget,
  onMapPick,
  onSelectRoute,
}: MapCanvasProps) {
  const { colors } = useTheme();
  const mapRef = useRef<MapView | null>(null);
  const center: LatLng = destination ?? origin ?? {
    latitude: 28.6139,
    longitude: 77.209,
  };

  useEffect(() => {
    const activeRoute = routes.find((r) => r.id === selectedRouteId) ?? routes[0];
    const pts =
      activeRoute && activeRoute.coordinates.length >= 2
        ? activeRoute.coordinates
        : [origin, destination].filter((p): p is RoutePoint => Boolean(p));

    if (pts.length >= 2) {
      mapRef.current?.fitToCoordinates(pts, {
        edgePadding: { top: 44, right: 44, bottom: 44, left: 44 },
        animated: true,
      });
    } else if (pts.length === 1) {
      mapRef.current?.animateToRegion(
        {
          latitude: pts[0].latitude,
          longitude: pts[0].longitude,
          latitudeDelta: 0.04,
          longitudeDelta: 0.04,
        },
        300
      );
    }
  }, [origin, destination, routes, selectedRouteId]);

  const isExpoGo =
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
  const androidStandaloneMissingKey =
    Platform.OS === 'android' &&
    !isExpoGo &&
    !ClientConfig.integrationStatus.googleMapsMobileConfigured.android;

  // On Android Expo Go, default provider uses Expo Go's bundled Maps config;
  // on standalone Android builds, use Google Maps only when GOOGLE_MAPS_ANDROID_KEY is present.
  const provider =
    Platform.OS === 'android' ||
    ClientConfig.integrationStatus.googleMapsMobileConfigured.ios
      ? PROVIDER_GOOGLE
      : undefined;

  const handlePress = (event: MapPressEvent) => {
    if (pickTarget === 'none') return;
    onMapPick(event.nativeEvent.coordinate);
  };

  if (androidStandaloneMissingKey) {
    return (
      <Card variant="tinted" style={styles.fallbackCard}>
        <MapPin size={22} color={colors.primary} />
        <Text style={[Typography.subheading, { color: colors.text }]}>
          Android Maps SDK Key Required for Map Tiles
        </Text>
        <Text
          style={[
            Typography.caption,
            { color: colors.textSecondary, textAlign: 'center' },
          ]}
        >
          Route search, exposure scoring, and Start Navigation work normally.
          Add GOOGLE_MAPS_ANDROID_KEY in EAS Environment Variables to enable
          interactive map tiles inside standalone APKs.
        </Text>
      </Card>
    );
  }

  return (
    <View style={[styles.container, { borderColor: colors.border }]}>
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={provider}
        initialRegion={{
          latitude: center.latitude,
          longitude: center.longitude,
          latitudeDelta: 0.06,
          longitudeDelta: 0.06,
        }}
        onPress={handlePress}
      >
        {origin ? (
          <Marker
            coordinate={origin}
            title="Start"
            description={origin.label}
            pinColor={colors.primary}
          />
        ) : null}

        {destination ? (
          <Marker
            coordinate={destination}
            title="Destination"
            description={destination.label}
            pinColor={colors.danger}
          />
        ) : null}

        {routes.map((route) => {
          const isSelected = route.id === selectedRouteId;
          return (
            <Polyline
              key={route.id}
              coordinates={route.coordinates}
              strokeColor={isSelected ? colors.primary : '#94A3B8'}
              strokeWidth={isSelected ? 5 : 3}
              tappable
              onPress={() => onSelectRoute(route.id)}
            />
          );
        })}
      </MapView>

      {pickTarget !== 'none' ? (
        <View
          style={[
            styles.pickBanner,
            { backgroundColor: colors.primary },
          ]}
        >
          <Text style={[Typography.caption, { color: colors.primaryText }]}>
            Tap anywhere on the map to set{' '}
            {pickTarget === 'origin' ? 'Start Location' : 'Destination'}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 240,
    borderRadius: Radii.md,
    overflow: 'hidden',
    borderWidth: 1,
  },
  fallbackCard: {
    minHeight: 150,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  map: {
    flex: 1,
  },
  pickBanner: {
    position: 'absolute',
    bottom: Spacing.sm,
    alignSelf: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radii.pill,
  },
});
