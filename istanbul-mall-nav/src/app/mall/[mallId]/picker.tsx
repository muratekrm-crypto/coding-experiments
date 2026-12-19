import { MaterialIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { SectionList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import BrandMark from '@/components/BrandMark';
import { CATEGORY_STYLE, Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { getMall } from '@/data/registry';
import type { Mall, Store } from '@/engine/types';
import { usePlanner } from '@/store/planner';

/** "Zemin + Kat 1" floor label for a multi-floor store's group. */
function groupFloorsLabel(mall: Mall, store: Store): string | null {
  if (!store.groupId) return null;
  const units = mall.stores.filter((s) => s.groupId === store.groupId);
  if (units.length < 2) return null;
  return units
    .map((u) => mall.floors.find((f) => f.level === u.floor)?.name ?? `${u.floor}`)
    .join(' + ');
}

/**
 * Store picker (modal): search all stores in the mall, grouped by floor.
 * `target=from` sets the store you're near; `target=to` the destination.
 */
export default function StorePickerScreen() {
  const router = useRouter();
  const { mallId, target } = useLocalSearchParams<{ mallId: string; target: 'from' | 'to' }>();
  const planner = usePlanner();
  const mall = useMemo(() => (mallId ? getMall(mallId) : undefined), [mallId]);
  const [query, setQuery] = useState('');

  const isFrom = target !== 'to';
  const otherId = isFrom ? planner.toId : planner.fromId;

  const sections = useMemo(() => {
    if (!mall) return [];
    const q = query.trim().toLocaleLowerCase('tr');
    const match = (s: Store) =>
      q.length === 0 ||
      s.name.toLocaleLowerCase('tr').includes(q) ||
      CATEGORY_STYLE[s.category].label.toLocaleLowerCase('tr').includes(q);
    return mall.floors
      .map((f) => ({
        title: f.name,
        data: mall.stores
          .filter((s) => s.floor === f.level && match(s))
          .sort((a, b) => a.name.localeCompare(b.name, 'tr')),
      }))
      .filter((sec) => sec.data.length > 0);
  }, [mall, query]);

  if (!mall) return null;

  const choose = (store: Store) => {
    if (isFrom) planner.setFrom(store.id);
    else planner.setTo(store.id);
    router.back();
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.handle} />
      <View style={styles.header}>
        {isFrom ? (
          <View style={[styles.endpointDot, { borderColor: Palette.origin }]}>
            <View style={[styles.endpointDotInner, { backgroundColor: Palette.origin }]} />
          </View>
        ) : (
          <MaterialIcons name="place" size={20} color={Palette.destination} style={{ width: 20 }} />
        )}
        <Text style={styles.title}>{isFrom ? 'Which store are you beside?' : 'Where are you headed?'}</Text>
        <TouchableOpacity onPress={() => router.back()} accessibilityLabel="Close">
          <MaterialIcons name="close" size={22} color={Palette.textSecondary} />
        </TouchableOpacity>
      </View>

      <View style={styles.searchBox}>
        <MaterialIcons name="search" size={20} color={Palette.textSecondary} />
        <TextInput
          style={styles.searchInput}
          placeholder={`Search ${new Set(mall.stores.map((s) => s.groupId ?? s.id)).size} stores…`}
          placeholderTextColor={Palette.textSecondary}
          value={query}
          onChangeText={setQuery}
          autoFocus
          autoCorrect={false}
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery('')} accessibilityLabel="Clear search">
            <MaterialIcons name="close" size={18} color={Palette.textSecondary} />
          </TouchableOpacity>
        )}
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(s) => s.id}
        stickySectionHeadersEnabled
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
          </View>
        )}
        renderItem={({ item }) => {
          const disabled = item.id === otherId;
          return (
            <TouchableOpacity
              style={[styles.row, disabled && styles.rowDisabled]}
              onPress={() => choose(item)}
              disabled={disabled}
            >
              <BrandMark name={item.name} category={item.category} size={36} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {item.name}
                  {item.anchor ? '  ★' : ''}
                </Text>
                <Text style={styles.rowMeta}>
                  {groupFloorsLabel(mall, item) ?? CATEGORY_STYLE[item.category].label}
                  {item.floorVerified ? '  ·  floor verified' : ''}
                  {disabled ? '  ·  already selected' : ''}
                </Text>
              </View>
              <MaterialIcons name="chevron-right" size={20} color={Palette.border} />
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <Text style={styles.empty}>No stores match “{query}”.</Text>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Palette.bg },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Palette.border,
    marginTop: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xs,
  },
  endpointDot: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 2,
  },
  endpointDotInner: { width: 8, height: 8, borderRadius: 4 },
  title: { flex: 1, fontFamily: Fonts.display, fontSize: 19, color: Palette.text },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.lg,
    marginVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    height: 44,
    backgroundColor: Palette.surface,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  searchInput: { flex: 1, fontSize: 15, color: Palette.text },
  listContent: { paddingBottom: Spacing.xl },
  sectionHeader: {
    backgroundColor: Palette.bg,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xs,
  },
  sectionTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: Palette.textSecondary,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Palette.surface,
    marginHorizontal: Spacing.lg,
    marginBottom: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.divider,
  },
  rowDisabled: { opacity: 0.45 },
  categoryDot: { width: 10, height: 10, borderRadius: 5 },
  rowTitle: { fontSize: 15, fontWeight: '600', color: Palette.text },
  rowMeta: { fontSize: 12, color: Palette.textSecondary, marginTop: 1 },
  empty: {
    textAlign: 'center',
    color: Palette.textSecondary,
    marginTop: Spacing.xl,
    fontSize: 14,
  },
});
