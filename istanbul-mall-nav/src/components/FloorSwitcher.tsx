import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { Palette } from '@/constants/theme';
import type { Floor } from '@/engine/types';

interface FloorSwitcherProps {
  floors: Floor[];
  level: number;
  onChange: (level: number) => void;
  /** Floors that are part of the current route get a blue dot. */
  routeLevels?: number[];
}

/** Vertical floor chips, top floor first — like a mall kiosk. */
export default function FloorSwitcher({ floors, level, onChange, routeLevels }: FloorSwitcherProps) {
  const ordered = [...floors].sort((a, b) => b.level - a.level);
  return (
    <View style={styles.wrap}>
      {ordered.map((f) => {
        const active = f.level === level;
        const onRoute = routeLevels?.includes(f.level) ?? false;
        return (
          <TouchableOpacity
            key={f.level}
            style={[styles.chip, active && styles.chipActive]}
            onPress={() => onChange(f.level)}
            accessibilityLabel={`Floor ${f.name}`}
          >
            <Text style={[styles.txt, active && styles.txtActive]}>{f.short}</Text>
            {onRoute && <View style={[styles.dot, active && styles.dotActive]} />}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    right: 10,
    top: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Palette.border,
    overflow: 'hidden',
  },
  chip: {
    width: 38,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: Palette.primary },
  txt: { fontSize: 13, fontWeight: '600', color: Palette.textSecondary },
  txtActive: { color: '#FFFFFF' },
  dot: {
    position: 'absolute',
    right: 5,
    top: 5,
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: Palette.primary,
  },
  dotActive: { backgroundColor: '#FFFFFF' },
});
