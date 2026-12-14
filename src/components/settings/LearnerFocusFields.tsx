import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { useSettingsStore } from '../../store/settingsStore';
import {
  EQUIPMENT_OPTIONS, FOCUS_MAX, INDUSTRY_OPTIONS, WEAK_AREA_OPTIONS, WEAK_AREA_PREVIEW, industryLabel, isSpecialIndustry,
} from '../../constants/learnerFocus';

/**
 * 나의 학습 프로필 — 02. 보완하고 싶은 취약 분야 · 03. 학습 희망 업종 및 설비 · 나의 맞춤 학습 정보.
 * 기본모드(오늘의 학습)는 서버가 이 값과 맞는 신규 카드를 앞세운다. 고른 값은 계정 설정으로 동기화된다.
 */
export function LearnerFocusFields() {
  const { theme, fontScale } = useTheme(); const c = theme.colors;
  const { weakAreas, industries, equipment, toggleLearnerFocus, job, experience } = useSettingsStore();
  const [showAll, setShowAll] = useState(false);
  const [tab, setTab] = useState<'industries' | 'equipment'>('industries');
  const areas = showAll ? WEAK_AREA_OPTIONS : WEAK_AREA_OPTIONS.slice(0, WEAK_AREA_PREVIEW);
  const title = { color: c.textPrimary, fontSize: 16 * fontScale, fontWeight: '700' as const, marginTop: 20 };
  const hint = { color: c.textSecondary, marginTop: 6, fontSize: 13 * fontScale };
  const chip = (selected: boolean) => ({
    flexDirection: 'row' as const, alignItems: 'center' as const, gap: 4, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999,
    borderWidth: 1.5, borderColor: selected ? c.primary : c.border, backgroundColor: selected ? c.primary + '22' : c.surfaceAlt,
  });
  const options = tab === 'industries' ? INDUSTRY_OPTIONS : EQUIPMENT_OPTIONS;
  const picked = tab === 'industries' ? industries : equipment;
  const summary = (list: readonly string[], label = (v: string) => v) => list.length ? list.map(label).join(', ') : '미선택';

  return <View style={{ marginBottom: 24 }}>
    <Text style={title}>보완하고 싶은 취약 분야</Text>
    <Text style={hint}>전문지식이 부족하거나 보완이 필요한 분야를 고르세요. 오늘의 학습에서 이 분야 카드가 먼저 나옵니다.</Text>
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

    <Text style={title}>학습 희망 업종 및 설비</Text>
    <Text style={hint}>업무상 학습이 필요하거나 전문성을 높이고 싶은 업종 및 설비를 고르세요. 각각 최대 {FOCUS_MAX}개입니다.</Text>
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
      {([['industries', '업종별'], ['equipment', '설비별']] as const).map(([key, label]) => <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: tab === key }} onPress={() => setTab(key)}
        style={{ paddingVertical: 6, paddingHorizontal: 14, borderRadius: 999, backgroundColor: tab === key ? c.surfaceAlt : 'transparent' }}>
        <Text style={{ color: tab === key ? c.textPrimary : c.textSecondary, fontWeight: tab === key ? '700' : '500' }}>{label}</Text>
      </Pressable>)}
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
      {options.map(value => {
        const selected = picked.includes(value);
        const label = tab === 'industries' ? industryLabel(value) : value;
        return <Pressable key={value} accessibilityRole="checkbox" accessibilityState={{ checked: selected }} accessibilityLabel={isSpecialIndustry(value) ? `${label} 특성화 업종` : label}
          onPress={() => toggleLearnerFocus(tab, value)} style={chip(selected)}>
          {selected && <Ionicons name="checkmark" size={14} color={c.primary} />}
          <Text style={{ color: selected ? c.primary : c.textPrimary, fontWeight: selected ? '700' : '500' }}>{label}</Text>
          {tab === 'industries' && isSpecialIndustry(value) && <Text style={{ color: c.textSecondary, fontSize: 11 * fontScale }}>특</Text>}
        </Pressable>;
      })}
    </View>

    <View style={{ marginTop: 20, padding: 14, borderRadius: 12, backgroundColor: c.surfaceAlt }}>
      <Text style={{ color: c.textPrimary, fontWeight: '700', fontSize: 15 * fontScale }}>나의 맞춤 학습 정보</Text>
      {([
        ['직무 및 경력', [job, experience].filter(Boolean).join(' · ') || '미입력'],
        ['취약 분야 · 우선 보완', summary(weakAreas)],
        ['학습 희망 업종', summary(industries, industryLabel)],
        ['학습 희망 설비', summary(equipment)],
      ] as const).map(([k, v]) => <View key={k} style={{ marginTop: 8 }}>
        <Text style={{ color: c.textSecondary, fontSize: 12 * fontScale }}>{k}</Text>
        <Text style={{ color: c.textPrimary, fontWeight: '600', marginTop: 2 }}>{v}</Text>
      </View>)}
    </View>
  </View>;
}
