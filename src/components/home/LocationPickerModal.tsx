import { MapPin, Navigation, Search, X } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/ui/Button';
import { useTheme } from '@/context/ThemeContext';
import { searchCitiesOpenMeteo } from '@/services/environment';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { CitySearchResult, LocationSelection } from '@/types/environment';

const PRESET_CITIES: LocationSelection[] = [
  { latitude: 28.6139, longitude: 77.209, label: 'New Delhi, India', source: 'preset' },
  { latitude: 31.5204, longitude: 74.3587, label: 'Lahore, Pakistan', source: 'preset' },
  { latitude: 39.9042, longitude: 116.4074, label: 'Beijing, China', source: 'preset' },
  { latitude: 51.5072, longitude: -0.1276, label: 'London, UK', source: 'preset' },
  { latitude: 37.7749, longitude: -122.4194, label: 'San Francisco, USA', source: 'preset' },
];

interface LocationPickerModalProps {
  visible: boolean;
  onClose: () => void;
  onUseGps: () => void;
  onSelectLocation: (loc: LocationSelection) => void;
}

export function LocationPickerModal({
  visible,
  onClose,
  onUseGps,
  onSelectLocation,
}: LocationPickerModalProps) {
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CitySearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const handleSearch = async () => {
    if (query.trim().length < 2) return;
    setSearching(true);
    setSearchError(null);
    try {
      const items = await searchCitiesOpenMeteo(query);
      setResults(items);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Search failed');
    } finally {
      setSearching(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.header}>
            <Text style={[Typography.heading, { color: colors.text }]}>
              Choose Location
            </Text>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close location picker"
              style={[
                styles.closeBtn,
                { backgroundColor: colors.backgroundSecondary },
              ]}
            >
              <X size={18} color={colors.text} />
            </Pressable>
          </View>

          <Button
            label="Use Current GPS Location"
            variant="secondary"
            icon={<Navigation size={16} color={colors.primary} />}
            onPress={() => {
              onUseGps();
              onClose();
            }}
          />

          <View style={styles.searchRow}>
            <View
              style={[
                styles.inputWrap,
                { backgroundColor: colors.background, borderColor: colors.border },
              ]}
            >
              <Search size={16} color={colors.textMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search city (via Open-Meteo Geocoding)"
                placeholderTextColor={colors.textMuted}
                returnKeyType="search"
                onSubmitEditing={() => void handleSearch()}
                accessibilityLabel="Search city name"
                style={[styles.input, { color: colors.text }]}
              />
            </View>
            <Button
              label="Find"
              onPress={() => void handleSearch()}
              style={{ minHeight: 44, paddingHorizontal: Spacing.md }}
            />
          </View>

          {searching ? (
            <ActivityIndicator color={colors.primary} style={{ marginVertical: 12 }} />
          ) : null}

          {searchError ? (
            <Text style={[Typography.caption, { color: colors.danger }]}>
              {searchError}
            </Text>
          ) : null}

          <ScrollView
            style={styles.list}
            contentContainerStyle={{ gap: Spacing.sm, paddingBottom: 16 }}
            showsVerticalScrollIndicator={false}
          >
            {results.length > 0 ? (
              <>
                <Text style={[Typography.caption, { color: colors.textMuted }]}>
                  SEARCH RESULTS
                </Text>
                {results.map((city) => {
                  const label = [city.name, city.admin1, city.country]
                    .filter(Boolean)
                    .join(', ');
                  return (
                    <Pressable
                      key={city.id}
                      onPress={() => {
                        onSelectLocation({
                          latitude: city.latitude,
                          longitude: city.longitude,
                          label,
                          source: 'manual_search',
                        });
                        onClose();
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Select ${label}`}
                      style={[
                        styles.cityItem,
                        {
                          backgroundColor: colors.backgroundSecondary,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <MapPin size={16} color={colors.primary} />
                      <Text
                        style={[
                          Typography.body,
                          { color: colors.text, flex: 1 },
                        ]}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </>
            ) : null}

            <Text
              style={[
                Typography.caption,
                { color: colors.textMuted, marginTop: Spacing.xs },
              ]}
            >
              QUICK MONITORED CITIES
            </Text>
            {PRESET_CITIES.map((preset) => (
              <Pressable
                key={preset.label}
                onPress={() => {
                  onSelectLocation(preset);
                  onClose();
                }}
                accessibilityRole="button"
                accessibilityLabel={`Select ${preset.label}`}
                style={[
                  styles.cityItem,
                  {
                    backgroundColor: colors.backgroundSecondary,
                    borderColor: colors.border,
                  },
                ]}
              >
                <MapPin size={16} color={colors.textSecondary} />
                <Text
                  style={[Typography.body, { color: colors.text, flex: 1 }]}
                >
                  {preset.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '82%',
    borderTopLeftRadius: Radii.lg,
    borderTopRightRadius: Radii.lg,
    borderTopWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    alignItems: 'center',
  },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderWidth: 1,
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.md,
    minHeight: 44,
  },
  input: {
    flex: 1,
    fontSize: 14,
  },
  list: {
    marginTop: Spacing.xs,
  },
  cityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radii.sm,
    borderWidth: 1,
  },
});
