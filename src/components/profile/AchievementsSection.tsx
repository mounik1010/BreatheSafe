import { Award } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useTheme } from '@/context/ThemeContext';
import { Spacing, Typography } from '@/theme/tokens';
import type { AchievementWithStatus } from '@/types/social';

interface AchievementsSectionProps {
  achievements: AchievementWithStatus[];
}

/**
 * Displays the user's backend-verified sustainability achievements grid.
 */
export function AchievementsSection({ achievements }: AchievementsSectionProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.section}>
      <SectionHeader
        title="Achievements"
        subtitle="Unlocked automatically by backend completion checks"
      />
      <View style={styles.achGrid}>
        {achievements.map((ach) => (
          <Card
            key={ach.id}
            variant={ach.unlocked ? 'tinted' : 'default'}
            padding="md"
            style={styles.achCard}
          >
            <View style={styles.achHeader}>
              <Award
                size={16}
                color={ach.unlocked ? colors.primary : colors.textMuted}
              />
              <Badge
                label={ach.unlocked ? 'Unlocked' : 'Locked'}
                tone={ach.unlocked ? 'success' : 'neutral'}
              />
            </View>
            <Text
              style={[
                Typography.subheading,
                { color: colors.text, marginTop: Spacing.xs },
              ]}
            >
              {ach.title}
            </Text>
            <Text style={[Typography.caption, { color: colors.textMuted }]}>
              {ach.description}
            </Text>
          </Card>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: Spacing.xl,
  },
  achGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  achCard: {
    width: '48.5%',
  },
  achHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
