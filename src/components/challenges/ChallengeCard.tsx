import {
  CheckCircle2,
  Leaf,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useTheme } from '@/context/ThemeContext';
import { GroupProgressSummary } from '@/services/challenges';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { ChallengeRow, UserChallengeRow } from '@/types/database';
import { formatCategoryLabel } from '@/utils/challenges';

interface ChallengeCardProps {
  challenge: ChallengeRow;
  userChallenge?: UserChallengeRow;
  groupProgress?: GroupProgressSummary;
  personalizationReason?: string;
  personalizationSource: 'gemini_ai' | 'rule_engine';
  safetyBlockReason: string | null;
  isAuthenticated: boolean;
  isPreviewOnly: boolean;
  busy: boolean;
  onStart: () => void;
  onComplete: () => void;
  onRequireAuth: () => void;
}

export function ChallengeCard({
  challenge,
  userChallenge,
  groupProgress,
  personalizationReason,
  personalizationSource,
  safetyBlockReason,
  isAuthenticated,
  isPreviewOnly,
  busy,
  onStart,
  onComplete,
  onRequireAuth,
}: ChallengeCardProps) {
  const { colors } = useTheme();
  const isCompleted = userChallenge?.status === 'completed';
  const isActive = userChallenge?.status === 'active';

  return (
    <Card
      variant={personalizationReason && !safetyBlockReason ? 'tinted' : 'default'}
      style={styles.card}
    >
      <View style={styles.topPills}>
        <Badge label={formatCategoryLabel(challenge.category)} tone="neutral" />
        <Badge
          label={`${challenge.points} pts`}
          tone={isCompleted ? 'success' : 'primary'}
        />
        <Badge
          label={
            challenge.difficulty.charAt(0).toUpperCase() +
            challenge.difficulty.slice(1)
          }
          tone="info"
        />
      </View>

      <View>
        <Text style={[Typography.heading, { color: colors.text }]}>
          {challenge.title}
        </Text>
        <Text
          style={[
            Typography.body,
            { color: colors.textSecondary, marginTop: 4 },
          ]}
        >
          {challenge.description}
        </Text>
      </View>

      {personalizationReason ? (
        <View
          style={[
            styles.reasonBox,
            { backgroundColor: colors.surface, borderColor: colors.primary },
          ]}
        >
          <View style={styles.reasonHeader}>
            <Sparkles size={14} color={colors.primary} />
            <Text
              style={[
                Typography.caption,
                { color: colors.primary, fontWeight: '700' },
              ]}
            >
              {personalizationSource === 'gemini_ai'
                ? 'Gemini Pick for Today'
                : 'Safety-Matched Pick'}
            </Text>
          </View>
          <Text style={[Typography.caption, { color: colors.textSecondary }]}>
            {personalizationReason}
          </Text>
        </View>
      ) : null}

      {safetyBlockReason ? (
        <View
          style={[
            styles.warningBox,
            { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
          ]}
        >
          <ShieldAlert size={15} color={colors.danger} />
          <Text style={[Typography.caption, { color: colors.danger, flex: 1 }]}>
            {safetyBlockReason}
          </Text>
        </View>
      ) : null}

      <View
        style={[
          styles.metaBox,
          { backgroundColor: colors.backgroundSecondary },
        ]}
      >
        <Text style={[Typography.caption, { color: colors.textSecondary }]}>
          Completion criteria: {challenge.completion_criteria}
        </Text>
        {challenge.estimated_co2_kg > 0 ? (
          <View style={styles.impactRow}>
            <Leaf size={13} color={colors.success} />
            <Text style={[Typography.caption, { color: colors.textMuted, flex: 1 }]}>
              Est. {Number(challenge.estimated_co2_kg).toFixed(2)} kg CO2 avoided
              {challenge.impact_formula_note
                ? ` · ${challenge.impact_formula_note}`
                : ''}
            </Text>
          </View>
        ) : null}
        {challenge.scope === 'kin_kith' && groupProgress ? (
          <View style={styles.impactRow}>
            <Users size={13} color={colors.accent} />
            <Text style={[Typography.caption, { color: colors.textMuted }]}>
              Kin/Kith: {groupProgress.completed_members} completed ·{' '}
              {groupProgress.active_members} active
            </Text>
          </View>
        ) : null}
      </View>

      {isCompleted ? (
        <View
          style={[
            styles.completedBanner,
            { backgroundColor: colors.successSoft },
          ]}
        >
          <CheckCircle2 size={16} color={colors.success} />
          <Text
            style={[
              Typography.subheading,
              { color: colors.success, fontSize: 14 },
            ]}
          >
            Completed for this {challenge.duration} period
          </Text>
        </View>
      ) : isPreviewOnly ? (
        <Button
          label="Preview Only (Apply SQL Migrations to Enable)"
          variant="outline"
          disabled
          onPress={() => undefined}
        />
      ) : !isAuthenticated ? (
        <Button
          label="Sign In to Start Challenge"
          variant="secondary"
          onPress={onRequireAuth}
        />
      ) : safetyBlockReason ? (
        <Button
          label="Paused by Air Quality Safety Gate"
          variant="outline"
          disabled
          onPress={() => undefined}
        />
      ) : isActive ? (
        <Button
          label="Mark Completed"
          variant="primary"
          loading={busy}
          onPress={onComplete}
        />
      ) : (
        <Button
          label="Start Challenge"
          variant="secondary"
          loading={busy}
          onPress={onStart}
        />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.sm + 2,
  },
  topPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  reasonBox: {
    padding: Spacing.sm + 2,
    borderRadius: Radii.sm,
    borderWidth: 1,
    gap: 3,
  },
  reasonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.xs + 2,
    padding: Spacing.sm + 2,
    borderRadius: Radii.sm,
    borderWidth: 1,
  },
  metaBox: {
    padding: Spacing.sm + 2,
    borderRadius: Radii.sm,
    gap: 5,
  },
  impactRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
  },
  completedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: Spacing.sm + 3,
    borderRadius: Radii.sm,
  },
});
