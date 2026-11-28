import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { useTheme } from '@/context/ThemeContext';
import {
  AqiPalette,
  getAqiCategory,
  Radii,
  Spacing,
  Typography,
} from '@/theme/tokens';

interface AqiGaugeProps {
  aqi: number | null;
  provenance: 'measured' | 'modelled_estimate';
  provenanceNote: string;
  dataSource: string;
}

function polarToCartesian(
  cx: number,
  cy: number,
  r: number,
  angleDeg: number
): { x: number; y: number } {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y}`;
}

export function AqiGauge({
  aqi,
  provenance,
  provenanceNote,
  dataSource,
}: AqiGaugeProps) {
  const { colors, resolvedTheme } = useTheme();
  const categoryKey = aqi !== null ? getAqiCategory(aqi) : null;
  const palette = categoryKey ? AqiPalette[categoryKey] : null;
  const activeColor = palette?.color ?? colors.textMuted;

  const progressRatio =
    aqi !== null ? Math.min(Math.max(aqi / 350, 0.04), 1) : 0;
  const startAngle = -115;
  const totalSweep = 230;
  const endAngle = startAngle + totalSweep * progressRatio;

  const size = 176;
  const cx = size / 2;
  const cy = size / 2 + 8;
  const radius = 70;

  return (
    <Card variant="elevated" style={styles.card}>
      <View style={styles.topPills}>
        <Badge
          label={
            provenance === 'measured'
              ? 'Station Observation'
              : 'Modelled Area Estimate'
          }
          tone={provenance === 'measured' ? 'success' : 'info'}
        />
        <Badge label={dataSource} tone="neutral" />
      </View>

      <View style={styles.gaugeRow}>
        <View style={styles.svgContainer}>
          <Svg width={size} height={size - 24}>
            <Path
              d={describeArc(cx, cy, radius, startAngle, startAngle + totalSweep)}
              stroke={colors.border}
              strokeWidth={13}
              strokeLinecap="round"
              fill="none"
            />
            {aqi !== null ? (
              <Path
                d={describeArc(cx, cy, radius, startAngle, endAngle)}
                stroke={activeColor}
                strokeWidth={13}
                strokeLinecap="round"
                fill="none"
              />
            ) : null}
          </Svg>
          <View style={styles.centerValue}>
            <Text style={[Typography.micro, { color: colors.textMuted }]}>
              US AQI
            </Text>
            <Text style={[Typography.hero, { color: colors.text }]}>
              {aqi !== null ? aqi : '--'}
            </Text>
          </View>
        </View>

        <View style={styles.statusCol}>
          <Text style={[Typography.caption, { color: colors.textMuted }]}>
            POLLUTION STATUS
          </Text>
          <Text
            style={[
              Typography.heading,
              { color: activeColor, marginTop: 4 },
            ]}
          >
            {palette ? palette.label : 'Unavailable'}
          </Text>
          {palette ? (
            <View
              style={[
                styles.rangePill,
                {
                  backgroundColor:
                    resolvedTheme === 'dark'
                      ? palette.softDark
                      : palette.softLight,
                },
              ]}
            >
              <Text
                style={[
                  Typography.caption,
                  { color: palette.color, fontWeight: '700' },
                ]}
              >
                Band {palette.range}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      <View
        style={[
          styles.noteBox,
          { backgroundColor: colors.backgroundSecondary },
        ]}
      >
        <Text style={[Typography.caption, { color: colors.textSecondary }]}>
          {provenanceNote}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.sm,
  },
  topPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  gaugeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  svgContainer: {
    width: 176,
    height: 152,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerValue: {
    position: 'absolute',
    alignItems: 'center',
    top: 52,
  },
  statusCol: {
    flex: 1,
    alignItems: 'flex-start',
  },
  rangePill: {
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  noteBox: {
    padding: Spacing.sm + 2,
    borderRadius: Radii.sm,
  },
});
