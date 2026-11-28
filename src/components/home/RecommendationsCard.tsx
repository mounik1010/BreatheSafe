import { ShieldAlert, Sparkles } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useTheme } from '@/context/ThemeContext';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { RecommendationsPayload } from '@/types/environment';

export function RecommendationsCard({
  payload,
  onAskAssistant,
}: {
  payload: RecommendationsPayload;
  onAskAssistant: () => void;
}) {
  const { colors } = useTheme();

  const verdictBadge =
    payload.outdoorActivityVerdict === 'avoid_vigorous_outdoor'
      ? { label: 'Avoid Vigorous Outdoor Exercise', tone: 'danger' as const }
      : payload.outdoorActivityVerdict === 'caution'
        ? { label: 'Moderate Caution Outdoors', tone: 'warning' as const }
        : { label: 'Outdoor Activity Suitable', tone: 'success' as const };

  return (
    <Card variant="tinted" style={styles.card}>
      <View style={styles.badgeRow}>
        <Badge label={verdictBadge.label} tone={verdictBadge.tone} />
        <Badge
          label={
            payload.source === 'gemini_ai'
              ? 'Gemini AI'
              : 'Safety Rule Guidance'
          }
          tone={payload.source === 'gemini_ai' ? 'primary' : 'neutral'}
        />
      </View>

      <Text style={[Typography.body, { color: colors.text }]}>
        {payload.summary}
      </Text>

      {payload.aiUnavailableReason ? (
        <View
          style={[
            styles.reasonBox,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[Typography.caption, { color: colors.textMuted }]}>
            {payload.aiUnavailableReason}
          </Text>
        </View>
      ) : null}

      <View style={styles.items}>
        {payload.recommendations.map((item) => (
          <View
            key={`${item.category}-${item.title}`}
            style={[
              styles.itemBox,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[Typography.subheading, { color: colors.text }]}>
              {item.title}
            </Text>
            <Text
              style={[
                Typography.body,
                { color: colors.textSecondary, marginTop: 2 },
              ]}
            >
              {item.advice}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.disclaimerRow}>
        <ShieldAlert size={15} color={colors.textMuted} />
        <Text
          style={[Typography.caption, { color: colors.textMuted, flex: 1 }]}
        >
          {payload.disclaimer}
        </Text>
      </View>

      <Button
        label="Ask AI Assistant for Details"
        onPress={onAskAssistant}
        variant="primary"
        icon={<Sparkles size={16} color={colors.primaryText} />}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.md,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  reasonBox: {
    padding: Spacing.sm + 2,
    borderRadius: Radii.sm,
    borderWidth: 1,
  },
  items: {
    gap: Spacing.sm,
  },
  itemBox: {
    padding: Spacing.md,
    borderRadius: Radii.sm,
    borderWidth: 1,
  },
  disclaimerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.xs + 2,
  },
});
