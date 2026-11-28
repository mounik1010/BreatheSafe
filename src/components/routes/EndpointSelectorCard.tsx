import { ArrowUpDown, MapPin, Search } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useTheme } from '@/context/ThemeContext';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import type { PlaceSuggestion, RoutePoint } from '@/types/routing';

interface EndpointSelectorCardProps {
  origin: RoutePoint | null;
  destination: RoutePoint | null;
  hideDestination: boolean;
  pickTarget: 'none' | 'origin' | 'destination';
  searchQuery: string;
  searching: boolean;
  searchResults: PlaceSuggestion[];
  searchNotice: string | null;
  onUseCurrentGps: () => void;
  onTogglePickTarget: (target: 'origin' | 'destination') => void;
  onSwapEndpoints: () => void;
  onChangeSearchQuery: (value: string) => void;
  onSubmitSearch: () => void;
  onSelectPlace: (place: PlaceSuggestion) => void;
}

/**
 * Displays route start/destination selectors, GPS & map-pin toggles, endpoint
 * swap button, and destination place search results.
 */
export function EndpointSelectorCard({
  origin,
  destination,
  hideDestination,
  pickTarget,
  searchQuery,
  searching,
  searchResults,
  searchNotice,
  onUseCurrentGps,
  onTogglePickTarget,
  onSwapEndpoints,
  onChangeSearchQuery,
  onSubmitSearch,
  onSelectPlace,
}: EndpointSelectorCardProps) {
  const { colors } = useTheme();

  return (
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
          onPress={onUseCurrentGps}
          accessibilityRole="button"
          accessibilityLabel="Use current GPS location as start"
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
          onPress={() => onTogglePickTarget('origin')}
          accessibilityRole="button"
          accessibilityState={{ selected: pickTarget === 'origin' }}
          accessibilityLabel="Drop start pin on map"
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

      {!hideDestination ? (
        <>
          <View style={styles.dividerRow}>
            <View style={[styles.line, { backgroundColor: colors.border }]} />
            <Pressable
              onPress={onSwapEndpoints}
              accessibilityRole="button"
              accessibilityLabel="Swap start and destination"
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
              onPress={() => onTogglePickTarget('destination')}
              accessibilityRole="button"
              accessibilityState={{ selected: pickTarget === 'destination' }}
              accessibilityLabel="Drop destination pin on map"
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
                onChangeText={onChangeSearchQuery}
                placeholder="Search destination address or city"
                placeholderTextColor={colors.textMuted}
                returnKeyType="search"
                onSubmitEditing={onSubmitSearch}
                accessibilityLabel="Search destination address or city"
                style={[styles.searchInput, { color: colors.text }]}
              />
            </View>
            <Button
              label="Search"
              onPress={onSubmitSearch}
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
                  onPress={() => onSelectPlace(place)}
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${place.name}`}
                  style={[
                    styles.placeRow,
                    {
                      backgroundColor: colors.backgroundSecondary,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      Typography.subheading,
                      { color: colors.text, fontSize: 13 },
                    ]}
                  >
                    {place.name}
                  </Text>
                  <Text
                    style={[Typography.caption, { color: colors.textMuted }]}
                    numberOfLines={1}
                  >
                    {place.formattedAddress} (
                    {place.source === 'google_places'
                      ? 'Google Places'
                      : 'Open-Meteo City'}
                    )
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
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
});
