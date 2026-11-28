import { Award, Flame, Leaf } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { useTheme } from '@/context/ThemeContext';
import { Spacing, Typography } from '@/theme/tokens';

interface StreakStatsBarProps {
  points: number;
  streak: number;
  co2AvoidedKg: number;
}

export function StreakStatsBar({
  points,
  streak,
  co2AvoidedKg,
}: StreakStatsBarProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.row}>
      <Card variant="default" padding="md" style={styles.tile}>
        <View style={styles.iconRow}>
          <Award size={15} color={colors.primary} />
          <Text style={[Typography.caption, { color: colors.textMuted }]}>
            Points
          </Text>
        </View>
        <Text style={[Typography.heading, { color: colors.text, marginTop: 2 }]}>
          {points}
        </Text>
      </Card>

      <Card variant="default" padding="md" style={styles.tile}>
        <View style={styles.iconRow}>
          <Flame size={15} color={colors.warning} />
          <Text style={[Typography.caption, { color: colors.textMuted }]}>
            Streak
          </Text>
        </View>
        <Text style={[Typography.heading, { color: colors.text, marginTop: 2 }]}>
          {streak}d
        </Text>
      </Card>

      <Card variant="default" padding="md" style={styles.tile}>
        <View style={styles.iconRow}>
          <Leaf size={15} color={colors.success} />
          <Text style={[Typography.caption, { color: colors.textMuted }]}>
            CO2 Avoided
          </Text>
        </View>
        <Text style={[Typography.heading, { color: colors.text, marginTop: 2 }]}>
          {co2AvoidedKg.toFixed(1)} kg
        </Text>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  tile: {
    flex: 1,
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
});
