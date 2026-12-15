import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, Pressable, RefreshControl, Image, Animated, Easing, BackHandler, Platform, ToastAndroid } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/theme/ThemeProvider';
import { useResponsive } from '../../src/theme/responsive';
import { useAuthStore } from '../../src/store/authStore';
import { useSettingsStore } from '../../src/store/settingsStore';
import { useLearningProfilePrompt } from '../../src/hooks/useLearningProfilePrompt';
import { useMomentStore } from '../../src/store/momentStore';
import { Card } from '../../src/components/ui/Card';
import { HomeSkeleton } from '../../src/components/skeletons';
import { LivePresenceStrip } from '../../src/components/community/LivePresenceStrip';
import { LearningCalendar } from '../../src/components/community/LearningCalendar';
import { fontMono, fontDisplay, fontBody, fontCute } from '../../src/theme/tokens';
import { useFactionStore } from '../../src/store/factionStore';
import { dailyQuoteForDate } from '../../src/constants/dailyQuotes';
import { ROUTES } from '../../src/constants/routes';
import { displayName } from '../../src/domain/models/User';
import { useAllCards } from '../../src/hooks/useCards';
import { useStudyStats } from '../../src/hooks/useStats';
import { useDailyQuota } from '../../src/hooks/useDailyQuota';
import { useDailyAssignment } from '../../src/hooks/useDailyAssignment';
import { useLearningCompletion } from '../../src/hooks/useLearningCompletion';
import { useLearningDay } from '../../src/hooks/useLearningDay';
import { contentColumn } from '../../src/theme/layout';
import { MODE_LABEL, formatSeconds, plannedSeconds } from '../../src/domain/models/LearningProgram';
import { industryLabel } from '../../src/constants/learnerFocus';
import { isRestored, useAccountRestoreStore } from '../../src/store/accountRestoreStore';
import { AccountRestoreNotice } from '../../src/components/home/AccountRestoreNotice';

// 오늘의 난이도를 사람이 읽는 말로. 코드를 그대로 보이면 학습 화면이
// 개발자 화면처럼 읽힌다.
const DIFFICULTY_LABEL: Record<string, string> = { easy: '쉬움', medium: '보통', hard: '어려움' };

const HERO_TAGLINE = '하루 3분이 모여 국민의 안전한 내일을 지켜요!';

let sessionOwnerId: string | null | undefined;

function StatPill({ value, label, icon }: { value: string; label: string; icon?: keyof typeof Ionicons.glyphMap }) {
  const { theme, fontScale } = useTheme();
  const { rs } = useResponsive();
  const c = theme.colors;
  return (
    // 누를 것이 없는 수치 칸이다 — Pressable 로 두면 눌림 피드백만 있고 아무 일도 일어나지 않는다.
    <View style={{ flex: 1, backgroundColor: c.surfaceAlt, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 8, alignItems: 'center' }}>
      {icon && <Ionicons name={icon} size={rs(14)} color={c.warning} style={{ marginBottom: 2 }} />}
      <Text numberOfLines={1} style={{ color: c.primary, fontSize: rs(20) * fontScale, fontWeight: '900', fontFamily: fontMono }}>{value}</Text>
      <Text style={{ textAlign: 'center', color: c.textSecondary, fontSize: rs(11) * fontScale, marginTop: 3, fontFamily: fontBody }}>{label}</Text>
    </View>
  );
}

