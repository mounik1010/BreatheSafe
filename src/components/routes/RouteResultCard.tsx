import { Bus, Clock, Navigation2, Shield, Wind } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge, BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useTheme } from '@/context/ThemeContext';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { RouteClassification, ScoredRouteOption } from '@/types/routing';

interface RouteResultCardProps {
  route: ScoredRouteOption;
  selected: boolean;
  onSelect: () => void;
  onStartNavigation: () => void;
}

const CLASSIFICATION_META: Record<
  RouteClassification,
  { label: string; tone: BadgeTone }
> = {
  peaceful: { label: 'PEACEFUL', tone: 'success' },
  balanced: { label: 'WELL-BALANCED', tone: 'primary' },
  fast: { label: 'FAST', tone: 'info' },
  alternative: { label: 'ALTERNATIVE', tone: 'neutral' },
};

export function RouteResultCard({
  route,
  selected,
  onSelect,
  onStartNavigation,
}: RouteResultCardProps) {
  const { colors } = useTheme();

  const tags =
    route.classifications && route.classifications.length > 0
      ? route.classifications
      : (['alternative'] as RouteClassification[]);

  const exposureTone =
    route.exposureBand === 'low'
      ? ('success' as const)
      : route.exposureBand === 'moderate'
        ? ('warning' as const)
        : route.exposureBand === 'unavailable'
          ? ('neutral' as const)
          : ('danger' as const);

  return (
    <Pressable
      onPress={onSelect}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`Route ${route.summary}, ${route.distanceKm} kilometers, ${route.durationMin} minutes, ${route.exposureScore !== null ? `exposure ${route.exposureScore}` : 'exposure unavailable'}`}
    >
      <Card
        variant={selected ? 'tinted' : 'default'}
        style={[
          styles.card,
          selected ? { borderColor: colors.primary, borderWidth: 1.5 } : null,
        ]}
      >
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={[Typography.heading, { color: colors.text }]}>
              {route.summary}
            </Text>
            <Text style={[Typography.caption, { color: colors.textMuted }]}>
              {route.distanceKm} km · {route.durationMin} min
              {route.trafficDelayMin > 0
                ? ` (+${route.trafficDelayMin} min traffic)`
                : ''}
            </Text>
          </View>
          <View style={styles.tagWrap}>
            {tags.map((tag) => {
              const meta = CLASSIFICATION_META[tag];
              return (
                <Badge key={tag} label={meta.label} tone={meta.tone} />
              );
            })}
          </View>
        </View>

        <View style={styles.metricsRow}>
          <Badge
            label={
              route.exposureScore !== null
                ? `Exposure ${route.exposureScore} (${route.exposureBand})`
                : 'Exposure Unavailable'
            }
            tone={exposureTone}
            icon={<Wind size={12} color={colors.text} />}
          />
          <Badge
            label={`Confidence: ${route.confidence}`}
            tone="neutral"
            icon={<Shield size={12} color={colors.textSecondary} />}
          />
        </View>

        <Text style={[Typography.body, { color: colors.textSecondary }]}>
          {route.explanation}
        </Text>

        {route.avgPm25 !== null || route.estimatedAqi !== null ? (
          <View
            style={[
              styles.corridorBox,
              { backgroundColor: colors.backgroundSecondary },
            ]}
          >
            <Clock size={14} color={colors.textMuted} />
            <Text style={[Typography.caption, { color: colors.textMuted, flex: 1 }]}>
              Corridor avg: {route.estimatedAqi !== null ? `US AQI ${route.estimatedAqi}` : 'AQI --'}
              {route.avgPm25 !== null ? ` · PM2.5 ${route.avgPm25} µg/m³` : ''}
            </Text>
          </View>
        ) : null}

        {route.transitSteps.length > 0 ? (
          <View
            style={[
              styles.transitBox,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.transitHeader}>
              <Bus size={14} color={colors.accent} />
              <Text style={[Typography.caption, { color: colors.text, fontWeight: '700' }]}>
                Transit Connections ({route.transitSteps.length} leg
                {route.transitSteps.length > 1 ? 's' : ''})
                {route.walkingTransferMin !== null
                  ? ` · ${route.walkingTransferMin} min walking`
                  : ''}
              </Text>
            </View>
            {route.transitSteps.map((step, index) => (
              <Text
                key={`${step.lineName}-${index}`}
                style={[Typography.caption, { color: colors.textSecondary }]}
              >
                • {step.lineName} ({step.vehicleType}): {step.departureStop} →{' '}
                {step.arrivalStop}
                {step.numStops !== null ? ` (${step.numStops} stops)` : ''}
              </Text>
            ))}
          </View>
        ) : null}

        <Button
          label="Start Navigation"
          variant={selected ? 'primary' : 'secondary'}
          icon={
            <Navigation2
              size={16}
              color={selected ? colors.primaryText : colors.primary}
            />
          }
          onPress={onStartNavigation}
        />
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.sm + 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  tagWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 4,
    maxWidth: '45%',
  },
  metricsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  corridorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: Spacing.sm,
    borderRadius: Radii.sm,
  },
  transitBox: {
    padding: Spacing.sm + 2,
    borderRadius: Radii.sm,
    borderWidth: 1,
    gap: 4,
  },
  transitHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
});
