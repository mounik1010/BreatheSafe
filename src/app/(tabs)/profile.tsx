import { router } from 'expo-router';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Leaf,
  LogIn,
  LogOut,
  Moon,
  Settings,
  Shield,
  Smartphone,
  Sun,
  UserPlus,
  Users,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { KinKithModal } from '@/components/leaderboards/KinKithModal';
import { CompletionChart } from '@/components/profile/CompletionChart';
import { PreferencesModal } from '@/components/profile/PreferencesModal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { ClientConfig } from '@/services/config';
import {
  CO2_IMPACT_FORMULAS,
  fetchProfileStatistics,
} from '@/services/social';
import { Radii, Spacing, ThemeMode, Typography } from '@/theme/tokens';
import { ProfileStatisticsBundle } from '@/types/social';

const THEME_OPTIONS: { key: ThemeMode; label: string; icon: typeof Sun }[] = [
  { key: 'light', label: 'Light', icon: Sun },
  { key: 'dark', label: 'Dark', icon: Moon },
  { key: 'system', label: 'System', icon: Smartphone },
];

export default function ProfileScreen() {
  const { colors, mode, setMode } = useTheme();
  const {
    user,
    profile,
    preferences,
    isLoading,
    isConfigured,
    schemaMissingWarning,
    signOut,
    refreshProfile,
  } = useAuth();
  const status = ClientConfig.integrationStatus;

  const [stats, setStats] = useState<ProfileStatisticsBundle | null>(null);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [connectionsOpen, setConnectionsOpen] = useState(false);

  const loadStats = useCallback(async () => {
    if (!user?.id) {
      setStats(null);
      return;
    }
    const bundle = await fetchProfileStatistics(user.id);
    setStats(bundle);
  }, [user]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) return loadStats();
      return undefined;
    });
    return () => {
      cancelled = true;
    };
  }, [loadStats]);

  const displayName =
    profile?.display_name ??
    (user?.user_metadata?.display_name as string | undefined) ??
    user?.email ??
    'Guest Mode';

  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s.charAt(0).toUpperCase())
    .join('');

  return (
    <ScreenContainer
      onRefresh={() => void Promise.all([refreshProfile(), loadStats()])}
    >
      <Card variant="elevated" style={styles.profileCard}>
        <View style={styles.profileTop}>
          <View
            style={[styles.avatar, { backgroundColor: colors.primarySoft }]}
          >
            <Text style={[Typography.heading, { color: colors.primary }]}>
              {initials || 'BS'}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[Typography.heading, { color: colors.text }]}>
              {displayName}
            </Text>
            <Text style={[Typography.caption, { color: colors.textMuted }]}>
              {user
                ? `${profile?.home_city ? `${profile.home_city} · ` : ''}${user.email ?? 'Signed in'}`
                : isConfigured
                  ? 'Sign in to sync points, streaks & Kin/Kith'
                  : 'Supabase not configured in .env'}
            </Text>
          </View>
          <Badge
            label={user ? 'Signed In' : 'Guest'}
            tone={user ? 'success' : 'neutral'}
          />
        </View>

        {schemaMissingWarning ? (
          <View
            style={[
              styles.warningBox,
              { backgroundColor: colors.warningSoft, borderColor: colors.warning },
            ]}
          >
            <AlertTriangle size={16} color={colors.warning} />
            <Text style={[Typography.caption, { color: colors.text, flex: 1 }]}>
              {schemaMissingWarning}
            </Text>
          </View>
        ) : null}

        <View style={styles.statRow}>
          {[
            { label: 'Points', value: String(profile?.total_points ?? 0) },
            { label: 'Streak', value: `${profile?.current_streak ?? 0}d` },
            {
              label: 'CO2 Avoided',
              value: `${Number(profile?.estimated_co2_avoided_kg ?? 0).toFixed(1)} kg`,
            },
          ].map((stat) => (
            <View
              key={stat.label}
              style={[
                styles.statBox,
                { backgroundColor: colors.backgroundSecondary },
              ]}
            >
              <Text style={[Typography.heading, { color: colors.text }]}>
                {stat.value}
              </Text>
              <Text style={[Typography.caption, { color: colors.textMuted }]}>
                {stat.label}
              </Text>
            </View>
          ))}
        </View>

        {!isLoading ? (
          user ? (
            <View style={styles.actionGrid}>
              <Button
                label="Preferences & Privacy"
                variant="secondary"
                icon={<Settings size={15} color={colors.primary} />}
                onPress={() => setPrefsOpen(true)}
                style={{ flex: 1 }}
              />
              <Button
                label="Kin / Kith"
                variant="secondary"
                icon={<Users size={15} color={colors.primary} />}
                onPress={() => setConnectionsOpen(true)}
                style={{ minWidth: 112 }}
              />
            </View>
          ) : (
            <View style={styles.authButtons}>
              <Button
                label="Sign In"
                variant="primary"
                icon={<LogIn size={16} color={colors.primaryText} />}
                onPress={() => router.push('/(auth)/login')}
                style={{ flex: 1 }}
              />
              <Button
                label="Sign Up"
                variant="secondary"
                icon={<UserPlus size={16} color={colors.primary} />}
                onPress={() => router.push('/(auth)/signup')}
                style={{ flex: 1 }}
              />
            </View>
          )
        ) : null}
      </Card>

      {user && stats ? (
        <>
          <View style={styles.section}>
            <SectionHeader
              title="Weekly & Monthly Statistics"
              subtitle={`Sensitivity: ${preferences?.sensitivity_level ?? 'standard'} · Alert threshold: ${preferences?.aqi_alert_threshold ?? 101} AQI`}
            />
            <View style={styles.periodGrid}>
              <Card variant="default" style={styles.periodCard}>
                <Text style={[Typography.caption, { color: colors.textMuted }]}>
                  LAST 7 DAYS
                </Text>
                <Text style={[Typography.heading, { color: colors.text, marginTop: 4 }]}>
                  {stats.weeklyPoints} pts
                </Text>
                <Text style={[Typography.caption, { color: colors.textSecondary }]}>
                  {stats.weeklyCompletions} completed · {stats.weeklyCo2Kg} kg CO2
                </Text>
              </Card>
              <Card variant="default" style={styles.periodCard}>
                <Text style={[Typography.caption, { color: colors.textMuted }]}>
                  LAST 30 DAYS
                </Text>
                <Text style={[Typography.heading, { color: colors.text, marginTop: 4 }]}>
                  {stats.monthlyPoints} pts
                </Text>
                <Text style={[Typography.caption, { color: colors.textSecondary }]}>
                  {stats.monthlyCompletions} completed · {stats.monthlyCo2Kg} kg CO2
                </Text>
              </Card>
            </View>
          </View>

          <View style={styles.section}>
            <CompletionChart points={stats.chartPoints} />
          </View>

          <View style={styles.section}>
            <SectionHeader
              title="Achievements"
              subtitle="Unlocked automatically by backend completion checks"
            />
            <View style={styles.achGrid}>
              {stats.achievements.map((ach) => (
                <Card
                  key={ach.id}
                  variant={ach.unlocked ? 'tinted' : 'default'}
                  padding="md"
                  style={styles.achCard}
                >
                  <View style={styles.achHeader}>
                    <Award
                      size={16}
                      color={ach.unlocked ? colors.primary : colors.textMuted}
                    />
                    <Badge
                      label={ach.unlocked ? 'Unlocked' : 'Locked'}
                      tone={ach.unlocked ? 'success' : 'neutral'}
                    />
                  </View>
                  <Text
                    style={[
                      Typography.subheading,
                      { color: colors.text, marginTop: Spacing.xs },
                    ]}
                  >
                    {ach.title}
                  </Text>
                  <Text style={[Typography.caption, { color: colors.textMuted }]}>
                    {ach.description}
                  </Text>
                </Card>
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <SectionHeader
              title="Recent Challenge & Activity History"
              subtitle="Server-verified completions & logged trips"
            />
            {stats.recentCompletions.length === 0 &&
            stats.recentActivities.length === 0 ? (
              <Card variant="default">
                <Text style={[Typography.body, { color: colors.textMuted }]}>
                  No completions or route trips recorded yet.
                </Text>
              </Card>
            ) : (
              <Card variant="default" style={{ gap: Spacing.sm }}>
                {stats.recentCompletions.map((comp) => (
                  <View key={comp.id} style={styles.historyRow}>
                    <CheckCircle2 size={15} color={colors.success} />
                    <View style={{ flex: 1 }}>
                      <Text style={[Typography.body, { color: colors.text }]}>
                        {comp.challenge_title}
                      </Text>
                      <Text style={[Typography.caption, { color: colors.textMuted }]}>
                        +{comp.points_awarded} pts · {comp.co2_avoided_kg.toFixed(2)} kg CO2 ·{' '}
                        {new Date(comp.completed_at).toLocaleDateString()}
                      </Text>
                    </View>
                  </View>
                ))}
                {stats.recentActivities
                  .filter((a) => a.activity_type === 'route_trip')
                  .slice(0, 4)
                  .map((act) => (
                    <View key={act.id} style={styles.historyRow}>
                      <Leaf size={15} color={colors.accent} />
                      <View style={{ flex: 1 }}>
                        <Text style={[Typography.body, { color: colors.text }]}>
                          {act.travel_mode?.toUpperCase() ?? 'TRIP'} ({act.route_preference ?? 'balanced'})
                        </Text>
                        <Text style={[Typography.caption, { color: colors.textMuted }]}>
                          {act.distance_km ?? '--'} km · {act.duration_min ?? '--'} min ·{' '}
                          {new Date(act.created_at).toLocaleDateString()}
                        </Text>
                      </View>
                    </View>
                  ))}
              </Card>
            )}
          </View>
        </>
      ) : null}

      <View style={styles.section}>
        <SectionHeader
          title="CO2 Impact Estimation Method"
          subtitle="Transparent factors (never ungrounded claims)"
        />
        <Card variant="tinted" style={{ gap: Spacing.xs + 2 }}>
          {CO2_IMPACT_FORMULAS.map((line) => (
            <Text
              key={line}
              style={[Typography.caption, { color: colors.textSecondary }]}
            >
              • {line}
            </Text>
          ))}
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader
          title="Appearance"
          subtitle="Persisted across sessions"
        />
        <Card variant="default">
          <View style={styles.themeRow}>
            {THEME_OPTIONS.map((opt) => {
              const active = mode === opt.key;
              const Icon = opt.icon;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => setMode(opt.key)}
                  style={[
                    styles.themeButton,
                    {
                      backgroundColor: active
                        ? colors.primarySoft
                        : colors.backgroundSecondary,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Icon
                    size={16}
                    color={active ? colors.primary : colors.textSecondary}
                  />
                  <Text
                    style={[
                      Typography.caption,
                      {
                        color: active ? colors.primary : colors.textSecondary,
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
        </Card>
      </View>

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
              tone={
                status.googleMapsMobileConfigured.android ? 'success' : 'neutral'
              }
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
              tone={
                status.googleMapsMobileConfigured.ios ? 'success' : 'neutral'
              }
            />
          </View>
          <View style={styles.securityNote}>
            <Shield size={15} color={colors.primary} />
            <Text
              style={[
                Typography.caption,
                { color: colors.textMuted, flex: 1 },
              ]}
            >
              Gemini, Google Server (Routes/Places/Geocoding/AQ), and Supabase
              secret keys stay exclusively in Supabase Edge Functions.
            </Text>
          </View>
        </Card>
      </View>

      {user ? (
        <View style={styles.section}>
          <Button
            label="Sign Out"
            variant="outline"
            icon={<LogOut size={16} color={colors.text} />}
            onPress={() => void signOut()}
          />
        </View>
      ) : null}

      {user ? (
        <>
          <PreferencesModal
            visible={prefsOpen}
            onClose={() => setPrefsOpen(false)}
          />
          <KinKithModal
            visible={connectionsOpen}
            onClose={() => setConnectionsOpen(false)}
            currentUserId={user.id}
          />
        </>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  profileCard: {
    gap: Spacing.md,
  },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radii.sm,
    borderWidth: 1,
  },
  statRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  statBox: {
    flex: 1,
    padding: Spacing.md,
    borderRadius: Radii.sm,
    alignItems: 'center',
  },
  actionGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  authButtons: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  section: {
    marginTop: Spacing.xl,
  },
  periodGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  periodCard: {
    flex: 1,
  },
  achGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  achCard: {
    width: '48.5%',
  },
  achHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  themeRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  themeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: Spacing.sm + 4,
    borderRadius: Radii.sm,
    borderWidth: 1,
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
