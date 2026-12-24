import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { useSettingsStore } from '../../store/settingsStore';
import { INDUSTRY_OPTIONS, industryLabel } from '../../constants/learnerFocus';
import { learningTrackOf } from '../../constants/interests';

const NONE = '미선택';

/** 나의 맞춤 학습 정보 요약 — 수강신청 탭에서 지금 값을 보여 주고, 누르면 고치는 화면을 연다. */
export function LearnerSummaryCard({ onEdit }: { onEdit: () => void }) {
  const { theme, fontScale } = useTheme(); const c = theme.colors;
  const { weakAreas, industries, interests, job, experience } = useSettingsStore();
  const picked = industries.filter(v => (INDUSTRY_OPTIONS as readonly string[]).includes(v)).map(industryLabel);
  const rows = [
    ['직무 및 경력', [job, experience].filter(Boolean).join(' · ') || '미입력'],
    ['관심분야', learningTrackOf(interests) || NONE],
    ['취약 분야 · 우선 보완', weakAreas.join(', ') || NONE],
    ['학습 희망 업종', picked.join(', ') || NONE],
  ] as const;
  return <Pressable testID="learner-summary" accessibilityRole="button" accessibilityHint="맞춤 학습 정보를 고쳐요" onPress={onEdit}
    style={({ pressed }) => [{ marginVertical: 6, padding: 16, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }, pressed && { opacity: 0.85 }]}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text style={{ color: c.textPrimary, fontWeight: '700', fontSize: 15 * fontScale }}>나의 맞춤 학습 정보</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Ionicons name="create-outline" size={16} color={c.primary} />
        <Text style={{ color: c.primary, fontWeight: '700', fontSize: 13 * fontScale }}>수정</Text>
      </View>
    </View>
    {rows.map(([k, v]) => <View key={k} style={{ marginTop: 8 }}>
      <Text style={{ color: c.textSecondary, fontSize: 12 * fontScale }}>{k}</Text>
      <Text style={{ color: c.textPrimary, fontWeight: '600', marginTop: 2 }}>{v}</Text>
    </View>)}
  </Pressable>;
}
