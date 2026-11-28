import { router } from 'expo-router';
import { AlertTriangle, Sparkles, Trophy } from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ChallengeCard } from '@/components/challenges/ChallengeCard';
import { StreakStatsBar } from '@/components/challenges/StreakStatsBar';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StateCard } from '@/components/ui/StateCard';
import { useAssistant } from '@/context/AssistantContext';
import { useAuth } from '@/context/AuthContext';
import { useEnvironment } from '@/context/EnvironmentContext';
import { useTheme } from '@/context/ThemeContext';
import {
  completeChallengeOnBackend,
  fetchChallengePersonalization,
  fetchChallengesBundle,
  GroupProgressSummary,
  startChallenge,
} from '@/services/challenges';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import {
  ChallengeCategory,
  ChallengeDuration,
  ChallengeRow,
  ChallengeScope,
  UserChallengeRow,
} from '@/types/database';
import {
  getChallengeSafetyBlockReason,
  getPeriodKey,
} from '@/utils/challenges';

const CATEGORY_FILTERS: { key: 'all' | ChallengeCategory; label: string }[] = [
  { key: 'all', label: 'All Categories' },
  { key: 'transportation', label: 'Transportation' },
  { key: 'indoor_air_quality', label: 'Indoor Air Quality' },
  { key: 'energy_conservation', label: 'Energy' },
  { key: 'sustainable_lifestyle', label: 'Sustainable Lifestyle' },
  { key: 'community_participation', label: 'Community' },
];

