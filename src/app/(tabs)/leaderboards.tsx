import { router } from 'expo-router';
import { Award, Lock, Trophy, UserPlus, Users } from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { KinKithModal } from '@/components/leaderboards/KinKithModal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StateCard } from '@/components/ui/StateCard';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { fetchLeaderboard } from '@/services/social';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { LeaderboardEntryRow } from '@/types/database';
import { LeaderboardPeriod, LeaderboardScope } from '@/types/social';

export default function LeaderboardsScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();

  const [scope, setScope] = useState<LeaderboardScope>('all');
  const [period, setPeriod] = useState<LeaderboardPeriod>('weekly');
  const [entries, setEntries] = useState<LeaderboardEntryRow[]>([]);
  const [requiresAuth, setRequiresAuth] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [connectionsOpen, setConnectionsOpen] = useState(false);

  const loadBoard = useCallback(
    async (isRefresh: boolean) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorMsg(null);
      const res = await fetchLeaderboard(scope, period);
      setEntries(res.entries);
      setRequiresAuth(res.requiresAuth);
      setErrorMsg(res.error ?? null);
      setLoading(false);
      setRefreshing(false);
    },
    [scope, period]
  );

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) return loadBoard(false);
      return undefined;
    });
    return () => {
      cancelled = true;
    };
  }, [loadBoard, user]);

  const groupTotals = useMemo(() => {
    let totalPoints = 0;
    let totalCo2 = 0;
    let totalCompleted = 0;
    for (const e of entries) {
      totalPoints += Number(e.points ?? 0);
      totalCo2 += Number(e.co2_avoided_kg ?? 0);
      totalCompleted += Number(e.completed_challenges ?? 0);
    }
    return { totalPoints, totalCo2, totalCompleted };
  }, [entries]);

  return (
    <ScreenContainer
      refreshing={refreshing}
      onRefresh={() => void loadBoard(true)}
    >
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[Typography.title, { color: colors.text }]}>
            Leaderboards
          </Text>
          <Text style={[Typography.caption, { color: colors.textMuted }]}>
            All, Kin (family), and Kith (friends) sustainability rankings
          </Text>
        </View>
        {user ? (
          <Button
            label="Kin / Kith"
            variant="secondary"
            icon={<UserPlus size={15} color={colors.primary} />}
            onPress={() => setConnectionsOpen(true)}
            style={{ minHeight: 38, paddingHorizontal: Spacing.md }}
          />
        ) : (
          <Badge label="RLS Protected" tone="info" />
        )}
      </View>

      <View
        style={[
          styles.segmentedTrack,
          { backgroundColor: colors.backgroundSecondary, borderColor: colors.border },
        ]}
      >
        {(
          [
            { key: 'all', label: 'All' },
            { key: 'kin', label: 'Kin' },
            { key: 'kith', label: 'Kith' },
          ] as const
        ).map((item) => {
          const active = scope === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => setScope(item.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${item.label} leaderboard scope`}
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

      <View style={styles.periodRow}>
        {(['weekly', 'monthly'] as const).map((item) => {
          const active = period === item;
          return (
            <Pressable
              key={item}
              onPress={() => setPeriod(item)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${item === 'weekly' ? 'Weekly' : 'Monthly'} standings`}
              style={[
                styles.periodPill,
                {
                  backgroundColor: active ? colors.primary : colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  Typography.caption,
                  {
                    color: active ? colors.primaryText : colors.textSecondary,
                    fontWeight: '600',
                  },
                ]}
              >
                {item === 'weekly' ? 'Weekly' : 'Monthly'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {loading ? (
        <Card variant="default" style={styles.loadingCard}>
          <ActivityIndicator color={colors.primary} />
          <Text style={[Typography.body, { color: colors.textMuted }]}>
            Loading verified standings...
          </Text>
        </Card>
      ) : requiresAuth ? (
        <View style={styles.section}>
          <StateCard
            icon={<Users size={24} color={colors.primary} />}
            title="Sign In to View Leaderboards"
            description="Standings are isolated under Supabase Row Level Security. Sign in to compare weekly & monthly progress with All, Kin, and Kith."
            actionLabel="Sign In"
            onAction={() => router.push('/(auth)/login')}
          />
        </View>
      ) : errorMsg ? (
        <View style={styles.section}>
          <StateCard
            icon={<Trophy size={24} color={colors.warning} />}
            title="Leaderboard Unavailable"
            description={errorMsg}
            actionLabel="Retry"
            onAction={() => void loadBoard(true)}
          />
        </View>
      ) : (
        <View style={styles.section}>
          <Card variant="tinted" style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              <View style={styles.summaryItem}>
                <Text style={[Typography.caption, { color: colors.textMuted }]}>
                  Group Points
                </Text>
                <Text style={[Typography.heading, { color: colors.text }]}>
                  {groupTotals.totalPoints}
                </Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={[Typography.caption, { color: colors.textMuted }]}>
                  Challenges
                </Text>
                <Text style={[Typography.heading, { color: colors.text }]}>
                  {groupTotals.totalCompleted}
                </Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={[Typography.caption, { color: colors.textMuted }]}>
                  Est. CO2 Avoided
                </Text>
                <Text style={[Typography.heading, { color: colors.success }]}>
                  {groupTotals.totalCo2.toFixed(1)} kg
                </Text>
              </View>
            </View>
          </Card>

          <SectionHeader
            title={`${scope.toUpperCase()} · ${period === 'weekly' ? 'Weekly' : 'Monthly'} Rankings`}
            subtitle={`${entries.length} opted-in participant(s)`}
          />

          {entries.length === 0 ? (
            <StateCard
              icon={<Users size={24} color={colors.primary} />}
              title={`No ${scope.toUpperCase()} Entries Yet`}
              description={
                scope === 'all'
                  ? 'Complete a challenge to appear on the leaderboard.'
                  : `Add accepted ${scope === 'kin' ? 'family (Kin)' : 'friend (Kith)'} connections to see group rankings.`
              }
              actionLabel={scope === 'all' ? 'Go to Challenges' : 'Invite Kin / Kith'}
              onAction={() => {
                if (scope === 'all') {
                  router.push('/(tabs)/challenges');
                } else {
                  setConnectionsOpen(true);
                }
              }}
            />
          ) : (
            <View style={styles.list}>
              {entries.map((entry) => (
                <Card
                  key={entry.user_id}
                  variant={entry.is_current_user ? 'tinted' : 'default'}
                  padding="md"
                  style={
                    entry.is_current_user
                      ? { borderColor: colors.primary, borderWidth: 1.5 }
                      : undefined
                  }
                >
                  <View style={styles.rankRow}>
                    <View
                      style={[
                        styles.rankBadge,
                        {
                          backgroundColor:
                            entry.rank_position === 1
                              ? colors.warningSoft
                              : colors.backgroundSecondary,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          Typography.subheading,
                          {
                            color:
                              entry.rank_position === 1
                                ? colors.warning
                                : colors.text,
                          },
                        ]}
                      >
                        #{entry.rank_position}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[Typography.subheading, { color: colors.text }]}>
                        {entry.display_name}
                        {entry.is_current_user ? ' (You)' : ''}
                      </Text>
                      <Text style={[Typography.caption, { color: colors.textMuted }]}>
                        {entry.completed_challenges} challenge(s) ·{' '}
                        {Number(entry.co2_avoided_kg).toFixed(2)} kg CO2 avoided
                      </Text>
                    </View>
                    <View style={styles.pointsCol}>
                      <Award size={14} color={colors.primary} />
                      <Text
                        style={[
                          Typography.subheading,
                          { color: colors.primary },
                        ]}
                      >
                        {entry.points} pts
                      </Text>
                    </View>
                  </View>
                </Card>
              ))}
            </View>
          )}
        </View>
      )}

      <Card variant="tinted" style={styles.privacyCard}>
        <View style={styles.privacyRow}>
          <Lock size={16} color={colors.primary} />
          <Text
            style={[
              Typography.caption,
              { color: colors.textSecondary, flex: 1 },
            ]}
          >
            Privacy Guarantee: Location sharing is strictly optional and
            decoupled from leaderboard participation. Coordinates and private
            profile fields are never exposed in leaderboard queries.
          </Text>
        </View>
      </Card>

      <KinKithModal
        visible={connectionsOpen}
        onClose={() => {
          setConnectionsOpen(false);
          void loadBoard(true);
        }}
        currentUserId={user?.id}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  segmentedTrack: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: Radii.md,
    borderWidth: 1,
    gap: 4,
  },
  segmentedItem: {
    flex: 1,
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radii.sm + 2,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  periodRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  periodPill: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 3,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  loadingCard: {
    marginTop: Spacing.lg,
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    gap: Spacing.sm,
  },
  section: {
    marginTop: Spacing.lg,
  },
  summaryCard: {
    marginBottom: Spacing.lg,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  list: {
    gap: Spacing.sm,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  rankBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pointsCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  privacyCard: {
    marginTop: Spacing.lg,
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
});
