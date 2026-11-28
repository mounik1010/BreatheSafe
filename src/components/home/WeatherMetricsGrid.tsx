import {
  Clock,
  Droplets,
  Gauge,
  Thermometer,
  Wind,
} from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { useTheme } from '@/context/ThemeContext';
import { Spacing, Typography } from '@/theme/tokens';
import { EnvironmentalSnapshot } from '@/types/environment';
import { formatRelativeFreshness } from '@/utils/environmental';

export function WeatherMetricsGrid({
  snapshot,
}: {
  snapshot: EnvironmentalSnapshot;
}) {
  const { colors } = useTheme();

  const tiles = [
    {
      label: 'PM2.5',
      value:
        snapshot.pm25 !== null ? `${snapshot.pm25.toFixed(1)} µg/m³` : '--',
      sub: 'Fine particulates',
      icon: <Gauge size={15} color={colors.primary} />,
    },
    {
      label: 'PM10',
      value:
        snapshot.pm10 !== null ? `${snapshot.pm10.toFixed(1)} µg/m³` : '--',
      sub: 'Coarse dust & smoke',
      icon: <Gauge size={15} color={colors.accent} />,
    },
    {
      label: 'Temperature',
      value:
        snapshot.temperatureC !== null
          ? `${snapshot.temperatureC.toFixed(1)} °C`
          : '--',
      sub:
        snapshot.apparentTempC !== null
          ? `Feels ${snapshot.apparentTempC.toFixed(1)} °C`
          : snapshot.weatherSummary,
      icon: <Thermometer size={15} color={colors.warning} />,
    },
    {
      label: 'Humidity',
      value:
        snapshot.humidityPct !== null
          ? `${Math.round(snapshot.humidityPct)} %`
          : '--',
      sub: snapshot.weatherSummary,
      icon: <Droplets size={15} color={colors.accent} />,
    },
    {
      label: 'Wind',
      value:
        snapshot.windSpeedKmh !== null
          ? `${snapshot.windSpeedKmh.toFixed(1)} km/h`
          : '--',
      sub:
        snapshot.windDirectionDeg !== null
          ? `${snapshot.windCompass} (${Math.round(snapshot.windDirectionDeg)}°)`
          : 'Direction --',
      icon: <Wind size={15} color={colors.primary} />,
    },
    {
      label: 'Last Updated',
      value: formatRelativeFreshness(snapshot.fetchedAtIso),
      sub: new Date(snapshot.fetchedAtIso).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
      icon: <Clock size={15} color={colors.textMuted} />,
    },
  ];

  return (
    <View style={styles.grid}>
      {tiles.map((tile) => (
        <Card key={tile.label} variant="default" style={styles.tile}>
          <View style={styles.tileHeader}>
            {tile.icon}
            <Text style={[Typography.caption, { color: colors.textMuted }]}>
              {tile.label}
            </Text>
          </View>
          <Text
            style={[
              Typography.heading,
              { color: colors.text, marginTop: Spacing.xs },
            ]}
          >
            {tile.value}
          </Text>
          <Text
            style={[Typography.caption, { color: colors.textSecondary }]}
            numberOfLines={1}
          >
            {tile.sub}
          </Text>
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  tile: {
    width: '48.5%',
  },
  tileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});
