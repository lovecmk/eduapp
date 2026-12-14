import React, { useMemo } from 'react';
import { View, Text, FlatList } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../src/theme/ThemeProvider';
import { ScreenHeader } from '../src/components/ui/ScreenHeader';
import { fontDisplay, fontBody, fontMono } from '../src/theme/tokens';
import { contentColumn } from '../src/theme/layout';
import { useSrsStore } from '../src/store/srsStore';
import { useAllTrackCards } from '../src/hooks/useCards';
import { buildLearningHistory, REVIEW_DONE_AFTER, type LearningHistoryRow } from '../src/domain/learningHistory';

const pad = (n: number) => String(n).padStart(2, '0');
/** epoch ms → KST 'YYYY.MM.DD'. */
function day(t: number | null): string {
  if (t === null) return '-';
  const d = new Date(t + 9 * 3_600_000);
  return `${d.getUTCFullYear()}.${pad(d.getUTCMonth() + 1)}.${pad(d.getUTCDate())}`;
}

/** MY › 학습이력 — 카드별 처음 학습한 날 · 복습 횟수 · 마지막 학습 · 다음 복습(요구사항 v1.1 §4). */
export default function LearningHistoryScreen() {
  const { theme, fontScale: fs } = useTheme();
  const c = theme.colors;
  const srsCards = useSrsStore((s) => s.cards);
  const history = useSrsStore((s) => s.history);
  const all = useAllTrackCards();
  const rows = useMemo(() => {
    const titles = new Map((all.data ?? []).map((card) => [card.id, card.title]));
    // 목록을 받았는데도 없으면 삭제 · 철회된 카드다 — '불러오는 중'으로 영원히 남기지 않는다.
    const missing = all.isSuccess || all.isError ? '지금은 볼 수 없는 카드' : '카드 정보를 불러오는 중';
    return buildLearningHistory(srsCards, history, (id) => titles.get(id), missing);
  }, [srsCards, history, all.data, all.isSuccess, all.isError]);

  const renderItem = ({ item }: { item: LearningHistoryRow }) => (
    <View style={{ backgroundColor: c.surface, borderRadius: 14, borderWidth: 1, borderColor: c.border, padding: 14, marginBottom: 8 }}>
      <Text style={{ color: c.textPrimary, fontSize: 14 * fs, fontFamily: fontDisplay }} numberOfLines={2}>{item.title}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 6 }}>
        <Meta c={c} fs={fs} label="처음 학습" value={day(item.firstStudiedAt)} />
        <Meta c={c} fs={fs} label="복습" value={`${item.reviewCount}회`} />
        <Meta c={c} fs={fs} label="마지막" value={day(item.lastStudiedAt)} />
        <Meta c={c} fs={fs} label="다음 복습" value={item.nextReviewAt === null ? '-' : item.nextReviewAt - Date.now() > REVIEW_DONE_AFTER ? '완료' : day(item.nextReviewAt)} />
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScreenHeader title="학습이력" />
      <FlatList
        data={rows}
        keyExtractor={(r) => r.cardId}
        renderItem={renderItem}
        contentContainerStyle={{ padding: 20, paddingBottom: 48, ...contentColumn }}
        ListHeaderComponent={rows.length ? <Text style={{ color: c.textSecondary, fontSize: 13 * fs, fontFamily: fontBody, marginBottom: 10 }}>지금까지 {rows.length}장을 학습했어요. 첫 복습은 처음 학습한 날로부터 5일 뒤에 찾아와요.</Text> : null}
        ListEmptyComponent={<View style={{ alignItems: 'center', paddingVertical: 60 }}>
          <Ionicons name="time-outline" size={30} color={c.textSecondary} />
          <Text style={{ color: c.textSecondary, fontSize: 13 * fs, marginTop: 8, fontFamily: fontBody }}>아직 학습한 카드가 없어요</Text>
        </View>}
      />
    </View>
  );
}

function Meta({ c, fs, label, value }: { c: { textSecondary: string; textPrimary: string }; fs: number; label: string; value: string }) {
  return <Text style={{ color: c.textSecondary, fontSize: 12 * fs, fontFamily: fontMono }}>{label} <Text style={{ color: c.textPrimary }}>{value}</Text></Text>;
}
