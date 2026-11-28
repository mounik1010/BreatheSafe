import Constants from 'expo-constants';
import type { IntegrationStatus } from '@/types/app';

/**
 * Safe public client configuration.
 * Secrets (GEMINI_API_KEY, GOOGLE_MAPS_SERVER_KEY, SUPABASE_SECRET_KEY)
 * are strictly confined to Supabase Edge Functions and never read here.
 */
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? '';
const supabasePublishableKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? '';

const extraMaps = (Constants.expoConfig?.extra?.mapsConfigured ?? {}) as {
  android?: boolean;
  ios?: boolean;
};

export const ClientConfig = {
  supabaseUrl,
  supabasePublishableKey,
  integrationStatus: {
    supabaseConfigured: Boolean(
      supabaseUrl &&
        supabasePublishableKey &&
        !supabaseUrl.includes('your-project-ref')
    ),
    openMeteoReady: true,
    googleMapsMobileConfigured: {
      android: Boolean(extraMaps.android),
      ios: Boolean(extraMaps.ios),
    },
  } satisfies IntegrationStatus,
};
