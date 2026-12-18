import React from 'react';
import { View, Text } from 'react-native';
import { fontCute } from '../../theme/tokens';

/** 성격을 한 단어로 구분하는 색상 태그(MY 메뉴의 실력/수집/달성, 통계 소제목의 기록/실력/진도/보완). */
export function TypeChip({ label, color }: { label: string; color: string }) {
  return (
    <View style={{ backgroundColor: color + '1A', borderRadius: 999, paddingHorizontal: 7, paddingVertical: 1.5 }}>
      <Text style={{ color, fontSize: 10.5, fontWeight: '800', fontFamily: fontCute }}>{label}</Text>
    </View>
  );
}
