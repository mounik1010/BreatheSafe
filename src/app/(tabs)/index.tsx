import {
  ChevronDown,
  MapPin,
  RefreshCw,
  WifiOff,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AlertsSection } from '@/components/home/AlertsSection';
import { AqiGauge } from '@/components/home/AqiGauge';
import { ForecastStrip } from '@/components/home/ForecastStrip';
import { LocationPickerModal } from '@/components/home/LocationPickerModal';
import { RecommendationsCard } from '@/components/home/RecommendationsCard';
import { WeatherMetricsGrid } from '@/components/home/WeatherMetricsGrid';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StateCard } from '@/components/ui/StateCard';
import { useAssistant } from '@/context/AssistantContext';
import { useEnvironment } from '@/context/EnvironmentContext';
import { useLocationContext } from '@/context/LocationContext';
import { useTheme } from '@/context/ThemeContext';
import { Radii, Spacing, Typography } from '@/theme/tokens';

export default function HomeScreen() {
  const { colors } = useTheme();
  const { openAssistant } = useAssistant();
  const {
    location,
    status: locationStatus,
    errorMessage: locationError,
    requestGpsLocation,
    selectManualLocation,
  } = useLocationContext();
  const {
    snapshot,
    recommendations,
    isLoading,
    isRefreshing,
    errorMessage: envError,
    isShowingCached,
    refreshEnvironment,
  } = useEnvironment();

  const [pickerVisible, setPickerVisible] = useState(false);

  return (
    <ScreenContainer
      refreshing={isRefreshing}
      onRefresh={() => void refreshEnvironment()}
    >
      <View style={styles.header}>
        <Pressable
          onPress={() => setPickerVisible(true)}
          accessibilityRole="button"
          accessibilityLabel={`Change location, currently ${location?.label ?? 'not selected'}`}
          style={[
            styles.locationPill,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <MapPin size={15} color={colors.primary} />
          <Text
            style={[Typography.subheading, { color: colors.text, flexShrink: 1 }]}
            numberOfLines={1}
          >
            {location?.label ?? 'Select Location'}
          </Text>
          <ChevronDown size={15} color={colors.textMuted} />
        </Pressable>

        <Pressable
          onPress={() => void refreshEnvironment()}
          hitSlop={8}
          accessibilityLabel="Refresh environmental data"
          style={[
            styles.refreshBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <RefreshCw size={16} color={colors.primary} />
        </Pressable>
      </View>

      {isShowingCached ? (
        <Card
          padding="sm"
          style={{
            backgroundColor: colors.warningSoft,
            borderColor: colors.warning,
            marginBottom: Spacing.md,
          }}
        >
          <Text style={[Typography.caption, { color: colors.text }]}>
            Showing last saved reading ({snapshot?.fetchedAtIso ? new Date(snapshot.fetchedAtIso).toLocaleTimeString() : ''}) while live refresh failed: {envError}
          </Text>
        </Card>
      ) : null}

      {!location && (locationStatus === 'permission_denied' || locationStatus === 'unavailable') ? (
        <StateCard
          icon={<MapPin size={24} color={colors.warning} />}
          title="Location Needed for Local Air Quality"
          description={
            locationError ??
            'Grant foreground location permission or pick a city manually to load live Open-Meteo weather and air quality.'
          }
          actionLabel="Choose City or Retry GPS"
          onAction={() => setPickerVisible(true)}
        />
      ) : (isLoading || locationStatus === 'locating') && !snapshot ? (
        <Card variant="elevated" style={styles.loadingCard}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[Typography.subheading, { color: colors.text }]}>
            Fetching live Open-Meteo weather & air quality...
          </Text>
          <Text style={[Typography.caption, { color: colors.textMuted }]}>
            Prioritizing Open-Meteo without requiring Google Cloud billing
          </Text>
        </Card>
      ) : envError && !snapshot ? (
        <StateCard
          icon={<WifiOff size={24} color={colors.danger} />}
          title="Environmental Data Unavailable"
          description={envError}
          actionLabel="Retry Live Fetch"
          onAction={() => void refreshEnvironment()}
        />
      ) : snapshot ? (
        <>
          <AqiGauge
            aqi={snapshot.aqi}
            provenance={snapshot.provenance}
            provenanceNote={snapshot.provenanceNote}
            dataSource={snapshot.dataSource}
          />

          <View style={styles.section}>
            <SectionHeader
              title="Air & Weather Conditions"
              subtitle={`${snapshot.weatherSummary} · Source: ${snapshot.dataSource}`}
              rightElement={
                <Badge
                  label={
                    snapshot.googleAqStatus === 'active'
                      ? 'Google AQ + Open-Meteo'
                      : 'Open-Meteo'
                  }
                  tone="primary"
                />
              }
            />
            <WeatherMetricsGrid snapshot={snapshot} />
          </View>

          <View style={styles.section}>
            <SectionHeader
              title="Alerts & Thresholds"
              subtitle="Evaluated against your respiratory sensitivity"
            />
            <AlertsSection alerts={snapshot.alerts} />
          </View>

          <View style={styles.section}>
            <SectionHeader
              title="12-Hour AQI Forecast"
              subtitle="Plan outdoor errands for lower-pollution windows"
            />
            <ForecastStrip points={snapshot.hourlyForecast} />
          </View>

          {recommendations ? (
            <View style={styles.section}>
              <SectionHeader
                title="Personal Health & Commute Guidance"
                subtitle="Grounded in live readings & safety rules"
              />
              <RecommendationsCard
                payload={recommendations}
                onAskAssistant={() =>
                  openAssistant(
                    `With AQI ${snapshot.aqi ?? 'unknown'} in ${snapshot.locationLabel}, can I exercise outside or what should I do?`
                  )
                }
              />
            </View>
          ) : null}
        </>
      ) : null}

      <LocationPickerModal
        visible={pickerVisible}
        onClose={() => setPickerVisible(false)}
        onUseGps={() => void requestGpsLocation()}
        onSelectLocation={selectManualLocation}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  locationPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  refreshBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingCard: {
    alignItems: 'center',
    paddingVertical: Spacing.xxl,
    gap: Spacing.sm,
  },
  section: {
    marginTop: Spacing.xl,
  },
});
