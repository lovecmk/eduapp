import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../src/theme/ThemeProvider';
import { useAuthStore } from '../src/store/authStore';
import { useSettingsStore } from '../src/store/settingsStore';
import { Avatar } from '../src/components/ui/Avatar';
import { AchievementBadge } from '../src/components/ui/AchievementBadge';
import { MenuRow, MenuSectionLabel } from '../src/components/ui/MenuRow';
import { ScreenHeader } from '../src/components/ui/ScreenHeader';
import { RewardsGuideSheet } from '../src/components/rewards/RewardsGuideSheet';
import { fontMono, fontCute, fontDisplay } from '../src/theme/tokens';
import { ROUTES } from '../src/constants/routes';
import { STUDY_REPORT_TITLE } from '../src/constants/studyReport';
import { useCollectionStore, selectPacks } from '../src/store/collectionStore';
import { useFactionStore } from '../src/store/factionStore';
import { getFaction } from '../src/constants/factions';
import { COLLECTIBLES } from '../src/data/collectibles';
import { membershipMeta, displayName } from '../src/domain/models/User';
import { contentColumn } from '../src/theme/layout';

/**
 * MY — 내 프로필 · 성취 · 활동. 모든 탭의 우측 상단 MY 버튼으로 연다.
 * 수강신청 · 수강현황 · 학습이력 · 맞춤 학습 정보는 하단 '수강신청' 탭(app/(tabs)/enroll.tsx)에 있다.
 */
