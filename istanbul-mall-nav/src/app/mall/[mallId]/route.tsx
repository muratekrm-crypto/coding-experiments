import { MaterialIcons } from '@expo/vector-icons';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import FloorPlanView from '@/components/FloorPlanView';
import FloorSwitcher from '@/components/FloorSwitcher';
import { Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { getMall } from '@/data/registry';
import type { RouteStep } from '@/engine/directions';
import { planRoute } from '@/engine/directions';
import { usePlanner } from '@/store/planner';

/** Route view: floor-plan map with the path drawn + step-by-step directions. */
export default function RouteScreen() {
  const router = useRouter();
  const { mallId } = useLocalSearchParams<{ mallId: string }>();
  const planner = usePlanner();
  const mall = useMemo(() => (mallId ? getMall(mallId) : undefined), [mallId]);

  const plan = useMemo(() => {
    if (!mall || !planner.fromId || !planner.toId) return null;
    return planRoute(mall, planner.fromId, planner.toId);
  }, [mall, planner.fromId, planner.toId]);

  const [level, setLevel] = useState<number | null>(null);

  if (!mall || !planner.fromId || !planner.toId) {
    return <Redirect href={mallId ? `/mall/${mallId}` : '/'} />;
  }
  if (!plan) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={styles.missing}>No route found between these stores.</Text>
      </SafeAreaView>
    );
  }

  const activeLevel = level ?? plan.floors[0];
  const floorOf = (lv: number) => mall.floors.find((f) => f.level === lv);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {/* header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} accessibilityLabel="Back">
          <MaterialIcons name="arrow-back" size={22} color={Palette.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Your route</Text>
          <Text style={styles.meta} numberOfLines={1}>
            {mall.name}
          </Text>
        </View>
        <View style={styles.etaPill}>
          <MaterialIcons name="directions-walk" size={16} color={Palette.primary} />
          <Text style={styles.etaPillText}>
            {plan.etaMinutes} min · {plan.walkDistance} m
          </Text>
        </View>
      </View>

      {/* endpoints summary */}
      <View style={styles.summary}>
        <View style={styles.summaryRow}>
          <View style={[styles.endpointDot, { borderColor: Palette.origin }]}>
            <View style={[styles.endpointDotInner, { backgroundColor: Palette.origin }]} />
          </View>
          <Text style={styles.summaryText} numberOfLines={1}>
            {plan.from.name}
            <Text style={styles.summaryFloor}>  ·  {floorOf(plan.from.floor)?.name}</Text>
          </Text>
        </View>
        <View style={styles.summaryRow}>
          <MaterialIcons name="place" size={18} color={Palette.destination} style={{ width: 20 }} />
          <Text style={styles.summaryText} numberOfLines={1}>
            {plan.to.name}
            <Text style={styles.summaryFloor}>  ·  {floorOf(plan.to.floor)?.name}</Text>
          </Text>
        </View>
      </View>

      {/* map */}
      <View style={styles.mapCard}>
        <FloorPlanView
          mall={mall}
          level={activeLevel}
          routeSegments={plan.segments}
          fromStore={plan.from}
          toStore={plan.to}
        />
        <FloorSwitcher
          floors={mall.floors}
          level={activeLevel}
          onChange={setLevel}
          routeLevels={plan.floors}
        />
        <View style={styles.mapHint}>
          <Text style={styles.mapHintText}>{floorOf(activeLevel)?.name}</Text>
        </View>
      </View>

      {/* steps */}
      <FlatList
        style={styles.steps}
        contentContainerStyle={styles.stepsContent}
        data={plan.steps}
        keyExtractor={(_, i) => `${i}`}
        renderItem={({ item, index }) => (
          <TouchableOpacity
            style={styles.stepRow}
            onPress={() => setLevel(item.kind === 'connector' ? (item.toFloor ?? item.floor) : item.floor)}
          >
            <StepIcon step={item} />
            <View style={{ flex: 1 }}>
              <Text style={styles.stepText}>{item.text}</Text>
              {item.kind === 'connector' && (
                <Text style={styles.stepMeta}>tap to preview {floorOf(item.toFloor ?? item.floor)?.name}</Text>
              )}
            </View>
            {index < plan.steps.length - 1 && <View style={styles.stepRail} />}
          </TouchableOpacity>
        )}
        ListFooterComponent={
          <Text style={styles.stepsFooter}>
            Floors verified where sources state them · unit positions approximate
          </Text>
        }
      />
    </SafeAreaView>
  );
}

function StepIcon({ step }: { step: RouteStep }) {
  let name: React.ComponentProps<typeof MaterialIcons>['name'] = 'directions-walk';
  let color: string = Palette.textSecondary;
  let bg: string = Palette.bg;

  switch (step.kind) {
    case 'depart':
      name = 'my-location';
      color = Palette.origin;
      bg = Palette.originSoft;
      break;
    case 'arrive':
      name = 'place';
      color = Palette.destination;
      bg = Palette.destinationSoft;
      break;
    case 'turn':
      name = step.turn === 'left' ? 'turn-left' : 'turn-right';
      color = Palette.primary;
      bg = Palette.primarySoft;
      break;
    case 'connector':
      name = step.connector === 'elevator' ? 'elevator' : step.connector === 'stairs' ? 'stairs' : 'escalator';
      color = '#8430CE';
      bg = '#EFE3FC';
      break;
    case 'walk':
    default:
      break;
  }

  return (
    <View style={[styles.stepIcon, { backgroundColor: bg }]}>
      <MaterialIcons name={name} size={17} color={color} />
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
  etaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Palette.primarySoft,
    borderRadius: Radius.xl,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  etaPillText: { fontSize: 12.5, fontWeight: '700', color: Palette.primary },

  summary: {
    marginHorizontal: Spacing.lg,
    backgroundColor: Palette.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.divider,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: 6 },
  endpointDot: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 2,
  },
  endpointDotInner: { width: 8, height: 8, borderRadius: 4 },
  summaryText: { flex: 1, fontSize: 14.5, fontWeight: '600', color: Palette.text },
  summaryFloor: { fontSize: 12.5, color: Palette.textSecondary, fontWeight: '400' },

  mapCard: {
    height: '34%',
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

  steps: { flex: 1, marginTop: Spacing.md },
  stepsContent: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xl },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    paddingVertical: 9,
  },
  stepIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { fontSize: 14.5, color: Palette.text, lineHeight: 20, paddingTop: 6 },
  stepMeta: { fontSize: 12, color: Palette.primary, marginTop: 2 },
  stepRail: {
    position: 'absolute',
    left: 16.5,
    top: 43,
    bottom: -9,
    width: 1.5,
    backgroundColor: Palette.divider,
  },
  stepsFooter: {
    fontSize: 10.5,
    color: Palette.textSecondary,
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: Spacing.lg,
  },
});
