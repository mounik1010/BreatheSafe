import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { useTheme } from '@/context/ThemeContext';
import { AqiPalette, getAqiCategory, Radii, Spacing, Typography } from '@/theme/tokens';
import { HourlyForecastPoint } from '@/types/environment';

export function ForecastStrip({
  points,
}: {
  points: HourlyForecastPoint[];
}) {
  const { colors } = useTheme();

  if (points.length === 0) {
    return (
      <Card variant="default">
        <Text style={[Typography.body, { color: colors.textMuted }]}>
          Hourly air quality forecast is currently unavailable for this location.
        </Text>
      </Card>
    );
  }

  const maxAqi = Math.max(
    100,
    ...points.map((p) => (typeof p.aqi === 'number' ? p.aqi : 0))
  );

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      {points.map((pt) => {
        const aqiVal = pt.aqi;
        const barColor =
          aqiVal !== null
            ? AqiPalette[getAqiCategory(aqiVal)].color
            : colors.borderStrong;
        const barHeight =
          aqiVal !== null ? Math.max(8, Math.round((aqiVal / maxAqi) * 44)) : 8;
        const hourLabel = new Date(pt.timeIso).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        });

        return (
          <Card key={pt.timeIso} variant="default" padding="sm" style={styles.hourCard}>
            <Text style={[Typography.caption, { color: colors.textMuted }]}>
              {hourLabel}
            </Text>
            <View style={styles.barSlot}>
              <View
                style={[
                  styles.bar,
                  { height: barHeight, backgroundColor: barColor },
                ]}
              />
            </View>
            <Text
              style={[
                Typography.subheading,
                { color: barColor, fontSize: 14 },
              ]}
            >
              {aqiVal !== null ? aqiVal : '--'}
            </Text>
            <Text style={[Typography.micro, { color: colors.textSecondary }]}>
              {pt.temperatureC !== null ? `${Math.round(pt.temperatureC)}°` : '--'}
            </Text>
          </Card>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    gap: Spacing.sm,
  },
  hourCard: {
    width: 74,
    alignItems: 'center',
    gap: 4,
  },
  barSlot: {
    height: 48,
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginVertical: 2,
  },
  bar: {
    width: 14,
    borderRadius: Radii.pill,
  },
});
