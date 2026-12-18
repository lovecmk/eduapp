import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useTheme } from '../../src/theme/ThemeProvider';
import { Card } from '../../src/components/ui/Card';
import { ErrorState } from '../../src/components/ui/ErrorState';
import { WeeklyChart } from '../../src/components/stats/WeeklyChart';
import { StatsSectionHeader } from '../../src/components/stats/StatsSectionHeader';
import { WeaknessSection } from '../../src/components/stats/WeaknessSection';
import { SegmentedControl } from '../../src/components/ui/SegmentedControl';
import { REPORT_TABS, reportTabIndex } from '../../src/constants/studyReport';
import { StatsSkeleton } from '../../src/components/skeletons';
import { fontMono, fontCute, fontBody } from '../../src/theme/tokens';
import { getCategoryIcon, getCategoryColor } from '../../src/constants/categories';
import { useAllCards } from '../../src/hooks/useCards';
import { useStudyStats, useStudyWeakness } from '../../src/hooks/useStats';
import { useDailyQuota } from '../../src/hooks/useDailyQuota';
import { contentColumn } from '../../src/theme/layout';
import { percent } from '../../src/utils/percent';
import { calcEmblems, getEmblemIcon } from '../../src/utils/emblems';
import { learningTrackOf } from '../../src/constants/interests';
import { useSettingsStore } from '../../src/store/settingsStore';

