import { AlertOctagon, AlertTriangle, Info } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { useTheme } from '@/context/ThemeContext';
import { Spacing, Typography } from '@/theme/tokens';
import { EnvironmentalAlert } from '@/types/environment';

export function AlertsSection({ alerts }: { alerts: EnvironmentalAlert[] }) {
  const { colors } = useTheme();

  return (
    <View style={styles.list}>
      {alerts.map((alert) => {
        const tone =
          alert.severity === 'danger'
            ? {
                bg: colors.dangerSoft,
                border: colors.danger,
                icon: <AlertOctagon size={18} color={colors.danger} />,
              }
            : alert.severity === 'warning'
              ? {
                  bg: colors.warningSoft,
                  border: colors.warning,
                  icon: <AlertTriangle size={18} color={colors.warning} />,
                }
              : {
                  bg: colors.surfaceTinted,
                  border: colors.border,
                  icon: <Info size={18} color={colors.primary} />,
                };

        return (
          <Card
            key={alert.id}
            padding="md"
            style={{ backgroundColor: tone.bg, borderColor: tone.border }}
          >
            <View style={styles.row}>
              <View style={styles.iconWrap}>{tone.icon}</View>
              <View style={{ flex: 1 }}>
                <Text style={[Typography.subheading, { color: colors.text }]}>
                  {alert.title}
                </Text>
                <Text
                  style={[
                    Typography.body,
                    { color: colors.textSecondary, marginTop: 2 },
                  ]}
                >
                  {alert.message}
                </Text>
              </View>
            </View>
          </Card>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  iconWrap: {
    marginTop: 2,
  },
});
