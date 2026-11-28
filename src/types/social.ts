export type LeaderboardScope = 'all' | 'kin' | 'kith';
export type LeaderboardPeriod = 'weekly' | 'monthly';

export interface KinKithConnection {
  connection_id: string;
  peer_id: string;
  display_name: string;
  avatar_url: string | null;
  relationship_type: 'kin' | 'kith';
  status: 'pending' | 'accepted' | 'declined' | 'blocked';
  direction: 'incoming' | 'outgoing';
  total_points: number;
  current_streak: number;
  estimated_co2_avoided_kg: number;
  share_location: boolean;
  peer_city: string | null;
}

export interface AchievementWithStatus {
  id: string;
  title: string;
  description: string;
  category: string;
  icon_name: string;
  points_threshold: number | null;
  streak_threshold: number | null;
  co2_threshold_kg: number | null;
  unlocked: boolean;
  unlocked_at: string | null;
}

export interface ChallengeCompletionRecord {
  id: string;
  challenge_id: string;
  challenge_title: string;
  category: string;
  points_awarded: number;
  co2_avoided_kg: number;
  completed_at: string;
}

export interface ActivityHistoryRecord {
  id: string;
  activity_type: 'route_trip' | 'challenge_completed' | 'aqi_check' | 'assistant_query';
  travel_mode: string | null;
  route_preference: string | null;
  distance_km: number | null;
  duration_min: number | null;
  estimated_exposure_score: number | null;
  co2_avoided_kg: number;
  created_at: string;
}

export interface DailyChartPoint {
  label: string;
  completions: number;
  points: number;
}

export interface ProfileStatisticsBundle {
  weeklyPoints: number;
  weeklyCompletions: number;
  weeklyCo2Kg: number;
  monthlyPoints: number;
  monthlyCompletions: number;
  monthlyCo2Kg: number;
  chartPoints: DailyChartPoint[];
  recentCompletions: ChallengeCompletionRecord[];
  recentActivities: ActivityHistoryRecord[];
  achievements: AchievementWithStatus[];
}
