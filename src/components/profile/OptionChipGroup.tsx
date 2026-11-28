import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/context/ThemeContext';
import { Radii, Spacing, Typography } from '@/theme/tokens';

interface OptionChip<T extends string> {
  key: T;
  label: string;
}

interface OptionChipGroupProps<T extends string> {
  label: string;
  options: readonly OptionChip<T>[];
  value: T;
  onChange: (value: T) => void;
}

/**
 * Accessible horizontal wrap of selectable option chips for profile preferences.
 */
export function OptionChipGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: OptionChipGroupProps<T>) {
  const { colors } = useTheme();

  return (
    <View style={styles.field}>
      <Text style={[Typography.caption, { color: colors.textMuted }]}>
        {label}
      </Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.chipGrid}>
        {options.map((opt) => {
          const active = value === opt.key;
          return (
            <Pressable
              key={opt.key}
              onPress={() => onChange(opt.key)}
              accessibilityRole="radio"
              accessibilityState={{ selected: active, checked: active }}
              accessibilityLabel={`${label}: ${opt.label}`}
              style={[
                styles.chip,
                {
                  backgroundColor: active
                    ? colors.primarySoft
                    : colors.backgroundSecondary,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  Typography.caption,
                  { color: active ? colors.primary : colors.text },
                ]}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: 6,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 3,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
});
