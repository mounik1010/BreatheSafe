import { Shield } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useTheme } from '@/context/ThemeContext';
import { Spacing, Typography } from '@/theme/tokens';
import type { IntegrationStatus } from '@/types/app';

interface IntegrationStatusCardProps {
  status: IntegrationStatus;
  schemaMissingWarning: string | null;
}

/**
 * Displays runtime client configuration status and confirms that server API secrets
 * stay strictly inside Supabase Edge Functions.
 */
export function IntegrationStatusCard({
  status,
  schemaMissingWarning,
}: IntegrationStatusCardProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.section}>
      <SectionHeader
        title="Integration & Security Status"
        subtitle="Client exposes only public/app-restricted config"
      />
      <Card variant="default" style={styles.statusList}>
        <View style={styles.statusRow}>
          <Text style={[Typography.body, { color: colors.text }]}>
            Open-Meteo Weather & Air Quality
          </Text>
          <Badge label="Ready (No Billing)" tone="success" />
        </View>
        <View style={styles.statusRow}>
          <Text style={[Typography.body, { color: colors.text }]}>
            Supabase Auth & Postgres RLS
          </Text>
          <Badge
            label={
              !status.supabaseConfigured
                ? 'Missing .env'
                : schemaMissingWarning
                  ? 'Run SQL Migrations'
                  : 'Connected'
            }
            tone={
              !status.supabaseConfigured
                ? 'danger'
                : schemaMissingWarning
                  ? 'warning'
                  : 'success'
            }
          />
        </View>
        <View style={styles.statusRow}>
          <Text style={[Typography.body, { color: colors.text }]}>
            Android Maps SDK Credential
          </Text>
          <Badge
            label={
              status.googleMapsMobileConfigured.android
                ? 'Configured'
                : 'Optional / Pending'
            }
            tone={status.googleMapsMobileConfigured.android ? 'success' : 'neutral'}
          />
        </View>
        <View style={styles.statusRow}>
          <Text style={[Typography.body, { color: colors.text }]}>
            iOS Maps SDK Credential
          </Text>
          <Badge
            label={
              status.googleMapsMobileConfigured.ios
                ? 'Configured'
                : 'Optional / Pending'
            }
            tone={status.googleMapsMobileConfigured.ios ? 'success' : 'neutral'}
          />
        </View>
        <View style={styles.securityNote}>
          <Shield size={15} color={colors.primary} />
          <Text style={[Typography.caption, { color: colors.textMuted, flex: 1 }]}>
            Gemini, Google Server (Routes/Places/Geocoding/AQ), and Supabase secret
            keys stay exclusively in Supabase Edge Functions.
          </Text>
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: Spacing.xl,
  },
  statusList: {
    gap: Spacing.md,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  securityNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
  },
});
