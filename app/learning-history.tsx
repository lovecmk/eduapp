import React, { useMemo, useState } from 'react';
import { View, Text, FlatList, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../src/theme/ThemeProvider';
import { ScreenHeader } from '../src/components/ui/ScreenHeader';
import { fontDisplay, fontBody, fontMono } from '../src/theme/tokens';
import { contentColumn } from '../src/theme/layout';
import { useSrsStore } from '../src/store/srsStore';
import { useAllTrackCards } from '../src/hooks/useCards';
import { buildLearningHistory, filterHistory, historyStatus, type HistoryFilter, type LearningHistoryRow } from '../src/domain/learningHistory';
import { SegmentedControl } from '../src/components/ui/SegmentedControl';

const pad = (n: number) => String(n).padStart(2, '0');
/** epoch ms → KST 'YYYY.MM.DD'. */
function day(t: number | null): string {
  if (t === null) return '-';
  const d = new Date(t + 9 * 3_600_000);
  return `${d.getUTCFullYear()}.${pad(d.getUTCMonth() + 1)}.${pad(d.getUTCDate())}`;
}

/** 다음 복습 칸 — 지난 예정은 날짜 대신 '복습할 때예요'. */
function nextLabel(row: LearningHistoryRow, now: number): string {
  const status = historyStatus(row, now);
  if (status === 'none') return '-';
  if (status === 'done') return '학습 완료';
  if (status === 'due') return '복습할 때예요';
  return day(row.nextReviewAt);
}

const FILTERS: { key: HistoryFilter; label: string }[] = [
  { key: 'all', label: '전체' },
  { key: 'due', label: '복습할 때' },
  // '쉬워요'로 더 복습하지 않는 카드 — 처음 학습에서 바로 이해한 카드(복습 0회)도 들어간다.
  { key: 'done', label: '학습 완료' },
];

/**
 * 수강신청 탭 › 학습이력 — 개별 카드의 최초 학습 및 복습 이력(요구사항 v1.1 §2).
 * 카드마다 처음 학습한 날 · 복습 횟수 · 마지막 학습 · 다음 복습을 보이고, 누르면 학습한 날을 날짜순으로 펼친다.
 * 날짜 기록은 학습 동기화(서버 SyncSnapshot.History)와 같은 출처라 기기를 바꿔도 이어진다.
 */
export default function LearningHistoryScreen() {
  const { theme, fontScale: fs } = useTheme();
  const c = theme.colors;
  const srsCards = useSrsStore((s) => s.cards);
  const history = useSrsStore((s) => s.history);
  const all = useAllTrackCards();
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [open, setOpen] = useState<string | null>(null);
  // 화면을 연 시각으로 고정한다 — 렌더마다 바뀌면 묶음 수 · 목록을 매번 다시 계산한다.
  const [now] = useState(() => Date.now());
  const rows = useMemo(() => {
    const titles = new Map((all.data ?? []).map((card) => [card.id, card.title]));
    // 목록을 받았는데도 없으면 삭제 · 철회된 카드다. 목록을 못 받았으면(오프라인 · 서버 오류) 삭제로 오해하지 않게 따로 말한다.
    const missing = all.isSuccess ? '지금은 볼 수 없는 카드' : all.isError ? '카드 제목을 불러오지 못했어요' : '카드 정보를 불러오는 중';
    return buildLearningHistory(srsCards, history, (id) => titles.get(id), missing);
  }, [srsCards, history, all.data, all.isSuccess, all.isError]);
  const counts = useMemo(() => ({
    all: rows.length,
    due: filterHistory(rows, 'due', now).length,
    done: filterHistory(rows, 'done', now).length,
  }), [rows, now]);
  const shown = useMemo(() => filterHistory(rows, filter, now), [rows, filter, now]);

  const renderItem = ({ item }: { item: LearningHistoryRow }) => {
    const expanded = open === item.cardId;
    const status = historyStatus(item, now);
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityHint={expanded ? '학습한 날 접기' : '학습한 날 펼치기'}
        onPress={() => setOpen(expanded ? null : item.cardId)}
        style={{ backgroundColor: c.surface, borderRadius: 14, borderWidth: 1, borderColor: status === 'due' ? c.primary : c.border, padding: 14, marginBottom: 8 }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
          <Text style={{ flex: 1, color: c.textPrimary, fontSize: 14 * fs, fontFamily: fontDisplay }} numberOfLines={expanded ? undefined : 2}>{item.title}</Text>
          <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={c.textSecondary} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 6 }}>
          <Meta c={c} fs={fs} label="처음 학습" value={day(item.firstStudiedAt)} />
          <Meta c={c} fs={fs} label="복습" value={`${item.reviewCount}회`} />
          <Meta c={c} fs={fs} label="마지막" value={day(item.lastStudiedAt)} />
          <Meta c={c} fs={fs} label="다음 복습" value={nextLabel(item, now)} />
        </View>
        {expanded ? (
          <View accessibilityRole="list" style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: c.border }}>
            {item.studyDays.map((t, i) => (
              <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 3 }}>
                <Ionicons name={i === 0 ? 'flag-outline' : 'refresh'} size={13} color={i === 0 ? c.primary : c.textSecondary} />
                <Text style={{ color: c.textPrimary, fontSize: 12.5 * fs, fontFamily: fontMono }}>{day(t)}</Text>
                <Text style={{ color: c.textSecondary, fontSize: 12.5 * fs, fontFamily: fontBody }}>{i === 0 ? '처음 학습' : `복습 ${i}회차`}</Text>
              </View>
            ))}
            {item.reviewCount > item.studyDays.length - 1 ? (
              <Text style={{ color: c.textSecondary, fontSize: 12 * fs, fontFamily: fontBody, marginTop: 4 }}>같은 날 여러 번 복습했거나 날짜 기록이 남지 않은 예전 학습은 목록에 따로 보이지 않아요.</Text>
            ) : null}
          </View>
        ) : null}
      </Pressable>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScreenHeader title="학습이력" />
      <FlatList
        data={shown}
        keyExtractor={(r) => r.cardId}
        renderItem={renderItem}
        extraData={open}
        contentContainerStyle={{ padding: 20, paddingBottom: 48, ...contentColumn }}
        ListHeaderComponent={rows.length ? <View style={{ marginBottom: 12 }}>
          <Text style={{ color: c.textSecondary, fontSize: 13 * fs, fontFamily: fontBody }}>지금까지 {rows.length}장을 학습했어요. 첫 복습은 처음 학습한 날로부터 5일 뒤에 찾아와요. 카드를 누르면 학습한 날을 볼 수 있어요.</Text>
          {all.isError && !all.isFetching ? (
            <Pressable accessibilityRole="button" onPress={() => void all.refetch()} hitSlop={6} style={{ marginTop: 6, alignSelf: 'flex-start' }}>
              <Text style={{ color: c.primary, fontSize: 13 * fs, fontWeight: '700' }}>카드 제목 다시 불러오기</Text>
            </Pressable>
          ) : null}
          <View style={{ marginTop: 12 }}>
            <SegmentedControl
              options={FILTERS.map(f => `${f.label} ${counts[f.key]}`)}
              selectedIndex={FILTERS.findIndex(f => f.key === filter)}
              onChange={(i) => { setFilter(FILTERS[i].key); setOpen(null); }}
            />
          </View>
        </View> : null}
        ListEmptyComponent={<View style={{ alignItems: 'center', paddingVertical: 60 }}>
          <Ionicons name="time-outline" size={30} color={c.textSecondary} />
          <Text style={{ color: c.textSecondary, fontSize: 13 * fs, marginTop: 8, fontFamily: fontBody }}>{rows.length === 0 ? '아직 학습한 카드가 없어요' : filter === 'due' ? '지금 복습할 카드가 없어요' : '학습을 마친 카드가 없어요'}</Text>
        </View>}
      />
    </View>
  );
}

function Meta({ c, fs, label, value }: { c: { textSecondary: string; textPrimary: string }; fs: number; label: string; value: string }) {
  return <Text style={{ color: c.textSecondary, fontSize: 12 * fs, fontFamily: fontMono }}>{label} <Text style={{ color: c.textPrimary }}>{value}</Text></Text>;
}