export default function MyPageScreen() {
  const { theme, fontScale: fs } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const profileImage = useSettingsStore((s) => s.profileImage);
  const ownedCollectibles = useCollectionStore((s) => s.owned);
  const packs = useCollectionStore(selectPacks);
  const myFaction = getFaction(useFactionStore((s) => s.faction));
  // 카드 수집·카드팩은 베타다 — 설정에서 켠 사람에게만 보인다(설정·커뮤니티와 같은 기준).
  // 예전에는 여기서만 이 기준을 빠뜨려, 꺼진 기능의 도감·쿠폰 입구가 늘 떠 있었다.
  const collectionEnabled = useSettingsStore((s) => s.collectionEnabled);

  const collectedCount = Object.keys(ownedCollectibles).length;
  const collectibleTotal = COLLECTIBLES.length;

  // 보상 안내 시트 — 오직 [안내] 버튼을 눌렀을 때만 연다.
  // (예전엔 첫 MY 진입 시 자동으로 떴는데, 하이드레이트 타이밍 때문에 재방문에도
  //  간헐적으로 떠버리는 버그가 있어 자동 노출을 없앴다.)
  const [guideOpen, setGuideOpen] = useState(false);
  const closeGuide = () => setGuideOpen(false);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScreenHeader title="MY" right={
        <Pressable accessibilityRole="button" accessibilityLabel="설정 열기" onPress={() => router.push(ROUTES.settings)} hitSlop={8} style={{ padding: 6 }}>
          <Ionicons name="settings-outline" size={24} color={c.textPrimary} />
        </Pressable>
      } />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 48, ...contentColumn }}>
      <Pressable accessibilityRole="button" onPress={() => router.push(ROUTES.profile)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 }}>
        <Avatar uri={profileImage} size={56} ring={2} ringColor={c.primary} />
        <View style={{ flex: 1, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <Text style={{ color: c.textPrimary, fontSize: 18 * fs, fontWeight: '800', fontFamily: fontCute }} numberOfLines={1}>{displayName(user)}</Text>
            <AchievementBadge size={17} />
            {user ? (() => {
              const meta = membershipMeta(user.membership);
              return (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: meta.accent + '1A', borderColor: meta.accent + '55', borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}>
                  <Ionicons name={meta.icon as never} size={11} color={meta.accent} />
                  <Text style={{ color: meta.accent, fontSize: 11, fontWeight: '800', fontFamily: fontCute }}>{meta.label}</Text>
                </View>
              );
            })() : null}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {myFaction ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: myFaction.color + '18', borderColor: myFaction.color + '55', borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2.5 }}>
                <Text style={{ fontSize: 11 }}>{myFaction.emoji}</Text>
                <Text style={{ color: myFaction.color, fontSize: 11, fontWeight: '800', fontFamily: fontCute }}>{myFaction.name}</Text>
              </View>
            ) : null}
            {user?.loginId ? (
              <Text style={{ color: c.textSecondary, fontSize: 12, fontFamily: fontMono }}>@{user.loginId}</Text>
            ) : null}
            <Text style={{ color: c.textSecondary, fontSize: 12, fontFamily: fontCute }}>· 탭하여 프로필 보기</Text>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={18} color={c.primary} />
      </Pressable>

      {/* ── 내 컬렉션 · 성취 ─────────────────────────────────────────────
          엠블럼(실력)·도감(수집)·트로피(달성)를 한 곳에 모아 성격 태그로 구분한다.
          [안내] 버튼으로 셋의 차이를 언제든 다시 볼 수 있다(초보자 배려). */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, marginBottom: 4, paddingHorizontal: 2 }}>
        <Text style={{ color: c.textPrimary, fontSize: 14 * fs, fontWeight: '800', fontFamily: fontDisplay }}>내 컬렉션 · 성취</Text>
        <Pressable accessibilityRole="button" onPress={() => setGuideOpen(true)} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: c.primary + '14', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
          <Ionicons name="help-circle" size={14} color={c.primary} />
          <Text style={{ color: c.primary, fontSize: 12 * fs, fontWeight: '800', fontFamily: fontCute }}>안내</Text>
        </Pressable>
      </View>

      <MenuRow icon="ribbon-outline" title={STUDY_REPORT_TITLE} chip={{ label: '실력', color: '#2563EB' }}
        desc="학습통계 · 엠블럼과 취약분야 분석을 확인해요" onPress={() => router.push(ROUTES.stats)} />
      {collectionEnabled && (
        <MenuRow icon="albums-outline" title="안전 카드 도감" chip={{ label: '수집', color: '#7E57C2' }}
          desc={`수집 ${collectedCount}/${collectibleTotal}장 · 카드팩 열어 모으기`} onPress={() => router.push(ROUTES.collectionBook)}
          trailing={packs > 0 ? (
            <View style={{ backgroundColor: c.error, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
              <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800', fontFamily: fontMono }}>팩 {packs}</Text>
            </View>
          ) : null} />
      )}
      <MenuRow icon="trophy-outline" title="트로피룸" chip={{ label: '달성', color: '#F2B705' }}
        desc="목표 달성·플렉스한 성취 기록 보관함" onPress={() => router.push(ROUTES.trophy)} />

      {/* ── '내가 하는 것'만 남긴다 ────────────────────────────────────────
          예전엔 '내 정보 수정 · 프로필 공개 범위 · 고객센터'가 여기에도 있고
          설정에도 똑같이 있었다(중복 진입점 5건). 사용자는 "정보를 고치려면
          MY 야 설정이야?" 를 매번 판단해야 했다.
          → 역할을 나눴다. MY = 내 성취와 내 활동, 설정 = 앱 동작 조절.
            계정·프라이버시·지원은 설정으로 일원화하고 여기서 뺐다. */}
      <MenuSectionLabel>내 활동</MenuSectionLabel>
      <MenuRow icon="flag-outline" title="학습 목표" desc="분야별 목표와 진행을 확인해요" onPress={() => router.push(ROUTES.contents)} />
      <MenuRow icon="search-outline" title="닉네임으로 친구 찾기" desc="닉네임을 검색해 다른 점검자의 진행도를 확인해요" onPress={() => router.push(ROUTES.userSearch)} />
      {/* '이벤트 · 쿠폰'은 걷어 냈다 — 쿠폰 코드 표가 앱 번들에 그대로 들어 있고 화면이
          목록까지 보여 줘, 누구나 팩을 받는 이벤트였다. 서버 검증 없이는 두지 않는다. */}
      {/* 배경 테마는 '설정 > 화면'에 인라인 선택기로 있다(테마·글자 크기와 같은 성격).
          여기와 설정 두 곳에 두면 어디서 바꿔야 할지 매번 헷갈리므로 한 곳으로 모았다. */}

      {/* 계정·알림·화면·지원은 우측 상단 설정 버튼에서 관리한다. */}
    </ScrollView>

      {/* 보상 3종 안내 — 첫 진입 자동 1회 + [안내] 버튼 */}
      <RewardsGuideSheet visible={guideOpen} onClose={closeGuide} />
      {/* 배경 테마 빠른 선택 — 고르면 바로 적용(라이브) */}
    </View>
  );
}
