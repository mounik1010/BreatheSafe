import {
  AlertTriangle,
  ArrowUpDown,
  Bus,
  Car,
  Footprints,
  Info,
  MapPin,
  Navigation,
  Search,
  Timer,
} from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { MapCanvas } from '@/components/routes/MapCanvas';
import { RouteResultCard } from '@/components/routes/RouteResultCard';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StateCard } from '@/components/ui/StateCard';
import { useAssistant } from '@/context/AssistantContext';
import { useAuth } from '@/context/AuthContext';
import { useEnvironment } from '@/context/EnvironmentContext';
import { useLocationContext } from '@/context/LocationContext';
import { useTheme } from '@/context/ThemeContext';
import { ClientConfig } from '@/services/config';
import {
  computePollutionAwareRoutes,
  logRouteNavigationActivity,
  searchDestinationPlaces,
} from '@/services/routing';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import {
  LatLng,
  PlaceSuggestion,
  RoutePoint,
  RoutesComputationResult,
  ScoredRouteOption,
  TravelMode,
} from '@/types/routing';
import { buildExternalNavigationUrl } from '@/utils/exposureScoring';

const MODES: { key: TravelMode; label: string; icon: typeof Car }[] = [
  { key: 'drive', label: 'Drive', icon: Car },
  { key: 'walk', label: 'Walk', icon: Footprints },
  { key: 'run', label: 'Run', icon: Timer },
  { key: 'transit', label: 'Transit', icon: Bus },
];

