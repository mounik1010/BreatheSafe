export type AppTabKey = 'home' | 'challenges' | 'drive' | 'leaderboards' | 'profile';

export type DataProvenance =
  | 'measured'
  | 'modelled_estimate'
  | 'unavailable'
  | 'demo';

export interface IntegrationStatus {
  supabaseConfigured: boolean;
  openMeteoReady: boolean;
  googleMapsMobileConfigured: {
    android: boolean;
    ios: boolean;
  };
}