export default function ChallengesScreen() {
  const { colors } = useTheme();
  const { openAssistant } = useAssistant();
  const { user, profile, preferences, refreshProfile } = useAuth();
  const { snapshot } = useEnvironment();

  const [scope, setScope] = useState<ChallengeScope>('individual');
  const [duration, setDuration] = useState<ChallengeDuration>('daily');
  const [selectedCategory, setSelectedCategory] = useState<
    'all' | ChallengeCategory
  >('all');

  const [challenges, setChallenges] = useState<ChallengeRow[]>([]);
  const [userChallenges, setUserChallenges] = useState<UserChallengeRow[]>([]);
  const [groupProgress, setGroupProgress] = useState<
    Record<string, GroupProgressSummary>
  >({});
  const [catalogSource, setCatalogSource] = useState<
    'supabase_live' | 'local_preview'
  >('supabase_live');
  const [schemaWarning, setSchemaWarning] = useState<string | null>(null);
  const [personalizationSource, setPersonalizationSource] = useState<
    'gemini_ai' | 'rule_engine'
  >('rule_engine');
  const [reasons, setReasons] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const sensitivity = preferences?.sensitivity_level ?? 'standard';
  const commuteMode = preferences?.preferred_commute_mode ?? 'transit';
  const currentAqi = snapshot?.aqi ?? null;
  const weatherSummary = snapshot?.weatherSummary ?? 'Unknown weather';

  const loadChallenges = useCallback(
    async (isRefresh: boolean) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorMessage(null);

      try {
        const bundle = await fetchChallengesBundle(user?.id);
        setChallenges(bundle.challenges);
        setUserChallenges(bundle.userChallenges);
        setGroupProgress(bundle.groupProgress);
        setCatalogSource(bundle.catalogSource);
        setSchemaWarning(bundle.schemaWarning ?? null);

        const pers = await fetchChallengePersonalization(
          bundle.challenges,
          currentAqi,
          weatherSummary,
          sensitivity,
          commuteMode
        );
        setPersonalizationSource(pers.source);
        setReasons(pers.reasons);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to load challenges.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user, currentAqi, weatherSummary, sensitivity, commuteMode]
  );

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        return loadChallenges(false);
      }
      return undefined;
    });
    return () => {
      cancelled = true;
    };
  }, [loadChallenges]);

  const filteredChallenges = useMemo(() => {
    return challenges.filter((c) => {
      if (c.scope !== scope) return false;
      if (c.duration !== duration) return false;
      if (selectedCategory !== 'all' && c.category !== selectedCategory) {
        return false;
      }
      return true;
    });
  }, [challenges, scope, duration, selectedCategory]);

  const activePeriodKey = getPeriodKey(duration);

  const userChallengeById = useMemo(() => {
    const map: Record<string, UserChallengeRow> = {};
    for (const uc of userChallenges) {
      if (uc.period_key === activePeriodKey) {
        map[uc.challenge_id] = uc;
      }
    }
    return map;
  }, [userChallenges, activePeriodKey]);

  const handleStart = async (challenge: ChallengeRow) => {
    if (!user?.id) {
      router.push('/(auth)/login');
      return;
    }
    setBusyId(challenge.id);
    try {
      const started = await startChallenge(user.id, challenge);
      setUserChallenges((prev) => [
        ...prev.filter((u) => u.id !== started.id),
        started,
      ]);
    } catch (err) {
      Alert.alert(
        'Could not start challenge',
        err instanceof Error ? err.message : 'Unexpected error'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleComplete = async (challenge: ChallengeRow) => {
    setBusyId(challenge.id);
    try {
      const result = await completeChallengeOnBackend(challenge, currentAqi);
      await Promise.all([loadChallenges(true), refreshProfile()]);
      Alert.alert(
        'Challenge Verified!',
        `Earned +${result.points_awarded} pts. Total: ${result.total_points} pts · Streak: ${result.current_streak}d.`
      );
    } catch (err) {
      Alert.alert(
        'Completion Blocked',
        err instanceof Error ? err.message : 'Unable to verify completion'
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <ScreenContainer
      refreshing={refreshing}
      onRefresh={() => void loadChallenges(true)}
    >
      <View style={styles.topHeader}>
        <View style={{ flex: 1 }}>
          <Text style={[Typography.title, { color: colors.text }]}>
            Challenges
          </Text>
          <Text style={[Typography.caption, { color: colors.textMuted }]}>
            Vetted habits with backend-enforced safety & points
          </Text>
        </View>
        <Badge
          label={
            personalizationSource === 'gemini_ai'
              ? 'Gemini Personalized'
              : 'Safety-Ranked'
          }
          tone="primary"
          icon={<Sparkles size={12} color={colors.primary} />}
        />
      </View>

      <StreakStatsBar
        points={profile?.total_points ?? 0}
        streak={profile?.current_streak ?? 0}
        co2AvoidedKg={Number(profile?.estimated_co2_avoided_kg ?? 0)}
      />

      {schemaWarning ? (
        <Card
          padding="md"
          style={{
            backgroundColor: colors.warningSoft,
            borderColor: colors.warning,
            marginBottom: Spacing.md,
          }}
        >
          <View style={styles.warningRow}>
            <AlertTriangle size={16} color={colors.warning} />
            <Text style={[Typography.caption, { color: colors.text, flex: 1 }]}>
              {schemaWarning}
            </Text>
          </View>
        </Card>
      ) : null}

      <View
        style={[
          styles.segmentedTrack,
          { backgroundColor: colors.backgroundSecondary, borderColor: colors.border },
        ]}
      >
        {(
          [
            { key: 'individual', label: 'Individual' },
            { key: 'kin_kith', label: 'Kin / Kith' },
          ] as const
        ).map((item) => {
          const active = scope === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => setScope(item.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${item.label} challenges`}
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

      <View style={styles.filterRow}>
        {(['daily', 'weekly', 'monthly'] as const).map((period) => {
          const active = duration === period;
          return (
            <Pressable
              key={period}
              onPress={() => setDuration(period)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${period} challenges`}
              style={[
                styles.filterPill,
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
                {period.charAt(0).toUpperCase() + period.slice(1)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryScroll}
      >
        {CATEGORY_FILTERS.map((cat) => {
          const active = selectedCategory === cat.key;
          return (
            <Pressable
              key={cat.key}
              onPress={() => setSelectedCategory(cat.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`Filter by ${cat.label}`}
              style={[
                styles.categoryChip,
                {
                  backgroundColor: active ? colors.primarySoft : colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  Typography.caption,
                  {
                    color: active ? colors.primary : colors.textSecondary,
                    fontWeight: '600',
                  },
                ]}
              >
                {cat.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <SectionHeader
        title={`${scope === 'individual' ? 'Individual' : 'Kin & Kith'} · ${duration.charAt(0).toUpperCase() + duration.slice(1)}`}
        subtitle={
          currentAqi !== null
            ? `Safety checked at live US AQI ${currentAqi}`
            : 'Live AQI unavailable — outdoor safety gates standby'
        }
      />

      {loading ? (
        <Card variant="default" style={styles.loadingCard}>
          <ActivityIndicator color={colors.primary} />
          <Text style={[Typography.body, { color: colors.textMuted }]}>
            Loading vetted challenges...
          </Text>
        </Card>
      ) : errorMessage ? (
        <StateCard
          icon={<Trophy size={24} color={colors.danger} />}
          title="Could Not Load Challenges"
          description={errorMessage}
          actionLabel="Retry"
          onAction={() => void loadChallenges(true)}
        />
      ) : filteredChallenges.length === 0 ? (
        <StateCard
          icon={<Trophy size={24} color={colors.primary} />}
          title="No Matching Challenges"
          description="Try switching duration (Daily / Weekly / Monthly) or clearing the category filter."
          actionLabel="Ask AI for Daily Habits"
          onAction={() =>
            openAssistant('What challenges should I complete today?')
          }
        />
      ) : (
        <View style={styles.list}>
          {filteredChallenges.map((challenge) => (
            <ChallengeCard
              key={challenge.id}
              challenge={challenge}
              userChallenge={userChallengeById[challenge.id]}
              groupProgress={groupProgress[challenge.id]}
              personalizationReason={reasons[challenge.id]}
              personalizationSource={personalizationSource}
              safetyBlockReason={getChallengeSafetyBlockReason(
                challenge,
                currentAqi,
                sensitivity
              )}
              isAuthenticated={Boolean(user?.id)}
              isPreviewOnly={catalogSource === 'local_preview'}
              busy={busyId === challenge.id}
              onStart={() => void handleStart(challenge)}
              onComplete={() => void handleComplete(challenge)}
              onRequireAuth={() => router.push('/(auth)/login')}
            />
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  warningRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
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
  filterRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  filterPill: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 3,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  categoryScroll: {
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
  },
  categoryChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  loadingCard: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    gap: Spacing.sm,
  },
  list: {
    gap: Spacing.md,
  },
});
