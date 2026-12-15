import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '../../theme/ThemeProvider';
import { useSettingsStore } from '../../store/settingsStore';
import { ROUTES } from '../../constants/routes';
import { INDUSTRY_OPTIONS, WEAK_AREA_OPTIONS, WEAK_AREA_PREVIEW, industryLabel } from '../../constants/learnerFocus';

/**
 * 나의 학습 프로필 — 02. 보완하고 싶은 취약 분야 · 03. 학습 희망 업종 · 나의 맞춤 학습 정보(하루3분ON v1.1 §2).
 *
 * 중분류가 지식의 기본 축이므로 취약 분야를 업종보다 먼저 둔다. 둘 다 고르지 않아도 학습할 수 있다.
 * 희망 업종은 추천 · 보조 가중치일 뿐 업종 수강신청을 만들지 않는다 — 업종을 중점 학습하려면 MY › 수강신청.
 */
/** onboarding: 시작하기 단계 — 다른 화면으로 나가는 수강신청 링크와 요약 상자를 숨긴다. */
export function LearnerFocusFields({ onboarding = false }: { onboarding?: boolean } = {}) {
  const { theme, fontScale } = useTheme(); const c = theme.colors;
  const router = useRouter();
  const { weakAreas, industries, toggleLearnerFocus, job, experience } = useSettingsStore();
  const [showAll, setShowAll] = useState(false);
  const areas = showAll ? WEAK_AREA_OPTIONS : WEAK_AREA_OPTIONS.slice(0, WEAK_AREA_PREVIEW);
  const title = { color: c.textPrimary, fontSize: 16 * fontScale, fontWeight: '700' as const, marginTop: 20 };
  const hint = { color: c.textSecondary, marginTop: 6, fontSize: 13 * fontScale, lineHeight: 19 * fontScale };
  const chip = (selected: boolean) => ({
    flexDirection: 'row' as const, alignItems: 'center' as const, gap: 4, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999,
    borderWidth: 1.5, borderColor: selected ? c.primary : c.border, backgroundColor: selected ? c.primary + '22' : c.surfaceAlt,
  });
  const summary = (list: readonly string[], label = (v: string) => v) => list.length ? list.map(label).join(', ') : '미선택';
  const pickedIndustries = industries.filter(v => (INDUSTRY_OPTIONS as readonly string[]).includes(v));

  return <View style={{ marginBottom: 24 }}>
    <Text style={title}>보완하고 싶은 취약 분야</Text>
    <Text style={hint}>보완이 필요한 분야를 고르세요(복수 선택). 기본학습에서 새 카드의 약 60%를 이 분야(위험관리 › 화재·폭발) 카드로 채웁니다 — 내 학습 분야에 이 분야 카드가 있을 때만 적용돼요. 고르지 않아도 학습할 수 있어요.</Text>
    <Text style={{ ...hint, marginTop: 10, fontWeight: '600' }}>위험관리 › 화재·폭발 › 중분류</Text>
    <View accessibilityRole="list" style={{ marginTop: 6 }}>
      {areas.map(area => {
        const selected = weakAreas.includes(area);
        return <Pressable key={area} accessibilityRole="checkbox" accessibilityState={{ checked: selected }} accessibilityLabel={area}
          onPress={() => toggleLearnerFocus('weakAreas', area)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9 }}>
          <Ionicons name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={selected ? c.textPrimary : c.border} />
          <Text style={{ color: c.textPrimary, fontSize: 15 * fontScale }}>{area}</Text>
        </Pressable>;
      })}
    </View>
    {WEAK_AREA_OPTIONS.length > WEAK_AREA_PREVIEW && <Pressable accessibilityRole="button" onPress={() => setShowAll(v => !v)} style={{ alignItems: 'center', paddingVertical: 8 }}>
      <Text style={{ color: c.textSecondary, fontWeight: '600' }}>{showAll ? '접기' : `전체 중분류 보기 (${WEAK_AREA_OPTIONS.length}개)`} <Ionicons name={showAll ? 'chevron-up' : 'chevron-down'} size={14} /></Text>
    </Pressable>}

    <Text style={title}>학습 희망 업종</Text>
    <Text style={hint}>관심 있는 특별 업종(특)을 고르세요(복수 선택). 추천에 참고하는 보조 정보이며, 업종을 중점 학습하려면 수강신청이 필요합니다.</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
      {INDUSTRY_OPTIONS.map(value => {
        const selected = pickedIndustries.includes(value);
        const label = industryLabel(value);
        return <Pressable key={value} accessibilityRole="checkbox" accessibilityState={{ checked: selected }} accessibilityLabel={`${label} 특별 업종`}
          onPress={() => toggleLearnerFocus('industries', value)} style={chip(selected)}>
          {selected && <Ionicons name="checkmark" size={14} color={c.primary} />}
          <Text style={{ color: selected ? c.primary : c.textPrimary, fontWeight: selected ? '700' : '500' }}>{label}</Text>
          <Text style={{ color: c.textSecondary, fontSize: 11 * fontScale }}>특</Text>
        </Pressable>;
      })}
    </View>
    {!onboarding && <Pressable accessibilityRole="link" onPress={() => router.push(ROUTES.enrollment as never)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 12 }}>
      <Ionicons name="school-outline" size={15} color={c.primary} />
      <Text style={{ color: c.primary, fontWeight: '700', fontSize: 13 * fontScale }}>업종별 학습 · 코스학습 수강신청하기</Text>
      <Ionicons name="chevron-forward" size={14} color={c.primary} />
    </Pressable>}

    {!onboarding && <View style={{ marginTop: 20, padding: 14, borderRadius: 12, backgroundColor: c.surfaceAlt }}>
      <Text style={{ color: c.textPrimary, fontWeight: '700', fontSize: 15 * fontScale }}>나의 맞춤 학습 정보</Text>
      {([
        ['직무 및 경력', [job, experience].filter(Boolean).join(' · ') || '미입력'],
        ['취약 분야 · 우선 보완', summary(weakAreas)],
        ['학습 희망 업종', summary(pickedIndustries, industryLabel)],
      ] as const).map(([k, v]) => <View key={k} style={{ marginTop: 8 }}>
        <Text style={{ color: c.textSecondary, fontSize: 12 * fontScale }}>{k}</Text>
        <Text style={{ color: c.textPrimary, fontWeight: '600', marginTop: 2 }}>{v}</Text>
      </View>)}
    </View>}
  </View>;
}
