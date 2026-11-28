import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';

import { Card } from '@/components/ui/Card';
import { useTheme } from '@/context/ThemeContext';
import { Spacing, Typography } from '@/theme/tokens';
import { DailyChartPoint } from '@/types/social';

export function CompletionChart({ points }: { points: DailyChartPoint[] }) {
  const { colors } = useTheme();
  const maxCompletions = Math.max(1, ...points.map((p) => p.completions));

  const width = 300;
  const height = 128;
  const barWidth = 22;
  const step = width / Math.max(points.length, 1);

  return (
    <Card variant="default" style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={[Typography.subheading, { color: colors.text }]}>
          7-Day Challenge Completions
        </Text>
        <Text style={[Typography.caption, { color: colors.textMuted }]}>
          Verified count/day
        </Text>
      </View>

      <View style={styles.svgWrap}>
        <Svg width={width} height={height}>
          {points.map((pt, idx) => {
            const barHeight =
              pt.completions > 0
                ? Math.max(10, Math.round((pt.completions / maxCompletions) * 74))
                : 4;
            const x = idx * step + (step - barWidth) / 2;
            const y = 92 - barHeight;
            return (
              <React.Fragment key={`${pt.label}-${idx}`}>
                <Rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barHeight}
                  rx={6}
                  fill={pt.completions > 0 ? colors.primary : colors.border}
                />
                {pt.completions > 0 ? (
                  <SvgText
                    x={x + barWidth / 2}
                    y={y - 5}
                    fontSize={10}
                    fontWeight="700"
                    fill={colors.textSecondary}
                    textAnchor="middle"
                  >
                    {pt.completions}
                  </SvgText>
                ) : null}
                <SvgText
                  x={x + barWidth / 2}
                  y={114}
                  fontSize={11}
                  fill={colors.textMuted}
                  textAnchor="middle"
                >
                  {pt.label}
                </SvgText>
              </React.Fragment>
            );
          })}
        </Svg>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  svgWrap: {
    alignItems: 'center',
    paddingTop: Spacing.xs,
  },
});
