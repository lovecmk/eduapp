import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useTheme } from '../../theme/ThemeProvider';
import { fontDisplay, fontBody, fontMono } from '../../theme/tokens';
import { CARD_RATINGS, legacyChoiceLabel, ratingOf, ratingOfGrade, type CardRating } from '../../domain/cardRating';
import { useDifficultyPoll } from '../../hooks/useDifficultyPoll';
import { firstDecision, useSrsStore } from '../../store/srsStore';
import { SectionTitle } from '../ui/SectionTitle';

/** 기록 표시 순서 — 학습 화면의 버튼과 같다(왼쪽부터 어려워요 · 보통이에요 · 쉬워요). */
const COLORS: Record<CardRating, string> = { hard: '#FF3B30', normal: '#FF9500', easy: '#34C759' };

/**
 * 복습 상세의 학습 기록 — 처음 학습 때 고른 난이도(쉬워요 · 보통이에요 · 어려워요)와, 서버가 모은
 * 다른 학습자들의 분포. 난이도 버튼이 곧 채점이라 '처음 선택한 답변'과 '체감 난이도'를 한 칸으로 합쳤다.
 * 학습 중 선택한 값은 여기서 변경하지 않는다.
 */
export function CardDifficultyPoll({ cardId }: { cardId: string }) {
  const { theme, fontScale: fs } = useTheme();
  const c = theme.colors;
  /**
   * 다른 사람의 분포는 **서버에서만** 온다(`/cards/:id/difficulty`). 서버가 열리기 전에는
   * counts 가 null 이라 분포를 그리지 않는다(지어낸 분포를 보여 주지 않는다).
   */
  const { counts: crowd, mine: myVote } = useDifficultyPoll(cardId);
  const first = firstDecision(useSrsStore(s => s.cards[cardId]));
  const picked = ratingOfGrade(first?.grade);
  const legacy = legacyChoiceLabel(first?.grade, first?.at);
  const showCrowd = crowd !== null;
  const counts = crowd ?? { easy: 0, normal: 0, hard: 0 };
  const total = counts.easy + counts.normal + counts.hard;
  const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
  const noteColor = picked ? COLORS[picked] : c.textSecondary;

  return (
    <View testID="review-difficulty" style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      <View testID="recorded-review-choice">
        <SectionTitle icon="podium" color={c.primary} title="처음 고른 난이도"
          caption={first ? '처음 학습 때 고른 난이도' : undefined} />
        <View style={styles.options}>
          {CARD_RATINGS.map(option => {
            const active = picked === option.key;
            const color = COLORS[option.key];
            return (
              <View key={option.key} accessible accessibilityRole="text" pointerEvents="none"
                accessibilityLabel={`${option.label}${active ? ' · 처음 선택' : ''}`}
                accessibilityState={{ disabled: true, selected: active }}
                style={[styles.recordedOpt, { backgroundColor: active ? color + '1A' : c.surfaceAlt, borderColor: active ? color : c.border }]}>
                <Ionicons name={option.icon} size={16} color={active ? color : c.textSecondary} />
                <Text numberOfLines={1} style={{ maxWidth: '100%', color: active ? color : c.textSecondary, fontSize: Math.min(12 * fs, 14), lineHeight: Math.min(19 * fs, 20), fontFamily: fontDisplay, textAlign: 'center' }}>{option.label}</Text>
              </View>
            );
          })}
        </View>
        <View style={[styles.note, { backgroundColor: noteColor + '12' }]}>
          <Ionicons name={first ? 'lock-closed' : 'information-circle-outline'} size={12} color={noteColor} />
          <Text testID="first-review-choice" style={{ color: c.textSecondary, fontSize: 11 * fs, lineHeight: 17 * fs, fontFamily: fontBody, flexShrink: 1 }}>
            {!first ? '이 카드의 처음 선택 기록을 확인할 수 없어요.'
              : legacy && picked ? `예전 화면에서 '${legacy}'를 고른 기록이에요(지금의 ${ratingOf(picked).label}). 변경할 수 없어요.`
              : picked === 'easy' ? '쉬워요를 골라 복습 카드에서 빠졌어요. 변경할 수 없어요.'
              : '처음 고른 기록이에요. 변경할 수 없어요.'}
          </Text>
        </View>
      </View>

      {/* 다른 학습자들의 분포(내가 고른 뒤에만) — 모을 곳이 없는 동안은 안내만 */}
      {myVote && !showCrowd && (
        <Text style={{ color: c.textSecondary, fontSize: 11.5 * fs, lineHeight: 17 * fs, fontFamily: fontBody, marginTop: 12 }}>
          다른 학습자들의 난이도를 모아 보여주는 기능은 준비 중이에요.
        </Text>
      )}
      {myVote && showCrowd && (
        <Animated.View testID="difficulty-crowd" entering={FadeIn.duration(300)} style={{ marginTop: 14, gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Ionicons name="people" size={12} color={c.textSecondary} />
            <Text style={{ color: c.textSecondary, fontSize: 11 * fs, fontFamily: fontBody }}>{total.toLocaleString()}명 참여</Text>
          </View>
          {CARD_RATINGS.map((o) => {
            const p = pct(counts[o.vote]);
            const mine = myVote === o.vote;
            const color = COLORS[o.key];
            return (
              <View key={o.key} accessible accessibilityLabel={`${o.label} ${p}%${mine ? ' · 내 선택' : ''}`} style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ color: mine ? color : c.textSecondary, fontSize: 11.5 * fs, fontFamily: mine ? fontDisplay : fontBody }}>
                    {o.label}{mine ? ' · 내 선택' : ''}
                  </Text>
                  <Text style={{ color: mine ? color : c.textSecondary, fontSize: 11 * fs, fontFamily: fontMono }}>{p}%</Text>
                </View>
                <View style={{ height: 7, backgroundColor: c.surfaceAlt, borderRadius: 4, overflow: 'hidden' }}>
                  <View style={{ width: `${p}%`, height: '100%', backgroundColor: color, borderRadius: 4, opacity: mine ? 1 : 0.55 }} />
                </View>
              </View>
            );
          })}
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 14 },
  options: { flexDirection: 'row', gap: 8 },
  // 아이콘 위 · 글자 아래 — 320px · 가장 큰 글씨에서도 '보통이에요'가 테두리를 넘지 않게
  recordedOpt: { flex: 1, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 52, paddingHorizontal: 4, paddingVertical: 6, borderRadius: 12, borderWidth: 1.5 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7 },
});
