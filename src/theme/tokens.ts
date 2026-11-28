export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export type AqiCategoryKey =
  | 'good'
  | 'moderate'
  | 'sensitive'
  | 'unhealthy'
  | 'very_unhealthy'
  | 'hazardous';

export interface ThemeColors {
  background: string;
  backgroundSecondary: string;
  surface: string;
  surfaceElevated: string;
  surfaceTinted: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primaryText: string;
  primarySoft: string;
  accent: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  tabBar: string;
  tabBarBorder: string;
  tabInactive: string;
  overlay: string;
}

export const LightColors: ThemeColors = {
  background: '#F3F7F6',
  backgroundSecondary: '#E9F0EE',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceTinted: '#EAF6F4',
  border: '#DCE6E3',
  borderStrong: '#BFD2CD',
  text: '#0F1F1C',
  textSecondary: '#3C544F',
  textMuted: '#68807B',
  primary: '#0D9488',
  primaryText: '#FFFFFF',
  primarySoft: '#CCFBF1',
  accent: '#0284C7',
  success: '#10B981',
  successSoft: '#D1FAE5',
  warning: '#D97706',
  warningSoft: '#FEF3C7',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  tabBar: '#FFFFFF',
  tabBarBorder: '#DCE6E3',
  tabInactive: '#6B827D',
  overlay: 'rgba(15, 31, 28, 0.45)',
};

export const DarkColors: ThemeColors = {
  background: '#091211',
  backgroundSecondary: '#0F1C1A',
  surface: '#12201E',
  surfaceElevated: '#182A27',
  surfaceTinted: '#112B28',
  border: '#203632',
  borderStrong: '#2D4B46',
  text: '#EFF7F5',
  textSecondary: '#B3C9C4',
  textMuted: '#78948E',
  primary: '#2DD4BF',
  primaryText: '#06201D',
  primarySoft: '#134E4A',
  accent: '#38BDF8',
  success: '#34D399',
  successSoft: '#064E3B',
  warning: '#FBBF24',
  warningSoft: '#451A03',
  danger: '#F87171',
  dangerSoft: '#450A0A',
  tabBar: '#0D1817',
  tabBarBorder: '#1E3330',
  tabInactive: '#6D8882',
  overlay: 'rgba(0, 0, 0, 0.65)',
};

export const AqiPalette: Record<
  AqiCategoryKey,
  {
    label: string;
    shortLabel: string;
    color: string;
    softLight: string;
    softDark: string;
    range: string;
  }
> = {
  good: {
    label: 'Good',
    shortLabel: 'Good',
    color: '#10B981',
    softLight: '#D1FAE5',
    softDark: '#064E3B',
    range: '0–50',
  },
  moderate: {
    label: 'Moderate',
    shortLabel: 'Moderate',
    color: '#EAB308',
    softLight: '#FEF9C3',
    softDark: '#422006',
    range: '51–100',
  },
  sensitive: {
    label: 'Unhealthy for Sensitive Groups',
    shortLabel: 'Sensitive',
    color: '#F97316',
    softLight: '#FFEDD5',
    softDark: '#431407',
    range: '101–150',
  },
  unhealthy: {
    label: 'Unhealthy',
    shortLabel: 'Unhealthy',
    color: '#EF4444',
    softLight: '#FEE2E2',
    softDark: '#450A0A',
    range: '151–200',
  },
  very_unhealthy: {
    label: 'Very Unhealthy',
    shortLabel: 'Very Unhealthy',
    color: '#8B5CF6',
    softLight: '#EDE9FE',
    softDark: '#2E1065',
    range: '201–300',
  },
  hazardous: {
    label: 'Hazardous',
    shortLabel: 'Hazardous',
    color: '#9F1239',
    softLight: '#FFE4E6',
    softDark: '#4C0519',
    range: '301+',
  },
};

export function getAqiCategory(aqi: number): AqiCategoryKey {
  if (aqi <= 50) return 'good';
  if (aqi <= 100) return 'moderate';
  if (aqi <= 150) return 'sensitive';
  if (aqi <= 200) return 'unhealthy';
  if (aqi <= 300) return 'very_unhealthy';
  return 'hazardous';
}

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const Radii = {
  sm: 10,
  md: 16,
  lg: 22,
  pill: 999,
} as const;

export const Typography = {
  hero: { fontSize: 34, lineHeight: 40, fontWeight: '700' as const, letterSpacing: -0.8 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '700' as const, letterSpacing: -0.4 },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: '600' as const, letterSpacing: -0.2 },
  subheading: { fontSize: 15, lineHeight: 20, fontWeight: '600' as const },
  body: { fontSize: 14, lineHeight: 20, fontWeight: '400' as const },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' as const },
  micro: { fontSize: 11, lineHeight: 14, fontWeight: '600' as const, letterSpacing: 0.4 },
} as const;
