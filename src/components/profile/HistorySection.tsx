import { CheckCircle2, Leaf } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useTheme } from '@/context/ThemeContext';
import { Spacing, Typography } from '@/theme/tokens';
import type {
  ActivityHistoryRecord,
  ChallengeCompletionRecord,
} from '@/types/social';

interface HistorySectionProps {
  recentCompletions: ChallengeCompletionRecord[];
  recentActivities: ActivityHistoryRecord[];
}

/**
 * Displays recent server-verified challenge completions and logged low-exposure route trips.
 */
export function HistorySection({
  recentCompletions,
  recentActivities,
}: HistorySectionProps) {
  const { colors } = useTheme();
  const routeTrips = recentActivities
    .filter((a) => a.activity_type === 'route_trip')
    .slice(0, 4);

  return (
    <View style={styles.section}>
      <SectionHeader
        title="Recent Challenge & Activity History"
        subtitle="Server-verified completions & logged trips"
      />
      {recentCompletions.length === 0 && recentActivities.length === 0 ? (
        <Card variant="default">
          <Text style={[Typography.body, { color: colors.textMuted }]}>
            No completions or route trips recorded yet.
          </Text>
        </Card>
      ) : (
        <Card variant="default" style={{ gap: Spacing.sm }}>
          {recentCompletions.map((comp) => (
            <View key={comp.id} style={styles.historyRow}>
              <CheckCircle2 size={15} color={colors.success} />
              <View style={{ flex: 1 }}>
                <Text style={[Typography.body, { color: colors.text }]}>
                  {comp.challenge_title}
                </Text>
                <Text style={[Typography.caption, { color: colors.textMuted }]}>
                  +{comp.points_awarded} pts · {comp.co2_avoided_kg.toFixed(2)} kg CO2 ·{' '}
                  {new Date(comp.completed_at).toLocaleDateString()}
                </Text>
              </View>
            </View>
          ))}
          {routeTrips.map((act) => (
            <View key={act.id} style={styles.historyRow}>
              <Leaf size={15} color={colors.accent} />
              <View style={{ flex: 1 }}>
                <Text style={[Typography.body, { color: colors.text }]}>
                  {act.travel_mode?.toUpperCase() ?? 'TRIP'} (
                  {act.route_preference ?? 'balanced'})
                </Text>
                <Text style={[Typography.caption, { color: colors.textMuted }]}>
                  {act.distance_km ?? '--'} km · {act.duration_min ?? '--'} min ·{' '}
                  {new Date(act.created_at).toLocaleDateString()}
                </Text>
              </View>
            </View>
          ))}
        </Card>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: Spacing.xl,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
});