export default function HomeScreen() {
  const { theme, fontScale: fs } = useTheme();
  const { rs } = useResponsive();
  const c = theme.colors;
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const profileImage = useSettingsStore((s) => s.profileImage);
  const [refreshing, setRefreshing] = useState(false);

  const { data: allCards = [], isLoading: cardsLoading, refetch: refetchAll } = useAllCards();

  const { data: stats, isLoading: statsLoading, refetch: refetchStats } = useStudyStats();
  const completion = useLearningCompletion();
  const quota = useDailyQuota();
  const day = useLearningDay();
  const quote = dailyQuoteForDate(day.date);
  const studyGreen = theme.mode === 'light' ? '#15803D' : '#166534';
  // 오늘 배정된 문제 — 장수는 그날 난이도가 정한다(쉬우면 5, 어려우면 3).
  const { assignment, refetch: refetchToday, isSuccess: assignmentLoaded } = useDailyAssignment();
  const weakAreas = useSettingsStore((st) => st.weakAreas);
  const todayProgress = completion.isRestDay ? '쉼' : completion.today.target > 0 ? `${completion.today.done}/${completion.today.target}` : assignmentLoaded ? '목표 없음' : '확인 중';

  const masteredCount = completion.masteredCards;
  // 시간대·날씨는 이제 앱 '전역 배경(WeatherBackground)'이 대신 표현한다.
  // 히어로에는 시간과 무관한 고정 안전 아이콘(방패)을 둔다.
  // 아주 미세한 효과 — 히어로 안전 아이콘이 천천히 숨쉬듯 은은하게 빛난다(느린 루프).
  const glowAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, { toValue: 1, duration: 2800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(glowAnim, { toValue: 0, duration: 2800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [glowAnim]);
  const glowOpacity = glowAnim.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] });
  const glowScale = glowAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] });

  // 진영(팀) 선택 — 가입/최초 진입 후 홈에서 아직 진영이 없으면 한 번 선택하도록 안내.
  // ⚠️ persist 는 비동기로 하이드레이트되므로, 하이드레이트 완료 전에는 faction 이 잠깐 null 이다.
  //    이때 트리거하면 이미 진영을 고른 사용자도 매번 선택화면으로 튕기므로, 하이드레이트 후에만 판단한다.
  const faction = useFactionStore((s) => s.faction);
  const factionRestore = useAccountRestoreStore(s => s.entries.faction);
  const factionPromptedRef = useRef(false);
  const [factionHydrated, setFactionHydrated] = useState(() => useFactionStore.persist.hasHydrated());
  useEffect(() => {
    if (useFactionStore.persist.hasHydrated()) { setFactionHydrated(true); return; }
    const unsub = useFactionStore.persist.onFinishHydration(() => setFactionHydrated(true));
    return unsub;
  }, []);
  useEffect(() => {
    if (factionHydrated && user && isRestored(factionRestore, user.id) && faction === null && !factionPromptedRef.current) {
      factionPromptedRef.current = true;
      router.push(ROUTES.factionSelect as never);
    }
  }, [factionHydrated, factionRestore, user, faction, router]);

  // 진영은 있는데 직무 · 경력이 빈 계정 — 최초 학습 프로필을 한 번 연다(요구사항 v1.1 §2).
  useLearningProfilePrompt();

  // 실행 기록은 유지하고 시작 팝업은 전역 DailyLearningWelcome 한 곳에서 표시한다.
  useEffect(() => {
    if (user?.id && sessionOwnerId !== user.id) {
      sessionOwnerId = user.id;
      useMomentStore.getState().recordOpen();
    }
  }, [user?.id]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refetchAll(), refetchToday(), refetchStats()]);
    setRefreshing(false);
  }, [refetchAll, refetchToday, refetchStats]);

  // 홈(앱의 루트 탭)에서의 하드웨어 뒤로가기 UX 정리.
  // 기존엔 탭 네비게이터의 backBehavior="history" 때문에 홈에서 뒤로가기를 누르면
  // '직전에 보던 탭(예: 학습카드)'으로 되돌아가, 앱 밖으로 나가려는 사용자를 앱 안으로 되돌렸다.
  // 홈은 더 이상 되돌아갈 곳이 없는 최상위 화면이므로, 여기서 뒤로가기는 '앱 종료'가 자연스럽다.
  // 실수 종료를 막기 위해 안드로이드 관례대로 '한 번 더 누르면 종료'(2초 내 재입력) 방식을 쓴다.
  const lastBackPressRef = useRef(0);
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return;
      const onBack = () => {
        const now = Date.now();
        if (now - lastBackPressRef.current < 2000) {
          BackHandler.exitApp();
          return true;
        }
        lastBackPressRef.current = now;
        ToastAndroid.show('뒤로가기를 한 번 더 누르면 종료돼요', ToastAndroid.SHORT);
        return true; // 기본 동작(학습카드 등 이전 탭으로 이동) 차단
      };
      const sub = BackHandler.addEventListener('hardwareBackPress', onBack);
      return () => sub.remove();
    }, []),
  );

  if (statsLoading && !stats && cardsLoading && allCards.length === 0) {
    return <HomeSkeleton />;
  }

  return (
    // 배경은 전역 WeatherBackground 가 그린다 — 여기선 투명으로 두어 날씨가 비쳐 보이게.
    <View style={{ flex: 1, backgroundColor: 'transparent' }}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />}
        contentContainerStyle={{ padding: 20, ...contentColumn }}
        showsVerticalScrollIndicator={false}
      >
        <AccountRestoreNotice />
        {/* 인사와 오늘의 명언은 간결하게, 학습 시작에 더 많은 공간을 둔다. */}
        <View testID="home-hero" style={{ borderRadius: rs(22), backgroundColor: c.primary, paddingVertical: 12, paddingHorizontal: 16, marginBottom: 14, boxShadow: `0 8px 24px ${c.primary}44` }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {profileImage ? (
              <Image source={{ uri: profileImage }} style={{ width: rs(36), height: rs(36), borderRadius: rs(18), borderWidth: 2, borderColor: 'rgba(255,255,255,0.9)' }} />
            ) : (
              <View style={{ width: rs(36), height: rs(36), borderRadius: rs(18), backgroundColor: 'rgba(255,255,255,0.22)', borderWidth: 2, borderColor: 'rgba(255,255,255,0.5)', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#fff', fontSize: rs(16), fontFamily: fontDisplay }}>{displayName(user).charAt(0)}</Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: rs(11) * fs, fontFamily: fontBody }} numberOfLines={1}>오늘도 반가워요</Text>
              <Text style={{ color: '#fff', fontSize: rs(16) * fs, marginTop: 1, fontFamily: fontDisplay }} numberOfLines={1}>{displayName(user)} 님</Text>
            </View>
            <View style={{ width: rs(44), height: rs(44), alignItems: 'center', justifyContent: 'center' }}>
              <Animated.View style={{ position: 'absolute', width: rs(44), height: rs(44), borderRadius: rs(22), backgroundColor: '#fff', opacity: glowAnim.interpolate({ inputRange: [0, 1], outputRange: [0.12, 0.22] }), transform: [{ scale: glowScale }] }} />
              <Animated.View style={{ width: rs(36), height: rs(36), borderRadius: rs(18), backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center', opacity: glowOpacity, transform: [{ scale: glowScale }] }}>
                <Ionicons name="shield-checkmark" size={rs(23)} color="#fff" />
              </Animated.View>
            </View>
          </View>
          <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: rs(11.5) * fs, lineHeight: rs(16) * fs, fontFamily: fontBody, marginTop: 6 }}>{HERO_TAGLINE}</Text>
          <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.2)' }}>
            <Text testID="home-daily-quote" accessibilityLabel={`오늘의 명언. ${quote.text}`} style={{ color: '#fff', fontSize: rs(13) * fs, lineHeight: rs(19) * fs, fontFamily: fontDisplay }}>{quote.text}</Text>
          </View>
        </View>

        <LivePresenceStrip />

        {/* 오늘의 학습 리추얼 — '하루 약 3분'을 눈으로 체감하게: 오늘 장수만큼 칸 진행 + 명확한 학습/복습 구분.
            학습은 하루 상한이 있는 '오늘의 목표'(끝이 있는 리추얼), 복습은 언제든 '자유'임을 대비시켜 보여준다. */}
        <Card style={{ paddingVertical: 22 }}>
          <View testID="home-study-heading" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="school" size={16} color={c.primary} />
              <Text style={{ color: c.textPrimary, fontSize: 14.5 * fs, fontFamily: fontDisplay }}>오늘의 학습</Text>
              {!completion.isRestDay && <Text testID="home-study-progress" style={{ color: c.primary, fontSize: 12.5 * fs, fontFamily: fontMono, fontWeight: '900' }}>{todayProgress}</Text>}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.surfaceAlt, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 }}>
              <Ionicons name="hourglass-outline" size={11} color={c.textSecondary} />
              <Text style={{ color: c.textSecondary, fontSize: 11 * fs, fontFamily: fontCute, fontWeight: '700' }}>{completion.isRestDay ? `${quota.restDayName} · 복습 가능` : assignment.mode && assignment.cards.length ? `${completion.today.target}문제 · 약 ${formatSeconds(plannedSeconds(assignment.estimatedSeconds, assignment.cards.map((x) => x.card.studySeconds)))}` : `${DIFFICULTY_LABEL[assignment.difficulty]} ${completion.today.target}문제 · 3분`}</Text>
            </View>
          </View>

          {/* 오늘의 학습방식 — 수강신청(코스 1 › 업종 2 › 기본 3)에서 오늘 신규 카드를 고른 곳(요구사항 v1.1 §4 HOME). */}
          {!completion.isRestDay && assignment.mode ? <Pressable testID="home-study-mode" accessibilityRole="link" onPress={() => router.push(ROUTES.myCourses as never)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 }}>
            <View style={{ backgroundColor: c.primary + '18', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 }}>
              <Text style={{ color: c.primary, fontSize: 11 * fs, fontWeight: '800' }}>{MODE_LABEL[assignment.mode]}</Text>
            </View>
            {assignment.mode !== 'BASIC' && assignment.modeTitle ? <Text style={{ flex: 1, color: c.textPrimary, fontSize: 12.5 * fs, fontFamily: fontDisplay }} numberOfLines={1}>{assignment.mode === 'INDUSTRY' ? `${industryLabel(assignment.modeTitle)} 업종` : assignment.modeTitle}</Text> : <Text style={{ flex: 1, color: c.textSecondary, fontSize: 12 * fs, fontFamily: fontBody }} numberOfLines={1}>{weakAreas.length ? `취약 분야 ${weakAreas.slice(0, 3).join(', ')}${weakAreas.length > 3 ? ` 외 ${weakAreas.length - 3}` : ''}` : '내 학습 분야 카드 골고루'}</Text>}
            <Ionicons name="chevron-forward" size={14} color={c.textSecondary} />
          </Pressable> : null}

          {/* 5칸 진행 도트 — 채워진 칸 = 오늘 마친 학습. '끝이 보이는' 하루 목표를 시각화. */}
          {!completion.isRestDay && completion.today.target > 0 && <View testID="home-study-gauge" accessibilityRole="progressbar" accessibilityLabel="오늘의 학습 진도" accessibilityValue={{ min: 0, max: completion.today.target, now: completion.today.done }} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 12, paddingHorizontal: 2 }}>
            {Array.from({ length: completion.today.target }).map((_, i) => {
              const done = i < completion.today.done;
              return (
                <View key={i} style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: done ? c.primary : c.surfaceAlt, borderWidth: done ? 0 : 1, borderColor: c.border }} />
              );
            })}
          </View>}

          {/* 오늘의 학습 CTA — 신규(≤남은 상한) + 복습(도래)을 한 번에 이어서 진행.
              버튼 한 개로 단순화(복습은 오늘의 학습에 자동 편입). 오늘 담길 신규/복습 개수를 정직하게 표기. */}
          {(() => {
            // 오늘 무엇이 남았는지는 **배정 목록에서 직접 센다.**
            // 예전에는 '남은 상한'과 '복습 도래 수'로 추정했는데, 그 추정이
            // 실제로 화면에 뜨는 덱과 어긋나 "신규 3 · 복습 2" 라고 안내하고
            // 두 장만 나오는 일이 있었다. 세는 대상과 보여 주는 대상은 같아야 한다.
            const pending = assignment.cards.filter((x) => !x.done);
            const newToStudy = pending.filter((x) => x.kind === 'new').length;
            const reviewToStudy = pending.filter((x) => x.kind === 'review').length;
            const sessionCount = pending.length;
            const countLine = `신규 ${newToStudy} · 복습 ${reviewToStudy} · 3분이면 충분`;
            const cta = sessionCount > 0
              ? { to: ROUTES.cards, bg: studyGreen, fg: '#fff', sub: 'rgba(255,255,255,0.85)', iconBg: 'rgba(255,255,255,0.2)', iconColor: '#fff', icon: 'play' as const, bw: 0, border: 'transparent', chevron: true,
                  title: quota.isRestDay ? '오늘 복습하기' : quota.used > 0 ? '이어서 학습하기' : '학습하러 가기', desc: countLine }
              : quota.isRestDay
                ? { to: ROUTES.review, bg: studyGreen, fg: '#fff', sub: 'rgba(255,255,255,0.85)', iconBg: 'rgba(255,255,255,0.2)', iconColor: '#fff', icon: 'refresh' as const, bw: 0, border: 'transparent', chevron: true,
                    title: '오늘은 신규 학습 쉬는 날', desc: `${quota.restDayName} · 배운 카드는 복습할 수 있어요` }
              : completion.today.complete
                ? { to: ROUTES.stats, bg: c.success + '18', fg: c.success, sub: c.textSecondary, iconBg: c.success + '22', iconColor: c.success, icon: 'checkmark-done' as const, bw: 1, border: c.success + '55', chevron: false,
                    title: '오늘 학습 완료! 🎉', desc: '내일 자정에 새 학습이 열려요' }
                : { to: ROUTES.contents, bg: c.surfaceAlt, fg: c.textPrimary, sub: c.textSecondary, iconBg: c.surface, iconColor: c.primary, icon: 'sparkles' as const, bw: 1, border: c.border, chevron: true,
                    title: '새 카드를 다 배웠어요', desc: '지금은 학습할 카드가 없어요 · 곧 새 카드가 열려요' };
            return (
              <Pressable testID="home-study-cta" accessibilityRole="button" onPress={() => router.push(cta.to as never)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: cta.bg, borderRadius: 16, minHeight: 115, paddingVertical: 20, paddingHorizontal: 16, borderWidth: cta.bw, borderColor: cta.border }}>
                <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: cta.iconBg, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={cta.icon} size={24} color={cta.iconColor} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: cta.fg, fontSize: 17 * fs, fontFamily: fontDisplay }}>{cta.title}</Text>
                  <Text style={{ color: cta.sub, fontSize: 12 * fs, lineHeight: 18 * fs, marginTop: 6, fontFamily: fontCute }}>{cta.desc}</Text>
                </View>
                {cta.chevron && <Ionicons name="chevron-forward" size={20} color={cta.fg} />}
              </Pressable>
            );
          })()}
        </Card>

        {/* 학습 현황 + 통계 보기 */}
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <Text style={{ color: c.textPrimary, fontSize: 14 * fs, fontFamily: fontDisplay }}>학습 현황</Text>
            <Pressable accessibilityRole="button" onPress={() => router.push(ROUTES.stats)} hitSlop={6} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
              <Text style={{ color: c.primary, fontSize: 12.5 * fs, fontFamily: fontDisplay }}>더보기</Text>
              <Ionicons name="chevron-forward" size={14} color={c.primary} />
            </Pressable>
          </View>
            <View testID="home-learning-summary">
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <StatPill value={todayProgress} label="오늘 학습" icon="today" />
                <StatPill value={`${masteredCount}장`} label="이해한 카드" icon="book" />
                <StatPill value={`${completion.streak}일`} label="연속 학습" icon="flame" />
              </View>
            </View>
        </Card>

        {/* 하루 목표 달성 기준 학습완료 캘린더 */}
        <LearningCalendar />
      </ScrollView>
    </View>
  );
}
