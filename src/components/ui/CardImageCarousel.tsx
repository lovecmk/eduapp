import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, Animated, Easing, StyleSheet, type GestureResponderEvent } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { fontBody } from '../../theme/tokens';
import { QuestionImage } from './QuestionImage';
import { resolveCardImage } from '../../data/cardImages';

/**
 * 카드 한 면의 사진 여러 장(최대 5장).
 *
 * 사진 아래 점(● ○ ○)이 몇 장인지와 지금 몇 번째인지를 알려 주고, 화살표나 점을 누르면
 * 사진 줄이 옆으로 미끄러지며 바뀐다. 한 장이면 예전처럼 QuestionImage 하나만 그린다.
 *
 * 왜 손가락으로 밀어 넘기지 않나 — 학습 카드는 **좌우로 밀면 '알았음 / 다시'로 넘어간다**
 * (cards.tsx PanResponder). 사진 안에 가로 스크롤을 넣으면 사진 위에서 민 손이 카드를
 * 넘기는지 사진을 넘기는지 갈리고, 첫 장 · 마지막 장에서는 카드가 갑자기 날아간다.
 * 그래서 넘기기는 누르는 단추로만 한다. 누르기는 카드 뒤집기로 번지지 않게 막는다.
 */
export function CardImageCarousel({ values, height, alt }: { values: readonly string[]; height: number; alt: string }) {
  const { theme, fontScale: fs } = useTheme();
  const c = theme.colors;
  const [index, setIndex] = useState(0);
  const [width, setWidth] = useState(0);
  const offset = useRef(new Animated.Value(0)).current;
  const count = values.length;
  const key = values.join('\n');

  // 다른 카드로 바뀌면 첫 장부터.
  const [shownKey, setShownKey] = useState(key);
  if (shownKey !== key) {
    setShownKey(key);
    setIndex(0);
  }
  useEffect(() => {
    Animated.timing(offset, { toValue: -index * width, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [index, width, offset]);
  useEffect(() => { offset.setValue(0); }, [key, offset]);

  if (count <= 1) {
    return <QuestionImage source={resolveCardImage(values[0])} height={height} alt={alt} />;
  }

  const go = (next: number, e?: GestureResponderEvent) => {
    (e as unknown as { stopPropagation?: () => void })?.stopPropagation?.();
    setIndex(Math.max(0, Math.min(count - 1, next)));
  };

  return (
    <View accessibilityLabel={`${alt} 사진 ${count}장 중 ${index + 1}번째`} style={{ width: '100%', gap: 8 }}>
      <View style={[styles.viewport, { height }]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <Animated.View style={[styles.track, { width: width * count || '100%', transform: [{ translateX: offset }] }]}>
          {values.map((value, i) => (
            <View key={`${i}:${value}`} style={{ width: width || '100%' }} importantForAccessibility={i === index ? 'auto' : 'no-hide-descendants'}>
              <QuestionImage source={resolveCardImage(value)} height={height} alt={`${alt} ${i + 1}/${count}`} />
            </View>
          ))}
        </Animated.View>
        <Pressable accessibilityRole="button" accessibilityLabel="이전 사진" disabled={index === 0} accessibilityState={{ disabled: index === 0 }} hitSlop={8}
          onPress={(e) => go(index - 1, e)} style={[styles.nav, styles.prev, { opacity: index === 0 ? 0.25 : 1 }]}>
          <Ionicons name="chevron-back" size={18} color="#fff" />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="다음 사진" disabled={index === count - 1} accessibilityState={{ disabled: index === count - 1 }} hitSlop={8}
          onPress={(e) => go(index + 1, e)} style={[styles.nav, styles.next, { opacity: index === count - 1 ? 0.25 : 1 }]}>
          <Ionicons name="chevron-forward" size={18} color="#fff" />
        </Pressable>
        <View pointerEvents="none" style={styles.count}>
          <Text style={{ color: '#fff', fontSize: 11 * fs, fontFamily: fontBody }}>{index + 1}/{count}</Text>
        </View>
      </View>
      <View style={styles.dots} accessibilityRole="tablist">
        {values.map((_, i) => (
          <Pressable key={i} accessibilityRole="tab" accessibilityLabel={`${i + 1}번째 사진`} accessibilityState={{ selected: i === index }}
            hitSlop={6} onPress={(e) => go(i, e)}
            style={[styles.dot, i === index ? { width: 18, backgroundColor: c.primary } : { backgroundColor: c.border }]} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  viewport: { width: '100%', overflow: 'hidden', borderRadius: 12 },
  track: { flexDirection: 'row', height: '100%' },
  nav: { position: 'absolute', top: '50%', marginTop: -16, width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(15,23,42,0.55)', alignItems: 'center', justifyContent: 'center' },
  prev: { left: 8 },
  next: { right: 8 },
  count: { position: 'absolute', top: 8, right: 8, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99, backgroundColor: 'rgba(15,23,42,0.55)' },
  dots: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 99 },
});
