import { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Dynamic Expo configuration.
 * Injects separate Android and iOS Maps SDK keys at build/config time
 * without exposing backend secrets (Gemini, Google server key, Supabase secret key).
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const androidMapsKey = process.env.GOOGLE_MAPS_ANDROID_KEY?.trim();
  const iosMapsKey = process.env.GOOGLE_MAPS_IOS_KEY?.trim();

  const basePlugins = config.plugins ?? [];
  const hasMapsPlugin = Boolean(androidMapsKey || iosMapsKey);
  const plugins = hasMapsPlugin
    ? [
        ...basePlugins,
        [
          'react-native-maps',
          {
            ...(androidMapsKey ? { androidGoogleMapsApiKey: androidMapsKey } : {}),
            ...(iosMapsKey ? { iosGoogleMapsApiKey: iosMapsKey } : {}),
          },
        ] as [string, Record<string, string>],
      ]
    : basePlugins;

  return {
    ...config,
    name: config.name ?? 'BreatheSafe',
    slug: config.slug ?? 'airquality',
    plugins,
    ios: {
      ...config.ios,
      ...(iosMapsKey
        ? {
            config: {
              ...config.ios?.config,
              googleMapsApiKey: iosMapsKey,
            },
          }
        : {}),
    },
    android: {
      ...config.android,
      ...(androidMapsKey
        ? {
            config: {
              ...config.android?.config,
              googleMaps: {
                apiKey: androidMapsKey,
              },
            },
          }
        : {}),
    },
    extra: {
      ...config.extra,
      mapsConfigured: {
        android: Boolean(androidMapsKey),
        ios: Boolean(iosMapsKey),
      },
    },
  };
};
