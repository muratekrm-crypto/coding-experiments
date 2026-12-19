import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { brandInitials } from '@/components/BrandMark';
import { CATEGORY_STYLE, Palette, mapLabel } from '@/constants/theme';
import type { RouteFloorSegment } from '@/engine/directions';
import type { Mall, NavNode, Point, Store } from '@/engine/types';

interface FloorPlanViewProps {
  mall: Mall;
  level: number;
  routeSegments?: RouteFloorSegment[];
  fromStore?: Store | null;
  toStore?: Store | null;
  onStorePress?: (store: Store) => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 6;

/** Convex-polygon hit test (y-down, either winding). */
function pointInPoly(p: Point, poly: Point[]): boolean {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    if (Math.abs(cross) < 1e-9) continue;
    const s = Math.sign(cross);
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}

const centroid = (poly: Point[]): Point => ({
  x: poly.reduce((s, p) => s + p.x, 0) / poly.length,
  y: poly.reduce((s, p) => s + p.y, 0) / poly.length,
});

/**
 * Interactive floor plan: pinch to zoom, drag to pan, tap a store to
 * select it. Corridors are stroked centerline paths, stores are rotated
 * slots hanging off them — which lets curved and angular floor plates
 * (arc, triangle) render from the same code path.
 */
export default function FloorPlanView({
  mall,
  level,
  routeSegments,
  fromStore,
  toStore,
  onStorePress,
}: FloorPlanViewProps) {
  const floor = mall.floors.find((f) => f.level === level) ?? mall.floors[0];
  const [box, setBox] = useState({ w: 0, h: 0 });

  const zoom = useSharedValue(1);
  const savedZoom = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const savedTx = useSharedValue(0);
  const savedTy = useSharedValue(0);

  const fit = box.w > 0 ? Math.min(box.w / floor.width, box.h / floor.height) : 1;
  const planW = floor.width * fit;
  const planH = floor.height * fit;

  const pinch = Gesture.Pinch()
    .onUpdate((e) => {
      zoom.value = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, savedZoom.value * e.scale));
    })
    .onEnd(() => {
      savedZoom.value = zoom.value;
    });

  const pan = Gesture.Pan()
    .maxPointers(2)
    .onUpdate((e) => {
      const bound = (s: number) => (s * (zoom.value - 1)) / 2 + 60;
      tx.value = Math.min(bound(planW), Math.max(-bound(planW), savedTx.value + e.translationX));
      ty.value = Math.min(bound(planH), Math.max(-bound(planH), savedTy.value + e.translationY));
    })
    .onEnd(() => {
      savedTx.value = tx.value;
      savedTy.value = ty.value;
    });

  // Store taps resolve via hit-testing in floor coordinates — one code
  // path for iOS/Android/web that can't fight the pan/pinch gestures.
  const handleTap = (x: number, y: number) => {
    if (!onStorePress || box.w === 0) return;
    const cx = box.w / 2 + tx.value;
    const cy = box.h / 2 + ty.value;
    const fp = {
      x: (planW / 2 + (x - cx) / zoom.value) / fit,
      y: (planH / 2 + (y - cy) / zoom.value) / fit,
    };
    const hit = mall.stores.find((s) => s.floor === floor.level && pointInPoly(fp, s.poly));
    if (hit) onStorePress(hit);
  };

  const tap = Gesture.Tap()
    .maxDistance(12)
    .onEnd((e) => {
      runOnJS(handleTap)(e.x, e.y);
    });

  const gesture = Gesture.Simultaneous(pinch, pan, tap);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: zoom.value }],
  }));

  const zoomBy = (factor: number) => {
    const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, savedZoom.value * factor));
    zoom.value = withTiming(next, { duration: 150 });
    savedZoom.value = next;
    if (next === MIN_ZOOM) {
      tx.value = withTiming(0, { duration: 150 });
      ty.value = withTiming(0, { duration: 150 });
      savedTx.value = 0;
      savedTy.value = 0;
    }
  };

  const stores = useMemo(() => mall.stores.filter((s) => s.floor === floor.level), [mall, floor]);
  const connectors = useMemo(
    () => mall.nodes.filter((n) => n.floor === floor.level && (n.kind === 'connector' || n.kind === 'entrance')),
    [mall, floor],
  );
  const segments = (routeSegments ?? []).filter((s) => s.floor === floor.level);

  return (
    <View style={styles.wrap} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <GestureDetector gesture={gesture}>
        <View style={styles.clip}>
          {box.w > 0 && (
            <Animated.View style={[{ width: planW, height: planH }, animStyle]}>
              <Svg width="100%" height="100%" viewBox={`0 0 ${floor.width} ${floor.height}`}>
                {/* floor plate */}
                <Rect x={0} y={0} width={floor.width} height={floor.height} rx={3} fill={Palette.mapFloor} />
                {/* corridors: stroked centerlines */}
                {floor.corridorPaths.map((path, i) => (
                  <Polyline
                    key={`c${i}`}
                    points={path.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill="none"
                    stroke={Palette.mapCorridor}
                    strokeWidth={floor.corridorWidth}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}
                {/* atrium voids */}
                {floor.voids.map((v, i) => {
                  const c = centroid(v);
                  return (
                    <G key={`v${i}`}>
                      <Polygon
                        points={v.map((p) => `${p.x},${p.y}`).join(' ')}
                        fill={Palette.mapVoid}
                        stroke={Palette.border}
                        strokeWidth={0.18}
                        strokeDasharray="1.2 1"
                      />
                      <SvgText x={c.x} y={c.y + 0.9} fontSize={2.6} fill={Palette.textSecondary} textAnchor="middle">
                        Atrium
                      </SvgText>
                    </G>
                  );
                })}
                {/* stores */}
                {stores.map((s) => {
                  const cat = CATEGORY_STYLE[s.category];
                  const isFrom = fromStore && (fromStore.id === s.id || (fromStore.groupId && fromStore.groupId === s.groupId));
                  const isTo = toStore && (toStore.id === s.id || (toStore.groupId && toStore.groupId === s.groupId));
                  const highlighted = isFrom || isTo;
                  const c = centroid(s.poly);
                  const labelAngle = s.angle > 90 || s.angle < -90 ? s.angle + 180 : s.angle;
                  return (
                    <G key={s.id}>
                      <Rect
                        x={s.rect.x + 0.3}
                        y={s.rect.y + 0.3}
                        width={s.rect.w - 0.6}
                        height={s.rect.h - 0.6}
                        rx={0.9}
                        transform={`rotate(${s.angle} ${s.entrance.x} ${s.entrance.y})`}
                        fill={highlighted ? (isFrom ? Palette.originSoft : Palette.destinationSoft) : cat.fill}
                        stroke={highlighted ? (isFrom ? Palette.origin : Palette.destination) : Palette.mapStoreStroke}
                        strokeWidth={highlighted ? 0.55 : 0.3}
                      />
                      {s.anchor ? (
                        <G transform={`rotate(${labelAngle} ${c.x} ${c.y})`}>
                          {/* brand monogram medallion for flagship tenants */}
                          <Circle cx={c.x} cy={c.y - 1.7} r={2} fill="#FFFFFF" stroke={cat.dot} strokeWidth={0.22} />
                          <SvgText
                            x={c.x}
                            y={c.y - 1}
                            fontSize={2}
                            fontWeight="700"
                            fill={cat.dot}
                            textAnchor="middle"
                          >
                            {brandInitials(s.name)}
                          </SvgText>
                          <SvgText
                            x={c.x}
                            y={c.y + 2.6}
                            fontSize={2.7}
                            fontWeight="700"
                            fill={Palette.text}
                            textAnchor="middle"
                          >
                            {mapLabel(s.name, Math.max(4, Math.floor(s.rect.w / 1.45)))}
                          </SvgText>
                        </G>
                      ) : (
                        <SvgText
                          x={c.x}
                          y={c.y}
                          dy={0.9}
                          fontSize={2.6}
                          fill={Palette.text}
                          textAnchor="middle"
                          transform={`rotate(${labelAngle} ${c.x} ${c.y})`}
                        >
                          {mapLabel(s.name, Math.max(4, Math.floor(s.rect.w / 1.45)))}
                        </SvgText>
                      )}
                    </G>
                  );
                })}
                {/* connectors + entrance */}
                {connectors.map((n) => (
                  <ConnectorGlyph key={n.id} node={n} />
                ))}
                {/* route */}
                {segments.map((seg, i) => (
                  <Polyline
                    key={`r${i}`}
                    points={seg.points.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill="none"
                    stroke={Palette.primary}
                    strokeWidth={1.7}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray="0.1 2.6"
                  />
                ))}
                {/* origin / destination markers */}
                {fromStore && fromStore.floor === floor.level && (
                  <G>
                    <Circle cx={fromStore.entrance.x} cy={fromStore.entrance.y} r={2.4} fill="#FFFFFF" stroke={Palette.origin} strokeWidth={0.7} />
                    <Circle cx={fromStore.entrance.x} cy={fromStore.entrance.y} r={1.1} fill={Palette.origin} />
                  </G>
                )}
                {toStore && toStore.floor === floor.level && <Pin x={toStore.entrance.x} y={toStore.entrance.y} />}
              </Svg>
            </Animated.View>
          )}
        </View>
      </GestureDetector>

      {/* zoom controls */}
      <View style={styles.zoomBox}>
        <TouchableOpacity style={styles.zoomBtn} onPress={() => zoomBy(1.5)} accessibilityLabel="Zoom in">
          <Text style={styles.zoomTxt}>+</Text>
        </TouchableOpacity>
        <View style={styles.zoomDivider} />
        <TouchableOpacity style={styles.zoomBtn} onPress={() => zoomBy(1 / 1.5)} accessibilityLabel="Zoom out">
          <Text style={styles.zoomTxt}>−</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

/** Map pin for the destination, tip at (x, y). */
function Pin({ x, y }: { x: number; y: number }) {
  const r = 2.8;
  const cy = y - 5;
  return (
    <G>
      <Path
        d={`M ${x} ${y} C ${x - 2.2} ${y - 2.2} ${x - r} ${cy + 1.4} ${x - r} ${cy} A ${r} ${r} 0 1 1 ${x + r} ${cy} C ${x + r} ${cy + 1.4} ${x + 2.2} ${y - 2.2} ${x} ${y} Z`}
        fill={Palette.destination}
        stroke="#FFFFFF"
        strokeWidth={0.4}
      />
      <Circle cx={x} cy={cy} r={1.1} fill="#FFFFFF" />
    </G>
  );
}

/** Small geometric glyphs for escalators, elevators, stairs, entrances. */
function ConnectorGlyph({ node }: { node: NavNode }) {
  const s = 4.6;
  const x = node.x - s / 2;
  const y = node.y - s / 2;
  const stroke = Palette.textSecondary;

  return (
    <G>
      <Rect x={x} y={y} width={s} height={s} rx={1.1} fill="#FFFFFF" stroke={Palette.border} strokeWidth={0.2} />
      {node.connector === 'escalator' && (
        <G>
          <Line x1={x + 1} y1={y + s - 1.2} x2={x + s - 1.2} y2={y + 1} stroke={stroke} strokeWidth={0.45} strokeLinecap="round" />
          <Line x1={x + 1} y1={y + s - 2.4} x2={x + 2.2} y2={y + s - 2.4} stroke={stroke} strokeWidth={0.45} strokeLinecap="round" />
          <Line x1={x + s - 2.2} y1={y + 1.8} x2={x + s - 1} y2={y + 1.8} stroke={stroke} strokeWidth={0.45} strokeLinecap="round" />
        </G>
      )}
      {node.connector === 'elevator' && (
        <G>
          <Path d={`M ${x + 1.6} ${y + 2} L ${x + 2.3} ${y + 0.9} L ${x + 3} ${y + 2} Z`} fill={stroke} />
          <Path d={`M ${x + 1.6} ${y + 2.7} L ${x + 2.3} ${y + 3.8} L ${x + 3} ${y + 2.7} Z`} fill={stroke} />
          <Line x1={x + 3.6} y1={y + 1} x2={x + 3.6} y2={y + 3.7} stroke={stroke} strokeWidth={0.4} />
        </G>
      )}
      {node.connector === 'stairs' && (
        <Path
          d={`M ${x + 0.9} ${y + s - 1} L ${x + 2} ${y + s - 1} L ${x + 2} ${y + s - 2} L ${x + 3} ${y + s - 2} L ${x + 3} ${y + s - 3} L ${x + s - 0.8} ${y + s - 3} L ${x + s - 0.8} ${y + s - 3.8}`}
          fill="none"
          stroke={stroke}
          strokeWidth={0.45}
        />
      )}
      {node.kind === 'entrance' && (
        <G>
          <Path d={`M ${node.x} ${y + 0.9} L ${node.x} ${y + 3.1}`} stroke={Palette.origin} strokeWidth={0.5} />
          <Path d={`M ${node.x - 0.9} ${y + 2.3} L ${node.x} ${y + 3.4} L ${node.x + 0.9} ${y + 2.3} Z`} fill={Palette.origin} />
          <SvgText x={node.x} y={y + s + 2} fontSize={2} fill={Palette.textSecondary} textAnchor="middle">
            Ana Giriş
          </SvgText>
        </G>
      )}
    </G>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: Palette.mapFloor,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clip: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomBox: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Palette.border,
    overflow: 'hidden',
  },
  zoomBtn: {
    width: 34,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomDivider: { height: StyleSheet.hairlineWidth, backgroundColor: Palette.border },
  zoomTxt: { fontSize: 18, color: Palette.textSecondary, lineHeight: 20 },
});
