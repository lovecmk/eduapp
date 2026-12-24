import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TypeChip } from './TypeChip';
import { useTheme } from '../../theme/ThemeProvider';
import { fontBody, fontDisplay } from '../../theme/tokens';

/** 성격이 비슷한 메뉴를 묶는 섹션 제목 — 수강신청 탭 · MY 화면이 함께 쓴다. */
export function MenuSectionLabel({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  const { theme, fontScale: fs } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, marginBottom: 2, paddingHorizontal: 2 }}>
      <Text accessibilityRole="header" style={{ color: theme.colors.textSecondary, fontSize: 12.5 * fs, fontWeight: '800', fontFamily: fontDisplay, letterSpacing: 0.2 }}>{children}</Text>
      {right}
    </View>
  );
}

/** 아이콘 + 제목(성격 태그) + 설명 한 줄 메뉴 — 수강신청 탭 · MY 화면이 함께 쓴다. */
export function MenuRow({ icon, title, desc, chip, trailing, onPress }: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  desc: string;
  chip?: { label: string; color: string };
  trailing?: React.ReactNode;
  onPress: () => void;
}) {
  const { theme, fontScale: fs } = useTheme();
  const c = theme.colors;
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.surface, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: c.border, marginVertical: 6 }}>
      <Ionicons name={icon} size={20} color={c.textPrimary} />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ color: c.textPrimary, fontSize: 15 * fs, fontFamily: fontDisplay }}>{title}</Text>
          {chip ? <TypeChip label={chip.label} color={chip.color} /> : null}
        </View>
        <Text style={{ color: c.textSecondary, fontSize: 12, fontFamily: fontBody }}>{desc}</Text>
      </View>
      {trailing}
      <Ionicons name="chevron-forward" size={18} color={c.primary} />
    </Pressable>
  );
}