export default function DriveScreen() {
  const { colors } = useTheme();
  const { openAssistant } = useAssistant();
  const { user, preferences } = useAuth();
  const { location } = useLocationContext();
  const { snapshot } = useEnvironment();

  const [mode, setMode] = useState<TravelMode>('drive');
  const [isRunningLoop, setIsRunningLoop] = useState(true);
  const [runTargetKm, setRunTargetKm] = useState(5);

  const [originOverride, setOriginOverride] = useState<RoutePoint | null>(null);
  const origin: RoutePoint | null =
    originOverride ??
    (location
      ? {
          latitude: location.latitude,
          longitude: location.longitude,
          label: location.label,
        }
      : null);
  const [destination, setDestination] = useState<RoutePoint | null>(null);
  const [pickTarget, setPickTarget] = useState<'none' | 'origin' | 'destination'>('none');

  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<PlaceSuggestion[]>([]);
  const [searchNotice, setSearchNotice] = useState<string | null>(null);

  const [computing, setComputing] = useState(false);
  const [routeOutcome, setRouteOutcome] =
    useState<RoutesComputationResult | null>(null);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);

  const currentAqi = snapshot?.aqi ?? null;
  const sensitivity = preferences?.sensitivity_level ?? 'standard';
  const outdoorRunUnsafe =
    currentAqi !== null &&
    currentAqi > (sensitivity === 'standard' ? 125 : 100);

  const mapsReady =
    ClientConfig.integrationStatus.googleMapsMobileConfigured.android ||
    ClientConfig.integrationStatus.googleMapsMobileConfigured.ios;

  const handleUseCurrentGps = () => {
    if (!location) {
      Alert.alert(
        'Location Unavailable',
        'Set your location on the Home tab or tap the map to choose a starting point.'
      );
      return;
    }
    setOriginOverride({
      latitude: location.latitude,
      longitude: location.longitude,
      label: location.label,
    });
  };

  const handleSwapEndpoints = () => {
    if (!origin || !destination) return;
    setOriginOverride(destination);
    setDestination(origin);
    setRouteOutcome(null);
  };

  const handleSearchPlaces = async () => {
    if (searchQuery.trim().length < 2) return;
    setSearching(true);
    setSearchNotice(null);
    try {
      const outcome = await searchDestinationPlaces(
        searchQuery,
        origin ?? undefined
      );
      setSearchResults(outcome.places);
      setSearchNotice(outcome.notice ?? null);
    } finally {
      setSearching(false);
    }
  };

  const handleMapPick = (coord: LatLng) => {
    const point: RoutePoint = {
      latitude: coord.latitude,
      longitude: coord.longitude,
      label: `Pinned (${coord.latitude.toFixed(4)}, ${coord.longitude.toFixed(4)})`,
    };
    if (pickTarget === 'origin') {
      setOriginOverride(point);
    } else if (pickTarget === 'destination') {
      setDestination(point);
    }
    setPickTarget('none');
  };

  const handleComputeRoutes = async () => {
    if (!origin) {
      Alert.alert('Missing Start', 'Select a starting location first.');
      return;
    }
    if (!(mode === 'run' && isRunningLoop) && !destination) {
      Alert.alert(
        'Missing Destination',
        'Search a destination or tap the map to drop a destination pin.'
      );
      return;
    }

    setComputing(true);
    try {
      const result = await computePollutionAwareRoutes({
        origin,
        destination: destination ?? origin,
        mode,
        isRunningLoop,
        runTargetKm,
      });
      setRouteOutcome(result);
      setSelectedRouteId(result.routes[0]?.id ?? null);
    } finally {
      setComputing(false);
    }
  };

  const handleStartNavigation = async (route: ScoredRouteOption) => {
    if (!origin) return;
    const dest =
      mode === 'run' && isRunningLoop ? origin : (destination ?? origin);
    const url = buildExternalNavigationUrl(origin, dest, mode);
    const primaryPref =
      route.classifications?.[0] === 'fast' ||
      route.classifications?.[0] === 'peaceful'
        ? route.classifications[0]
        : 'balanced';
    void logRouteNavigationActivity({
      userId: user?.id,
      mode,
      preference: primaryPref,
      route,
    });
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert(
        'Navigation Handoff Failed',
        'Could not open an external maps application on this device.'
      );
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <View>
          <Text style={[Typography.title, { color: colors.text }]}>
            Smart Routes
          </Text>
          <Text style={[Typography.caption, { color: colors.textMuted }]}>
            Pollution-aware routing & exposure ranking
          </Text>
        </View>
        <Badge
          label={mapsReady ? 'Custom Keys Set' : 'Expo Go Maps'}
          tone={mapsReady ? 'success' : 'primary'}
        />
      </View>

      <View style={styles.modeRow}>
        {MODES.map((item) => {
          const active = mode === item.key;
          const Icon = item.icon;
          return (
            <Pressable
              key={item.key}
              onPress={() => {
                setMode(item.key);
                setRouteOutcome(null);
              }}
              style={[
                styles.modeChip,
                {
                  backgroundColor: active ? colors.primary : colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Icon
                size={15}
                color={active ? colors.primaryText : colors.textSecondary}
              />
              <Text
                style={[
                  Typography.caption,
                  {
                    color: active ? colors.primaryText : colors.textSecondary,
                    fontWeight: '600',
                  },
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {mode === 'run' && outdoorRunUnsafe ? (
        <Card
          padding="md"
          style={{
            backgroundColor: colors.dangerSoft,
            borderColor: colors.danger,
            marginTop: Spacing.md,
          }}
        >
          <View style={styles.alertRow}>
            <AlertTriangle size={18} color={colors.danger} />
            <View style={{ flex: 1 }}>
              <Text style={[Typography.subheading, { color: colors.danger }]}>
                Outdoor Running Not Recommended (US AQI {currentAqi})
              </Text>
              <Text style={[Typography.caption, { color: colors.text, marginTop: 2 }]}>
                Elevated particulate levels increase inhaled dose during vigorous
                exercise. Consider indoor treadmill, cycling, or mobility work
                today.
              </Text>
            </View>
          </View>
        </Card>
      ) : null}

      {mode === 'run' ? (
        <Card variant="default" padding="md" style={styles.runCard}>
          <View style={styles.runHeader}>
            <Text style={[Typography.subheading, { color: colors.text }]}>
              Running Route Format
            </Text>
            <Pressable
              onPress={() => setIsRunningLoop((prev) => !prev)}
              style={[
                styles.loopPill,
                {
                  backgroundColor: isRunningLoop
                    ? colors.primarySoft
                    : colors.backgroundSecondary,
                  borderColor: isRunningLoop ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  Typography.caption,
                  {
                    color: isRunningLoop ? colors.primary : colors.textSecondary,
                    fontWeight: '700',
                  },
                ]}
              >
                {isRunningLoop ? 'Loop (Return to Start)' : 'Point-to-Point'}
              </Text>
            </Pressable>
          </View>
          {isRunningLoop ? (
            <View style={styles.runTargets}>
              {[
                { km: 3, label: '3 km (~20m)' },
                { km: 5, label: '5 km (~30m)' },
                { km: 8, label: '8 km (~45m)' },
              ].map((opt) => {
                const active = runTargetKm === opt.km;
                return (
                  <Pressable
                    key={opt.km}
                    onPress={() => setRunTargetKm(opt.km)}
                    style={[
                      styles.distChip,
                      {
                        backgroundColor: active
                          ? colors.primary
                          : colors.backgroundSecondary,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        Typography.caption,
                        {
                          color: active ? colors.primaryText : colors.text,
                          fontWeight: '600',
                        },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </Card>
      ) : null}

      <Card variant="default" style={styles.locationCard}>
        <View style={styles.endpointRow}>
          <MapPin size={16} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={[Typography.micro, { color: colors.textMuted }]}>
              START
            </Text>
            <Text
              style={[Typography.body, { color: colors.text }]}
              numberOfLines={1}
            >
              {origin?.label ?? 'Not selected'}
            </Text>
          </View>
          <Pressable
            onPress={handleUseCurrentGps}
            style={[
              styles.miniBtn,
              { backgroundColor: colors.backgroundSecondary },
            ]}
          >
            <Text style={[Typography.caption, { color: colors.primary }]}>
              GPS
            </Text>
          </Pressable>
          <Pressable
            onPress={() =>
              setPickTarget((t) => (t === 'origin' ? 'none' : 'origin'))
            }
            style={[
              styles.miniBtn,
              {
                backgroundColor:
                  pickTarget === 'origin'
                    ? colors.primarySoft
                    : colors.backgroundSecondary,
              },
            ]}
          >
            <Text style={[Typography.caption, { color: colors.text }]}>
              Pin
            </Text>
          </Pressable>
        </View>

        {!(mode === 'run' && isRunningLoop) ? (
          <>
            <View style={styles.dividerRow}>
              <View style={[styles.line, { backgroundColor: colors.border }]} />
              <Pressable
                onPress={handleSwapEndpoints}
                style={[
                  styles.swapBtn,
                  {
                    backgroundColor: colors.backgroundSecondary,
                    borderColor: colors.border,
                  },
                ]}
              >
                <ArrowUpDown size={14} color={colors.textSecondary} />
              </Pressable>
              <View style={[styles.line, { backgroundColor: colors.border }]} />
            </View>

            <View style={styles.endpointRow}>
              <MapPin size={16} color={colors.danger} />
              <View style={{ flex: 1 }}>
                <Text style={[Typography.micro, { color: colors.textMuted }]}>
                  DESTINATION
                </Text>
                <Text
                  style={[Typography.body, { color: colors.text }]}
                  numberOfLines={1}
                >
                  {destination?.label ?? 'Search or tap map pin'}
                </Text>
              </View>
              <Pressable
                onPress={() =>
                  setPickTarget((t) =>
                    t === 'destination' ? 'none' : 'destination'
                  )
                }
                style={[
                  styles.miniBtn,
                  {
                    backgroundColor:
                      pickTarget === 'destination'
                        ? colors.primarySoft
                        : colors.backgroundSecondary,
                  },
                ]}
              >
                <Text style={[Typography.caption, { color: colors.text }]}>
                  Pin on Map
                </Text>
              </Pressable>
            </View>

            <View style={styles.searchRow}>
              <View
                style={[
                  styles.searchInputWrap,
                  { backgroundColor: colors.background, borderColor: colors.border },
                ]}
              >
                <Search size={15} color={colors.textMuted} />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search destination address or city"
                  placeholderTextColor={colors.textMuted}
                  returnKeyType="search"
                  onSubmitEditing={() => void handleSearchPlaces()}
                  style={[styles.searchInput, { color: colors.text }]}
                />
              </View>
              <Button
                label="Search"
                onPress={() => void handleSearchPlaces()}
                loading={searching}
                style={{ minHeight: 42, paddingHorizontal: Spacing.md }}
              />
            </View>

            {searchNotice ? (
              <Text style={[Typography.caption, { color: colors.textMuted }]}>
                {searchNotice}
              </Text>
            ) : null}

            {searchResults.length > 0 ? (
              <View style={styles.resultsList}>
                {searchResults.map((place) => (
                  <Pressable
                    key={place.id}
                    onPress={() => {
                      setDestination({
                        latitude: place.latitude,
                        longitude: place.longitude,
                        label: place.formattedAddress
                          ? `${place.name}, ${place.formattedAddress}`
                          : place.name,
                        source: undefined,
                      } as RoutePoint);
                      setSearchResults([]);
                    }}
                    style={[
                      styles.placeRow,
                      {
                        backgroundColor: colors.backgroundSecondary,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[Typography.subheading, { color: colors.text, fontSize: 13 }]}
                    >
                      {place.name}
                    </Text>
                    <Text
                      style={[Typography.caption, { color: colors.textMuted }]}
                      numberOfLines={1}
                    >
                      {place.formattedAddress} ({place.source === 'google_places' ? 'Google Places' : 'Open-Meteo City'})
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </>
        ) : null}
      </Card>

      <View style={styles.mapWrap}>
        <MapCanvas
          origin={origin}
          destination={mode === 'run' && isRunningLoop ? origin : destination}
          routes={routeOutcome?.routes ?? []}
          selectedRouteId={selectedRouteId}
          pickTarget={pickTarget}
          onMapPick={handleMapPick}
          onSelectRoute={setSelectedRouteId}
        />
      </View>

      <View style={styles.section}>
        <Button
          label={computing ? 'Scoring Routes...' : 'Find Pollution-Aware Routes'}
          onPress={() => void handleComputeRoutes()}
          loading={computing}
          icon={<Navigation size={16} color={colors.primaryText} />}
        />
      </View>

      {computing ? (
        <Card variant="default" style={styles.loadingCard}>
          <ActivityIndicator color={colors.primary} />
          <Text style={[Typography.body, { color: colors.textMuted }]}>
            Querying candidate routes & scoring corridor air quality...
          </Text>
        </Card>
      ) : routeOutcome ? (
        <View style={styles.section}>
          {routeOutcome.status !== 'ok' ? (
            <StateCard
              icon={<AlertTriangle size={24} color={colors.warning} />}
              title={
                routeOutcome.status === 'unavailable_billing_or_key'
                  ? 'Google Routes Unavailable (Billing / Edge Function)'
                  : 'No Routes Returned'
              }
              description={routeOutcome.message}
              footerNote={routeOutcome.estimationDisclaimer}
              actionLabel="Ask AI for Low-Exposure Commute Tips"
              onAction={() =>
                openAssistant(
                  'How can I reduce pollution exposure during my commute?'
                )
              }
            />
          ) : (
            <View style={{ gap: Spacing.md }}>
              <SectionHeader
                title={`Classified ${mode.toUpperCase()} Routes`}
                subtitle={`AQ: ${routeOutcome.aqSource} · Freshness: ${new Date(routeOutcome.dataFreshnessIso).toLocaleTimeString()}`}
              />
              {routeOutcome.routes.map((route) => (
                <RouteResultCard
                  key={route.id}
                  route={route}
                  selected={route.id === selectedRouteId}
                  onSelect={() => setSelectedRouteId(route.id)}
                  onStartNavigation={() => void handleStartNavigation(route)}
                />
              ))}
              <Card variant="outlined" padding="md">
                <Text style={[Typography.caption, { color: colors.textMuted }]}>
                  {routeOutcome.estimationDisclaimer}
                </Text>
                {routeOutcome.missingDataWarnings.map((w) => (
                  <Text
                    key={w}
                    style={[
                      Typography.caption,
                      { color: colors.warning, marginTop: 4 },
                    ]}
                  >
                    Warning: {w}
                  </Text>
                ))}
              </Card>
            </View>
          )}
        </View>
      ) : null}

      <Card variant="tinted" style={styles.noteCard}>
        <View style={styles.noteRow}>
          <Info size={16} color={colors.accent} />
          <Text
            style={[
              Typography.caption,
              { color: colors.textSecondary, flex: 1 },
            ]}
          >
            Expo Go vs Dev Build: Basic Android map rendering works in Expo Go;
            custom restricted Android/iOS Maps SDK keys and future native
            turn-by-turn navigation require an Expo Development Build. Start
            Navigation uses an external maps handoff without requiring the paid
            Navigation SDK.
          </Text>
        </View>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  modeRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  modeChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radii.sm + 2,
    borderWidth: 1,
  },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  runCard: {
    marginTop: Spacing.md,
    gap: Spacing.sm,
  },
  runHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  loopPill: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  runTargets: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  distChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.xs + 3,
    borderRadius: Radii.sm,
    borderWidth: 1,
  },
  locationCard: {
    marginTop: Spacing.md,
    gap: Spacing.sm,
  },
  endpointRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  miniBtn: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: Radii.sm,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  line: {
    flex: 1,
    height: 1,
  },
  swapBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  searchInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    borderWidth: 1,
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.sm + 2,
    minHeight: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
  },
  resultsList: {
    gap: Spacing.xs + 2,
  },
  placeRow: {
    padding: Spacing.sm + 2,
    borderRadius: Radii.sm,
    borderWidth: 1,
  },
  mapWrap: {
    marginTop: Spacing.md,
  },
  section: {
    marginTop: Spacing.lg,
  },
  prefRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  prefPill: {
    flex: 1,
    padding: Spacing.sm + 2,
    borderRadius: Radii.sm + 2,
    borderWidth: 1,
  },
  loadingCard: {
    marginTop: Spacing.md,
    alignItems: 'center',
    paddingVertical: Spacing.lg,
    gap: Spacing.sm,
  },
  noteCard: {
    marginTop: Spacing.lg,
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
});
