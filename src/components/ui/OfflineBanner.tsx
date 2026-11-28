import { WifiOff } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useConnectivity } from '@/context/ConnectivityContext';
import { useTheme } from '@/context/ThemeContext';
import { Radii, Spacing, Typography } from '@/theme/tokens';

export function OfflineBanner() {
  const { isOnline, refreshConnectivity } = useConnectivity();
  const { colors } = useTheme();

  if (isOnline) return null;

  return (
    <View
      style={[
        styles.banner,
        {
          backgroundColor: colors.warningSoft,
          borderColor: colors.warning,
        },
      ]}
    >
      <View style={styles.left}>
        <WifiOff size={16} color={colors.warning} />
        <Text style={[Typography.caption, { color: colors.text, marginLeft: 8 }]}>
          Offline — live environmental & route updates unavailable
        </Text>
      </View>
      <Pressable
        onPress={() => void refreshConnectivity()}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Retry network connectivity check"
      >
        <Text
          style={[
            Typography.caption,
            { color: colors.warning, fontWeight: '700' },
          ]}
        >
          Retry
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.sm,
    borderWidth: 1,
    marginBottom: Spacing.md,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: Spacing.sm,
  },
});
