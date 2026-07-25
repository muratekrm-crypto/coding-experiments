import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { SectionList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Palette, Radius, Spacing } from '@/constants/theme';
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
          Pick a mall, tell us the store you&apos;re near, and we&apos;ll walk you to the one
          you&apos;re looking for.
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
          <Text style={styles.sectionTitle}>{section.title}</Text>
        )}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.card} onPress={() => open(item)}>
            <View style={styles.cardIcon}>
              <MaterialIcons name="local-mall" size={22} color={Palette.primary} />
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
            <MaterialIcons name="chevron-right" size={22} color={Palette.border} />
          </TouchableOpacity>
        )}
        ListFooterComponent={
          <Text style={styles.footer}>
            Store lists and floor plans are demo layouts for illustration — real mall data plugs
            into the same app.
          </Text>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Palette.bg },
  header: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md },
  kicker: { color: Palette.primary, fontWeight: '700', fontSize: 12, letterSpacing: 2 },
  title: { fontSize: 28, fontWeight: '700', color: Palette.text, marginTop: 2 },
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
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.textSecondary,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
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
    backgroundColor: Palette.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: Palette.text },
  cardMeta: { fontSize: 12.5, color: Palette.textSecondary, marginTop: 2 },
  cardBlurb: { fontSize: 12.5, color: Palette.textSecondary, marginTop: 2, fontStyle: 'italic' },
  footer: {
    fontSize: 12,
    color: Palette.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.lg,
    lineHeight: 17,
  },
});
