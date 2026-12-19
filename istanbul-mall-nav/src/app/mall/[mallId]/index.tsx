import { MaterialIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import FloorPlanView from '@/components/FloorPlanView';
import FloorSwitcher from '@/components/FloorSwitcher';
import BrandMark from '@/components/BrandMark';
import { CATEGORY_STYLE, Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { getMall } from '@/data/registry';
import type { Store } from '@/engine/types';
import { usePlanner } from '@/store/planner';

/**
 * Trip planner for one mall: choose the store you're near and the store
 * you want to reach — maps-style — then ask for the route.
 */
export default function MallPlannerScreen() {
  const router = useRouter();
  const { mallId } = useLocalSearchParams<{ mallId: string }>();
  const planner = usePlanner();
  const mall = useMemo(() => (mallId ? getMall(mallId) : undefined), [mallId]);

  const [level, setLevel] = useState<number>(0);
  const [tapped, setTapped] = useState<Store | null>(null);

  useEffect(() => {
    if (mallId) planner.setMall(mallId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mallId]);

  useEffect(() => {
    if (mall && !mall.floors.some((f) => f.level === level)) {
      setLevel(mall.floors.some((f) => f.level === 0) ? 0 : mall.floors[0].level);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mall?.id]);

  if (!mall) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={styles.missing}>Mall not found.</Text>
      </SafeAreaView>
    );
  }

  const fromStore = mall.stores.find((s) => s.id === planner.fromId) ?? null;
  const toStore = mall.stores.find((s) => s.id === planner.toId) ?? null;
  const ready = fromStore && toStore && fromStore.id !== toStore.id;

  const openPicker = (target: 'from' | 'to') =>
    router.push({ pathname: '/mall/[mallId]/picker', params: { mallId: mall.id, target } });

  const showRoute = () =>
    router.push({ pathname: '/mall/[mallId]/route', params: { mallId: mall.id } });

  const assign = (target: 'from' | 'to', store: Store) => {
    if (target === 'from') planner.setFrom(store.id);
    else planner.setTo(store.id);
    setTapped(null);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {/* header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} accessibilityLabel="Back">
          <MaterialIcons name="arrow-back" size={22} color={Palette.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>
            {mall.name}
          </Text>
          <Text style={styles.meta}>
            {mall.district} · {mall.floors.length} floors · {mall.stores.length} stores
          </Text>
        </View>
      </View>

      {/* from / to card */}
      <View style={styles.tripCard}>
        <View style={styles.tripRows}>
          <TouchableOpacity style={styles.tripRow} onPress={() => openPicker('from')}>
            <View style={[styles.endpointDot, { borderColor: Palette.origin }]}>
              <View style={[styles.endpointDotInner, { backgroundColor: Palette.origin }]} />
            </View>
            <Text style={[styles.tripText, !fromStore && styles.tripPlaceholder]} numberOfLines={1}>
              {fromStore ? fromStore.name : 'Which store are you beside?'}
            </Text>
            {fromStore && <FloorBadge mallLevelName={floorShort(mall, fromStore.floor)} />}
          </TouchableOpacity>

          <View style={styles.tripDivider}>
            <View style={styles.tripDividerDots}>
              {[0, 1, 2].map((i) => (
                <View key={i} style={styles.railDot} />
              ))}
            </View>
            <View style={styles.tripDividerLine} />
          </View>

          <TouchableOpacity style={styles.tripRow} onPress={() => openPicker('to')}>
            <MaterialIcons name="place" size={20} color={Palette.destination} style={{ width: 20 }} />
            <Text style={[styles.tripText, !toStore && styles.tripPlaceholder]} numberOfLines={1}>
              {toStore ? toStore.name : 'Where are you headed?'}
            </Text>
            {toStore && <FloorBadge mallLevelName={floorShort(mall, toStore.floor)} />}
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.swapBtn}
          onPress={planner.swap}
          accessibilityLabel="Swap origin and destination"
        >
          <MaterialIcons name="swap-vert" size={20} color={Palette.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* floor plan */}
      <View style={styles.mapCard}>
        <FloorPlanView
          mall={mall}
          level={level}
          fromStore={fromStore}
          toStore={toStore}
          onStorePress={setTapped}
        />
        <FloorSwitcher floors={mall.floors} level={level} onChange={setLevel} />
        <View style={styles.mapHint}>
          <Text style={styles.mapHintText}>
            {mall.floors.find((f) => f.level === level)?.name} · tap any store to begin
          </Text>
        </View>

        {tapped && (
          <View style={styles.storeSheet}>
            <View style={styles.storeSheetHead}>
              <BrandMark name={tapped.name} category={tapped.category} size={38} />
              <View style={{ flex: 1 }}>
                <Text style={styles.storeSheetTitle} numberOfLines={1}>
                  {tapped.name}
                </Text>
                <Text style={styles.storeSheetMeta}>
                  {CATEGORY_STYLE[tapped.category].label} ·{' '}
                  {tapped.groupId
                    ? mall.stores
                        .filter((s) => s.groupId === tapped.groupId)
                        .map((s) => floorName(mall, s.floor))
                        .join(' + ')
                    : floorName(mall, tapped.floor)}
                </Text>
                <Text style={styles.storeSheetAccuracy}>
                  {tapped.floorVerified
                    ? 'Floor verified from directory listings · unit position approximate'
                    : 'Floor & position estimated — not yet source-verified'}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setTapped(null)} accessibilityLabel="Close">
                <MaterialIcons name="close" size={20} color={Palette.textSecondary} />
              </TouchableOpacity>
            </View>
            <View style={styles.storeSheetActions}>
              <TouchableOpacity
                style={[styles.sheetBtn, { backgroundColor: Palette.originSoft }]}
                onPress={() => assign('from', tapped)}
              >
                <MaterialIcons name="my-location" size={16} color={Palette.origin} />
                <Text style={[styles.sheetBtnText, { color: Palette.origin }]}>I&apos;m near here</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.sheetBtn, { backgroundColor: Palette.destinationSoft }]}
                onPress={() => assign('to', tapped)}
              >
                <MaterialIcons name="place" size={16} color={Palette.destination} />
                <Text style={[styles.sheetBtnText, { color: Palette.destination }]}>Take me here</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>

      {/* CTA */}
      <View style={styles.ctaWrap}>
        <TouchableOpacity
          style={[styles.cta, !ready && styles.ctaDisabled]}
          disabled={!ready}
          onPress={showRoute}
        >
          <MaterialIcons name="directions-walk" size={20} color="#FFF" />
          <Text style={styles.ctaText}>Show me the way</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

function floorName(mall: NonNullable<ReturnType<typeof getMall>>, level: number): string {
  return mall.floors.find((f) => f.level === level)?.name ?? `${level}`;
}

function floorShort(mall: NonNullable<ReturnType<typeof getMall>>, level: number): string {
  return mall.floors.find((f) => f.level === level)?.short ?? `${level}`;
}

function FloorBadge({ mallLevelName }: { mallLevelName: string }) {
  return (
    <View style={styles.floorBadge}>
      <Text style={styles.floorBadgeText}>{mallLevelName}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Palette.bg },
  missing: { margin: Spacing.xl, fontSize: 16, color: Palette.textSecondary },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.divider,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: Fonts.display, fontSize: 21, color: Palette.text },
  meta: { fontSize: 12.5, color: Palette.textSecondary, marginTop: 1 },

  tripCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.xs,
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.divider,
    paddingVertical: Spacing.xs,
    paddingLeft: Spacing.md,
    paddingRight: Spacing.xs,
  },
  tripRows: { flex: 1 },
  tripRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    paddingRight: Spacing.sm,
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
  tripText: { flex: 1, fontSize: 15, color: Palette.text, fontWeight: '500' },
  tripPlaceholder: { color: Palette.textSecondary, fontWeight: '400' },
  tripDivider: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  tripDividerDots: { width: 20, alignItems: 'center', gap: 3 },
  railDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: Palette.border },
  tripDividerLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: Palette.divider },
  swapBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.bg,
    marginLeft: Spacing.xs,
  },
  floorBadge: {
    backgroundColor: Palette.brassSoft,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  floorBadgeText: { fontSize: 11, fontWeight: '700', color: Palette.brass },

  mapCard: {
    flex: 1,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.divider,
    overflow: 'hidden',
    backgroundColor: Palette.mapFloor,
  },
  mapHint: {
    position: 'absolute',
    left: 10,
    top: 10,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  mapHintText: { fontSize: 11.5, color: Palette.textSecondary, fontWeight: '600' },

  storeSheet: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    backgroundColor: Palette.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.divider,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  storeSheetHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  categoryDot: { width: 10, height: 10, borderRadius: 5 },
  storeSheetTitle: { fontSize: 15, fontWeight: '700', color: Palette.text },
  storeSheetMeta: { fontSize: 12, color: Palette.textSecondary, marginTop: 1 },
  storeSheetAccuracy: { fontSize: 10.5, color: Palette.brass, marginTop: 2, fontStyle: 'italic' },
  storeSheetActions: { flexDirection: 'row', gap: Spacing.sm },
  sheetBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: Radius.sm,
    paddingVertical: 9,
  },
  sheetBtnText: { fontSize: 13.5, fontWeight: '700' },

  ctaWrap: { padding: Spacing.lg, paddingTop: Spacing.md },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.ink,
    borderRadius: Radius.xl,
    height: 52,
  },
  ctaDisabled: { backgroundColor: '#B9BFc7', opacity: 0.7 },
  ctaText: { color: '#F5F3EE', fontSize: 16, fontWeight: '700', letterSpacing: 0.3 },
});
