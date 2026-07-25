import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { SectionList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import type { MallSummary } from '@/data/registry';
import { getMallSummaries } from '@/data/registry';
import { usePlanner } from '@/store/planner';

const SIDE_LABEL = { european: 'European Side', asian: 'Asian Side' } as const;

/** Home: searchable directory of Istanbul malls. */
export default function HomeScreen() {
  const router = useRouter();
  const { setMall } = usePlanner();
  const [query, setQuery] = useState('');

  const sections = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr');
    const all = getMallSummaries().filter(
      (m) =>
        q.length === 0 ||
        m.name.toLocaleLowerCase('tr').includes(q) ||
        m.district.toLocaleLowerCase('tr').includes(q),
    );
    return (['european', 'asian'] as const)
      .map((side) => ({
        title: SIDE_LABEL[side],
        data: all.filter((m) => m.side === side),
      }))
      .filter((s) => s.data.length > 0);
  }, [query]);

  const open = (mall: MallSummary) => {
    setMall(mall.id);
    router.push({ pathname: '/mall/[mallId]', params: { mallId: mall.id } });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Text style={styles.kicker}>İSTANBUL</Text>
        <Text style={styles.title}>Mall Navigator</Text>
        <Text style={styles.subtitle}>
          Tell us the store you&apos;re near and the one you&apos;re looking for — we&apos;ll walk
          you there, floor by floor.
        </Text>
      </View>

      <View style={styles.searchBox}>
        <MaterialIcons name="search" size={20} color={Palette.textSecondary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search malls or districts…"
          placeholderTextColor={Palette.textSecondary}
          value={query}
          onChangeText={setQuery}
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
        keyExtractor={(m) => m.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.listContent}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            <View style={styles.sectionRule} />
          </View>
        )}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.card} onPress={() => open(item)}>
            <View style={styles.cardIcon}>
              <MaterialIcons name="local-mall" size={20} color={Palette.brass} />
            </View>
            <View style={styles.cardBody}>
              <Text style={styles.cardTitle}>{item.name}</Text>
              <Text style={styles.cardMeta}>
                {item.district} · {item.floorCount} floors · {item.storeCount} stores
              </Text>
              <Text style={styles.cardBlurb} numberOfLines={1}>
                {item.blurb}
              </Text>
            </View>
            <View style={styles.cardRight}>
              {item.confidence !== 'demo' && (
                <View style={styles.badge}>
                  <MaterialIcons name="storefront" size={10} color={Palette.brass} />
                  <Text style={styles.badgeText}>directory</Text>
                </View>
              )}
              <MaterialIcons name="chevron-right" size={22} color={Palette.border} />
            </View>
          </TouchableOpacity>
        )}
        ListFooterComponent={
          <Text style={styles.footer}>
            Store directories compiled from public web sources; floor plans are schematic
            approximations of each building&apos;s form.
          </Text>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Palette.bg },
  header: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md },
  kicker: { color: Palette.brass, fontWeight: '700', fontSize: 11.5, letterSpacing: 3 },
  title: { fontFamily: Fonts.display, fontSize: 34, color: Palette.text, marginTop: 4 },
  subtitle: { fontSize: 14, color: Palette.textSecondary, marginTop: 6, lineHeight: 20 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
    paddingHorizontal: Spacing.md,
    height: 46,
    backgroundColor: Palette.surface,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  searchInput: { flex: 1, fontSize: 15, color: Palette.text },
  listContent: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xl },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.textSecondary,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  sectionRule: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: Palette.border },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.divider,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    gap: Spacing.md,
  },
  cardIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Palette.brassSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: { flex: 1 },
  cardTitle: { fontFamily: Fonts.display, fontSize: 17.5, color: Palette.text },
  cardMeta: { fontSize: 12.5, color: Palette.textSecondary, marginTop: 2 },
  cardBlurb: { fontSize: 12.5, color: Palette.textSecondary, marginTop: 2, fontStyle: 'italic' },
  cardRight: { alignItems: 'flex-end', gap: 6 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Palette.brassSoft,
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  badgeText: { fontSize: 9.5, fontWeight: '700', color: Palette.brass, letterSpacing: 0.4 },
  footer: {
    fontSize: 12,
    color: Palette.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.lg,
    lineHeight: 17,
  },
});
