import type {
  ChallengeCategory,
  ChallengeDuration,
  ChallengeRow,
  SensitivityLevel,
} from '@/types/database';

export function getPeriodKey(
  duration: ChallengeDuration,
  now = new Date()
): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');

  if (duration === 'daily') {
    return `${year}-${month}-${day}`;
  }
  if (duration === 'monthly') {
    return `${year}-${month}`;
  }

  // ISO week key e.g. 2026-W48
  const target = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((target.getTime() - yearStart.getTime()) / 86400000 + 1) / 7
  );
  return `${target.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getChallengeSafetyBlockReason(
  challenge: ChallengeRow,
  currentAqi: number | null,
  sensitivity: SensitivityLevel
): string | null {
  if (currentAqi === null) return null;

  const effectiveMax =
    challenge.max_safe_aqi !== null && sensitivity !== 'standard'
      ? Math.min(challenge.max_safe_aqi, 90)
      : challenge.max_safe_aqi;

  if (effectiveMax !== null && currentAqi > effectiveMax) {
    return `Blocked for safety: current US AQI (${currentAqi}) exceeds safe limit (${effectiveMax}).`;
  }
  if (challenge.min_safe_aqi !== null && currentAqi < challenge.min_safe_aqi) {
    return `Applies when AQI is ${challenge.min_safe_aqi}+ (currently ${currentAqi}).`;
  }
  return null;
}

export function formatCategoryLabel(cat: ChallengeCategory): string {
  switch (cat) {
    case 'transportation':
      return 'Transportation';
    case 'indoor_air_quality':
      return 'Indoor Air Quality';
    case 'energy_conservation':
      return 'Energy Conservation';
    case 'sustainable_lifestyle':
      return 'Sustainable Lifestyle';
    case 'community_participation':
      return 'Community';
  }
}

/**
 * Deterministic personalization & explanation fallback when Gemini backend
 * Edge Function is unavailable. Selects strictly from vetted challenge IDs.
 */
export function computeDeterministicPersonalization(
  challenges: ChallengeRow[],
  currentAqi: number | null,
  sensitivity: SensitivityLevel,
  preferredCommuteMode: string
): Record<string, string> {
  const reasons: Record<string, string> = {};

  for (const ch of challenges) {
    const blocked = getChallengeSafetyBlockReason(ch, currentAqi, sensitivity);
    if (blocked) continue;

    if (
      currentAqi !== null &&
      currentAqi > 100 &&
      ch.category === 'indoor_air_quality'
    ) {
      reasons[ch.id] = `Recommended today: outdoor US AQI is ${currentAqi}, making indoor particulate control a high-value priority.`;
    } else if (
      currentAqi !== null &&
      currentAqi > 100 &&
      ch.min_safe_aqi !== null &&
      currentAqi >= ch.min_safe_aqi
    ) {
      reasons[ch.id] = `Triggered by elevated AQI (${currentAqi}) to reduce personal smog exposure.`;
    } else if (
      ch.category === 'transportation' &&
      (preferredCommuteMode === 'drive' || preferredCommuteMode === 'transit')
    ) {
      reasons[ch.id] = `Aligns with your ${preferredCommuteMode} commute profile to curb emissions.`;
    } else if (
      currentAqi !== null &&
      currentAqi <= 75 &&
      ch.max_safe_aqi !== null
    ) {
      reasons[ch.id] = `Current AQI (${currentAqi}) is within safe bounds for this activity.`;
    }
  }

  return reasons;
}

/**
 * Read-only mirror of the vetted SQL catalog used strictly for previewing
 * when database migrations have not been applied yet. Points & completions
 * remain strictly disabled until Supabase tables & RPCs are active.
 */
export const VETTED_CHALLENGES_PREVIEW: ChallengeRow[] = [
  {
    id: 'tr-public-transit-daily',
    title: 'Metro or Bus Commute',
    description:
      'Replace a solo car commute with public transit to reduce tailpipe emissions and urban PM.',
    category: 'transportation',
    difficulty: 'easy',
    duration: 'daily',
    scope: 'individual',
    completion_criteria:
      'Complete at least one round-trip or one-way commute by bus, metro, or rail.',
    points: 40,
    min_safe_aqi: null,
    max_safe_aqi: null,
    estimated_co2_kg: 1.44,
    impact_formula_note:
      'Assumes ~8 km trip shifted from average passenger car (~0.18 kg CO2/km) to urban transit (~0.06 kg CO2/km).',
    is_active: true,
  },
  {
    id: 'iaq-damp-dust-daily',
    title: 'Damp-Cloth Dust Removal',
    description:
      'Wipe indoor surfaces and window sills with a damp microfiber cloth to trap settled particulate matter.',
    category: 'indoor_air_quality',
    difficulty: 'easy',
    duration: 'daily',
    scope: 'individual',
    completion_criteria:
      'Clean primary living surfaces using a damp cloth instead of dry sweeping.',
    points: 25,
    min_safe_aqi: null,
    max_safe_aqi: null,
    estimated_co2_kg: 0,
    impact_formula_note:
      'Exposure-reduction habit: lowers indoor resuspended PM without claiming CO2 savings.',
    is_active: true,
  },
  {
    id: 'tr-clean-walk-commute',
    title: 'Clean-Air Walkable Errand',
    description:
      'Walk for a short errand under 2 km instead of driving, only when local AQI is within safe limits.',
    category: 'transportation',
    difficulty: 'easy',
    duration: 'daily',
    scope: 'individual',
    completion_criteria: 'Walk an errand under 2 km when AQI is 100 or below.',
    points: 35,
    min_safe_aqi: null,
    max_safe_aqi: 100,
    estimated_co2_kg: 0.36,
    impact_formula_note: 'Assumes ~2 km car trip avoided (~0.18 kg CO2/km).',
    is_active: true,
  },
  {
    id: 'en-standby-power-daily',
    title: 'Cut Phantom Standby Loads',
    description:
      'Power off idle entertainment centers, chargers, and desk monitors overnight.',
    category: 'energy_conservation',
    difficulty: 'easy',
    duration: 'daily',
    scope: 'individual',
    completion_criteria: 'Switch off unused power strips before sleep.',
    points: 25,
    min_safe_aqi: null,
    max_safe_aqi: null,
    estimated_co2_kg: 0.28,
    impact_formula_note:
      'Assumes ~0.4 kWh overnight standby load avoided (~0.70 kg CO2/kWh).',
    is_active: true,
  },
  {
    id: 'tr-carpool-kin-weekly',
    title: 'Kin/Kith Carpool Week',
    description:
      'Coordinate shared rides with family or friends for school, office, or weekend errands.',
    category: 'transportation',
    difficulty: 'medium',
    duration: 'weekly',
    scope: 'kin_kith',
    completion_criteria:
      'Complete 3 shared trips with a Kin or Kith connection this week.',
    points: 90,
    min_safe_aqi: null,
    max_safe_aqi: null,
    estimated_co2_kg: 4.32,
    impact_formula_note:
      'Assumes 3 x 8 km solo car trips consolidated (~0.18 kg CO2/km avoided).',
    is_active: true,
  },
];
