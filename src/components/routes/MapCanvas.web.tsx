import { MapPin } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text } from 'react-native';

import { Card } from '@/components/ui/Card';
import { useTheme } from '@/context/ThemeContext';
import { Spacing, Typography } from '@/theme/tokens';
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
}: MapCanvasProps) {
  const { colors } = useTheme();

  return (
    <Card variant="tinted" style={styles.card}>
      <MapPin size={22} color={colors.primary} />
      <Text style={[Typography.subheading, { color: colors.text }]}>
        Native Map View (Android / iOS)
      </Text>
      <Text
        style={[
          Typography.caption,
          { color: colors.textSecondary, textAlign: 'center' },
        ]}
      >
        Interactive map tiles & route polylines use react-native-maps on Android
        and iOS devices. Start: {origin?.label ?? 'Unset'} · Destination:{' '}
        {destination?.label ?? 'Unset'} ({routes.length} route(s))
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 160,
    gap: Spacing.xs,
  },
});
