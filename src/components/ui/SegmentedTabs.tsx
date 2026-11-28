import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/context/ThemeContext';
import { Radii, Spacing, Typography } from '@/theme/tokens';

export interface SegmentedTabItem<T extends string> {
  key: T;
  label: string;
  accessibilityLabel?: string;
}

interface SegmentedTabsProps<T extends string> {
  items: readonly SegmentedTabItem<T>[];
  value: T;
  onChange: (value: T) => void;
}

/**
 * Shared accessible segmented tab control used across Challenges and Leaderboards.
 */
export function SegmentedTabs<T extends string>({
  items,
  value,
  onChange,
}: SegmentedTabsProps<T>) {
  const { colors } = useTheme();

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.segmentedTrack,
        {
          backgroundColor: colors.backgroundSecondary,
          borderColor: colors.border,
        },
      ]}
    >
      {items.map((item) => {
        const active = value === item.key;
        return (
          <Pressable
            key={item.key}
            onPress={() => onChange(item.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={item.accessibilityLabel ?? item.label}
            style={[
              styles.segmentedItem,
              active
                ? { backgroundColor: colors.surface, borderColor: colors.border }
                : null,
            ]}
          >
            <Text
              style={[
                Typography.subheading,
                { color: active ? colors.text : colors.textMuted },
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  segmentedTrack: {
    flexDirection: 'row',
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 3,
    gap: 4,
    marginBottom: Spacing.md,
  },
  segmentedItem: {
    flex: 1,
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radii.sm,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
  },
});
