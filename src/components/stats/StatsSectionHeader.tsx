import React from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { fontCute } from '../../theme/tokens';
import { TypeChip } from '../ui/TypeChip';

/**
 * 통계 화면의 소제목(학습실적 · 학습분야 · 학습코스 · 취약분야).
 * MY 화면 '나의 학습 리포트' 줄 메뉴의 제목부(아이콘 + 굵은 제목 + 색 태그 + 설명 한 줄)와 같은 모양이지만
 * 누를 수 없는 제목이므로 화살표와 카드 배경은 두지 않는다.
 */
export function StatsSectionHeader({
  icon,
  title,
  chip,
  chipColor,
  description,
  first = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  chip: string;
  chipColor: string;
  /** 설명 한 줄 — 없으면 제목만 둔다. */
  description?: string;
  /** 화면 맨 위 소제목은 위 여백을 두지 않는다. */
  first?: boolean;
}) {
  const { theme, fontScale: fs } = useTheme();
  const c = theme.colors;
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={description ? `${title}, ${chip}. ${description}` : `${title}, ${chip}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: first ? 0 : 10, marginBottom: 10, paddingHorizontal: 2 }}>
      <Ionicons name={icon} size={20} color={c.textPrimary} />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ color: c.textPrimary, fontSize: 15 * fs, fontWeight: '700', fontFamily: fontCute }}>{title}</Text>
          <TypeChip label={chip} color={chipColor} />
        </View>
        {description ? <Text numberOfLines={1} style={{ color: c.textSecondary, fontSize: 12, fontFamily: fontCute }}>{description}</Text> : null}
      </View>
    </View>
  );
}
