export type SensitivityLevel =
  | 'standard'
  | 'sensitive'
  | 'asthma_respiratory'
  | 'elderly_child';

export type CommuteMode = 'drive' | 'walk' | 'run' | 'transit';
export type RouteStyle = 'fast' | 'balanced' | 'peaceful';
export type ThemePreference = 'light' | 'dark' | 'system';

export type ChallengeCategory =
  | 'transportation'
  | 'indoor_air_quality'
  | 'energy_conservation'
  | 'sustainable_lifestyle'
  | 'community_participation';

export type ChallengeDifficulty = 'easy' | 'medium' | 'hard';
export type ChallengeDuration = 'daily' | 'weekly' | 'monthly';
export type ChallengeScope = 'individual' | 'kin_kith';

export interface ProfileRow {
  id: string;
  display_name: string;
  avatar_url: string | null;
  home_city: string | null;
  home_lat: number | null;
  home_lng: number | null;
  location_sharing_enabled: boolean;
  leaderboard_opt_in: boolean;
  total_points: number;
  current_streak: number;
  longest_streak: number;
  last_completion_date: string | null;
  estimated_co2_avoided_kg: number;
  created_at: string;
  updated_at: string;
}

export interface UserPreferencesRow {
  user_id: string;
  sensitivity_level: SensitivityLevel;
  preferred_commute_mode: CommuteMode;
  preferred_route_style: RouteStyle;
  theme_preference: ThemePreference;
  indoor_purifier_available: boolean;
  aqi_alert_threshold: number;
  updated_at: string;
}

export interface ChallengeRow {
  id: string;
  title: string;
  description: string;
  category: ChallengeCategory;
  difficulty: ChallengeDifficulty;
  duration: ChallengeDuration;
  scope: ChallengeScope;
  completion_criteria: string;
  points: number;
  min_safe_aqi: number | null;
  max_safe_aqi: number | null;
  estimated_co2_kg: number;
  impact_formula_note: string | null;
  is_active: boolean;
}

export interface UserChallengeRow {
  id: string;
  user_id: string;
  challenge_id: string;
  status: 'active' | 'completed' | 'abandoned';
  progress_percent: number;
  period_key: string;
  started_at: string;
  completed_at: string | null;
}

export interface LeaderboardEntryRow {
  rank_position: number;
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  points: number;
  completed_challenges: number;
  co2_avoided_kg: number;
  is_current_user: boolean;
}