function StatTile({ icon, color, value, label }: { icon: keyof typeof Ionicons.glyphMap; color: string; value: string; label: string }) {
  const { theme, fontScale } = useTheme();
  const c = theme.colors;
  return (
    <View style={{ flex: 1, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center' }}>
      <Ionicons name={icon} size={16} color={color} style={{ marginBottom: 5 }} />
      <Text numberOfLines={1} style={{ color: c.textPrimary, fontSize: 15 * fontScale, fontFamily: fontMono, fontWeight: '900' }}>{value}</Text>
      <Text numberOfLines={1} style={{ color: c.textSecondary, fontSize: 10, marginTop: 2, fontFamily: fontBody }}>{label}</Text>
    </View>
  );
}

/** 오늘의 학습(하루 약 3분 시간 예산) — 변경된 학습 시스템을 통계에 반영. */
function DailyLearningCard({ streakDays }: { streakDays: number }) {
  const { theme, fontScale } = useTheme();
  const c = theme.colors;
  const fs = fontScale;
  const quota = useDailyQuota();
  const pct = percent(quota.used, quota.limit);
  const done = !quota.canLearn;
  const barColor = done ? c.success : c.primary;
  return (
    <Card style={{ marginBottom: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name={done ? 'checkmark-done' : 'school'} size={16} color={barColor} />
          <Text style={{ color: c.textPrimary, fontSize: 15 * fs, fontWeight: '700', fontFamily: fontCute }}>오늘의 학습</Text>
        </View>
        <Text style={{ color: barColor, fontSize: 18 * fs, fontWeight: '900', fontFamily: fontMono }}>
          {quota.isRestDay ? '쉬는 날' : <>{quota.used}<Text style={{ color: c.textSecondary, fontSize: 13 * fs }}> / {quota.limit}장</Text></>}
        </Text>
      </View>
      <View style={{ height: 10, backgroundColor: c.surfaceAlt, borderRadius: 5, overflow: 'hidden' }}>
        <View style={{ width: `${Math.max(3, pct)}%`, height: '100%', backgroundColor: barColor, borderRadius: 5 }} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
        <Text style={{ color: c.textSecondary, fontSize: 11.5, fontFamily: fontBody }}>
          {quota.isRestDay ? `${quota.restDayName} · 신규 학습 쉬는 날이에요. 복습은 가능해요` : done ? '오늘 신규 학습을 모두 마쳤어요 · 복습으로 이어가요' : `오늘 ${quota.remaining}장 더 학습할 수 있어요`}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          <Ionicons name="flame" size={12} color={c.warning} />
          <Text style={{ color: c.textSecondary, fontSize: 11, fontFamily: fontMono }}>{streakDays}일 연속</Text>
        </View>
      </View>
    </Card>
  );
}

export default function StatsScreen() {
  const { theme, fontScale } = useTheme();
  const c = theme.colors;
  const fs = fontScale;
  const [refreshing, setRefreshing] = useState(false);
  const { tab: tabParam } = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState(() => reportTabIndex(tabParam));
  // 탭 화면은 살아 있는 채로 다시 열리므로, 새 딥링크 파라미터가 오면 그 탭으로 맞춘다.
  useEffect(() => { if (tabParam !== undefined) setTab(reportTabIndex(tabParam)); }, [tabParam]);

  const { data: stats, isLoading, error, refetch: refetchStats } = useStudyStats();
  const { data: allCards = [], isLoading: cardsLoading, error: cardsError, refetch: refetchAll } = useAllCards();
  // 취약분야는 화면의 나머지를 막지 않는다 — 로딩·오류·미지원을 자기 카드 안에서만 그린다.
  const weakness = useStudyWeakness();
  const refetchWeakness = weakness.refetch;

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refetchStats(), refetchAll(), refetchWeakness()]);
    setRefreshing(false);
  }, [refetchStats, refetchAll, refetchWeakness]);

  const categoryStats = useMemo(() => {
    const map = new Map<string, { total: number; learning: number; mastered: number }>();
    for (const card of allCards) {
      const prev = map.get(card.category) ?? { total: 0, learning: 0, mastered: 0 };
      prev.total++;
      if (card.status === 'learning') prev.learning++;
      if (card.status === 'mastered') prev.mastered++;
      map.set(card.category, prev);
    }
    return map;
  }, [allCards]);

  // 분야별 엠블럼 — 카드가 없는 분야도 빈 칸으로 보인다(무엇을 채우면 되는지 알 수 있게).
  const learningTrack = useSettingsStore((s) => learningTrackOf(s.interests));
  const emblems = useMemo(() => {
    const map = new Map<string, { total: number; mastered: number }>();
    for (const [cat, st] of categoryStats) map.set(cat, { total: st.total, mastered: st.mastered });
    return calcEmblems(map, learningTrack);
  }, [categoryStats, learningTrack]);

  // 진도율 — 분모가 0 이거나 서버 합계가 어긋나도 0~100 을 벗어나지 않게(percent 주석 참고).
  const progressPct = percent(stats?.totalLearned ?? 0, stats?.totalCards ?? 0);

  // (예전 이 자리에는 화면에 그리지도 않는 '랭킹' 두 벌이 매 렌더 계산되고 있었다 —
  //  Math.random() 으로 점수를 지어낸 가짜 50명과, 고정 이름표로 만든 엠블럼 순위.
  //  서버에 순위 API 가 없는 동안 순위는 보여 줄 것이 없다. 지어낸 숫자를 남겨 두면
  //  언젠가 누군가 다시 화면에 붙인다.)

  const loading = isLoading || cardsLoading;
  const queryError = error || cardsError;

  if (loading && !stats && !queryError) {
    return <StatsSkeleton />;
  }

  if (queryError && !stats) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <ErrorState message="학습 리포트를 불러올 수 없어요" onRetry={() => { refetchStats(); refetchAll(); }} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: 'transparent' }}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />}
        contentContainerStyle={{ padding: 20, ...contentColumn }}>
        {/* 나의 학습 리포트 — 두 탭(수강신청과 같은 알약 SegmentedControl)으로 나눈다.
            학습통계 = 학습실적 · 학습분야 · 학습코스, 학습분석 = 취약분야.
            소제목은 MY 의 '나의 학습 리포트' 줄 메뉴 제목과 같은 모양(StatsSectionHeader)이다.
            당겨서 새로고침은 어느 탭에서든 전부 다시 불러온다. */}
        <View testID="stats-report-tabs" style={{ marginBottom: 14 }}>
          <SegmentedControl role="tab" options={[...REPORT_TABS]} selectedIndex={tab} onChange={setTab} />
        </View>

        {tab === 0 && <>
        <StatsSectionHeader first icon="bar-chart-outline" title="학습실적" chip="기록" chipColor="#0EA5E9"
          description="학습한 카드와 연속 기록, 요일별 학습량이에요" />
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 20 }}>
          <StatTile icon="book" color={c.primary} value={`${stats?.totalLearned ?? 0}장`} label="학습 완료 카드" />
          <StatTile icon="flame" color={c.warning} value={`${stats?.streakDays ?? 0}일`} label="연속 학습" />
          <StatTile icon="trophy" color="#F2705B" value={`${stats?.bestStreak ?? 0}일`} label="최고 기록" />
        </View>

        {/* 오늘의 학습(하루 약 3분 · 신규 + 복습, 최대 9장) — 개인 학습 현황. */}
        <DailyLearningCard streakDays={stats?.streakDays ?? 0} />

        {/* 주간 학습량(개인 통계). */}
        <WeeklyChart weekly={stats?.weekly ?? []} />

        {/* 순위·학습 성향처럼 남과 견주는 항목은 여기 두지 않는다 — 통계는 내 기록만 담는다.

            분야별 진행에는 **엠블럼 등급**을 함께 건다. MY 의 '엠블럼' 행과 보상 안내
            ("나의 학습 리포트에서 보기")가 이 화면을 가리키는데, 예전에는 여기 엠블럼이 하나도
            없어 눌러 들어온 사람이 찾을 것이 없었다. 엠블럼은 분야별 마스터 비율의
            등급이라(🥉30% · 🥈60% · 🥇90%) 이 막대와 같은 숫자를 다른 말로 한 것이다. */}
        <StatsSectionHeader icon="ribbon-outline" title="학습분야" chip="실력" chipColor="#2563EB"
          description="분야별 마스터 비율과 엠블럼 등급이에요" />
        <Card style={{ marginBottom: 20 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="ribbon-outline" size={16} color={c.primary} />
              <Text style={{ color: c.textPrimary, fontSize: 15 * fs, fontWeight: '700', fontFamily: fontCute }}>분야별 진행 · 엠블럼</Text>
            </View>
            <Text style={{ color: c.textSecondary, fontSize: 10.5 * fs, fontFamily: fontMono }}>🥉30 · 🥈60 · 🥇90%</Text>
          </View>
          {emblems.map((em) => (
            <View key={em.category} style={{ marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
                  <Ionicons name={getCategoryIcon(em.category)} size={14} color={getCategoryColor(em.category) ?? c.textSecondary} />
                  <Text style={{ color: c.textPrimary, fontSize: 12 * fs, fontWeight: '600', fontFamily: fontCute }}>{em.category}</Text>
                  <Text style={{ fontSize: 12 * fs }} accessibilityLabel={em.level > 0 ? `${em.label} 엠블럼 ${em.level}단계` : `${em.label} 엠블럼 아직 없음`}>
                    {getEmblemIcon(em.level)}
                  </Text>
                </View>
                <Text style={{ color: c.textSecondary, fontSize: 11 * fs, fontFamily: fontMono }}>
                  {em.total > 0 ? `${em.mastered}/${em.total} · ${em.pct}%` : '카드 없음'}
                </Text>
              </View>
              <View style={{ height: 6, backgroundColor: c.surfaceAlt, borderRadius: 3, overflow: 'hidden' }}>
                <View style={{ width: `${em.pct}%`, height: '100%', backgroundColor: getCategoryColor(em.category) ?? c.primary, borderRadius: 3 }} />
              </View>
            </View>
          ))}
        </Card>

        <StatsSectionHeader icon="trail-sign-outline" title="학습코스" chip="진도" chipColor="#16A34A"
          description="전체 카드 중 학습을 마친 비율이에요" />
        <Card style={{ marginBottom: 20 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="stats-chart" size={16} color={c.primary} />
              <Text style={{ color: c.textPrimary, fontSize: 15 * fs, fontWeight: '700', fontFamily: fontCute }}>내 학습 진도율</Text>
            </View>
            <Text style={{ color: c.primary, fontSize: 18 * fs, fontWeight: '900', fontFamily: fontMono }}>{progressPct}%</Text>
          </View>
          <View style={{ height: 14, backgroundColor: c.surfaceAlt, borderRadius: 7, overflow: 'hidden', position: 'relative' }}>
            <View style={{ width: `${progressPct}%`, height: '100%', backgroundColor: c.primary, borderRadius: 7 }} />
            <View style={{ position: 'absolute', left: `${progressPct}%`, top: -4, marginLeft: -8, width: 22, height: 22, borderRadius: 11, backgroundColor: c.primary, borderWidth: 2, borderColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="flag" size={11} color={c.textOnPrimary} />
            </View>
          </View>
          <Text style={{ color: c.textSecondary, fontSize: 11, marginTop: 6, fontFamily: fontMono }}>
            {stats?.totalLearned ?? 0} / {stats?.totalCards ?? 0} 카드 완료
          </Text>
        </Card>

        </>}

        {tab === 1 && <>
        <StatsSectionHeader first icon="medkit-outline" title="취약분야" chip="보완" chipColor="#E2574C"
          description="어렵다고 고른 카드로 보완할 중분류를 찾아요" />
        <WeaknessSection
          data={weakness.data}
          isLoading={weakness.isLoading}
          isError={weakness.isError}
          onRetry={() => { void refetchWeakness(); }}
        />
        </>}

      </ScrollView>
    </View>
  );
}
