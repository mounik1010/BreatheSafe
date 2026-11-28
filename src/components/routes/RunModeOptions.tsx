import { AlertTriangle } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { useTheme } from '@/context/ThemeContext';
import { Radii, Spacing, Typography } from '@/theme/tokens';

const LOOP_DISTANCES = [
  { km: 3, label: '3 km (~20m)' },
  { km: 5, label: '5 km (~30m)' },
  { km: 8, label: '8 km (~45m)' },
];

interface RunModeOptionsProps {
  currentAqi: number | null;
  outdoorRunUnsafe: boolean;
  isRunningLoop: boolean;
  runTargetKm: number;
  onToggleLoop: () => void;
  onSelectTargetKm: (km: number) => void;
}

/**
 * Renders the outdoor running safety gate alert and loop-vs-point-to-point
 * configuration card for Run mode.
 */
export function RunModeOptions({
  currentAqi,
  outdoorRunUnsafe,
  isRunningLoop,
  runTargetKm,
  onToggleLoop,
  onSelectTargetKm,
}: RunModeOptionsProps) {
  const { colors } = useTheme();

  return (
    <>
      {outdoorRunUnsafe ? (
        <Card
          padding="md"
          style={{
            backgroundColor: colors.dangerSoft,
            borderColor: colors.danger,
            marginTop: Spacing.md,
          }}
        >
          <View style={styles.alertRow}>
            <AlertTriangle size={18} color={colors.danger} />
            <View style={{ flex: 1 }}>
              <Text style={[Typography.subheading, { color: colors.danger }]}>
                Outdoor Running Not Recommended (US AQI {currentAqi})
              </Text>
              <Text style={[Typography.caption, { color: colors.text, marginTop: 2 }]}>
                Elevated particulate levels increase inhaled dose during vigorous
                exercise. Consider indoor treadmill, cycling, or mobility work
                today.
              </Text>
            </View>
          </View>
        </Card>
      ) : null}

      <Card variant="default" padding="md" style={styles.runCard}>
        <View style={styles.runHeader}>
          <Text style={[Typography.subheading, { color: colors.text }]}>
            Running Route Format
          </Text>
          <Pressable
            onPress={onToggleLoop}
            accessibilityRole="switch"
            accessibilityState={{ checked: isRunningLoop }}
            accessibilityLabel={
              isRunningLoop
                ? 'Loop running route enabled, return to start'
                : 'Point to point running route enabled'
            }
            style={[
              styles.loopPill,
              {
                backgroundColor: isRunningLoop
                  ? colors.primarySoft
                  : colors.backgroundSecondary,
                borderColor: isRunningLoop ? colors.primary : colors.border,
              },
            ]}
          >
            <Text
              style={[
                Typography.caption,
                {
                  color: isRunningLoop ? colors.primary : colors.textSecondary,
                  fontWeight: '700',
                },
              ]}
            >
              {isRunningLoop ? 'Loop (Return to Start)' : 'Point-to-Point'}
            </Text>
          </Pressable>
        </View>
        {isRunningLoop ? (
          <View style={styles.runTargets}>
            {LOOP_DISTANCES.map((opt) => {
              const active = runTargetKm === opt.km;
              return (
                <Pressable
                  key={opt.km}
                  onPress={() => onSelectTargetKm(opt.km)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`Select ${opt.label} running loop`}
                  style={[
                    styles.distChip,
                    {
                      backgroundColor: active
                        ? colors.primary
                        : colors.backgroundSecondary,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      Typography.caption,
                      {
                        color: active ? colors.primaryText : colors.text,
                        fontWeight: '600',
                      },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  alertRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  runCard: {
    marginTop: Spacing.md,
    gap: Spacing.sm,
  },
  runHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  loopPill: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  runTargets: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  distChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.xs + 3,
    borderRadius: Radii.sm,
    borderWidth: 1,
  },
});
