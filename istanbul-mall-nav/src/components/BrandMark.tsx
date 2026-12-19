import React from 'react';
import { Text, View } from 'react-native';

import { CATEGORY_STYLE, Fonts } from '@/constants/theme';
import type { StoreCategory } from '@/engine/types';

/**
 * Brand monogram medallion — serif initials on the category's tint, the
 * way premium directories mark tenants. Deterministic and offline; real
 * logo artwork is trademarked and can slot in later via an asset map.
 */
export function brandInitials(name: string): string {
  const words = name
    .replace(/[&·+]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0 && !/^(the|de|di|la|le)$/i.test(w));
  if (words.length === 0) return '•';
  if (words.length === 1) {
    return words[0].slice(0, 1).toLocaleUpperCase('tr');
  }
  return (words[0][0] + words[1][0]).toLocaleUpperCase('tr');
}

interface BrandMarkProps {
  name: string;
  category: StoreCategory;
  size?: number;
}

export default function BrandMark({ name, category, size = 34 }: BrandMarkProps) {
  const cat = CATEGORY_STYLE[category];
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: cat.fill,
        borderWidth: 1,
        borderColor: `${cat.dot}40`,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ fontFamily: Fonts.display, fontSize: size * 0.4, color: cat.dot }}>
        {brandInitials(name)}
      </Text>
    </View>
  );
}
