import React from 'react';
import { View, Text } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { fontBody, fontDisplay } from '../../theme/tokens';
import type { LearningCard } from '../../domain/models/LearningCard';
import { CARD_CHOICE_TEXT_SIZE, CARD_CHOICE_LINE_HEIGHT, cardChoiceLabel } from './cardPresentation';
import { arrangeQuiz } from '../../constants/arrangeQuestion';

/** 상세·채점 불가 카드에서도 서버의 보기를 읽을 수 있게 표시한다. */
export function CardChoices({ card }: { card: LearningCard }) {
  const { theme, fontScale: fs } = useTheme();
  const c = theme.colors;
  if (card.type === 'ox' || !card.choices?.length) return null;
  if (card.type === 'order' || card.type === 'match') {
    // 순서·짝 보기는 정답 그대로 온다 — 풀이 화면과 같은 섞인 순서로만 보여 준다(정답은 뒷면).
    const quiz = arrangeQuiz(card);
    if (!quiz || quiz.kind === 'multiple') return null;
    // 짝맞추기는 왼쪽 · 오른쪽(섞임)을 나눠 적는다 — 한 줄에 나란히 두면 그 줄이 정답 짝처럼 읽힌다.
    const rows = quiz.kind === 'ordering' ? quiz.options.map((o) => o.text)
      : [...quiz.left.map((l) => `왼쪽 · ${l.text}`), ...quiz.right.map((r) => `오른쪽 · ${r.text}`)];
    return (
      <View accessibilityLabel={quiz.kind === 'ordering' ? '순서를 맞출 보기' : '짝을 지을 보기'} style={{ gap: 10 }}>
        {rows.map((text, index) => (
          <View key={index} style={{ borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, paddingVertical: 13, paddingHorizontal: 14 }}>
            <Text style={{ color: c.textPrimary, fontSize: CARD_CHOICE_TEXT_SIZE * fs, lineHeight: CARD_CHOICE_LINE_HEIGHT * fs, fontFamily: fontBody }}>{text}</Text>
          </View>
        ))}
      </View>
    );
  }
  return (
    <View accessibilityLabel="보기" style={{ gap: 10 }}>
      {card.choices.map((choice, index) => (
        <View key={index} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, paddingVertical: 13, paddingHorizontal: 14 }}>
          <Text style={{ color: c.primary, fontSize: CARD_CHOICE_TEXT_SIZE * fs, lineHeight: CARD_CHOICE_LINE_HEIGHT * fs, fontFamily: fontDisplay }}>{cardChoiceLabel(card.format, index)}</Text>
          <Text style={{ flex: 1, color: c.textPrimary, fontSize: CARD_CHOICE_TEXT_SIZE * fs, lineHeight: CARD_CHOICE_LINE_HEIGHT * fs, fontFamily: fontBody }}>{choice}</Text>
        </View>
      ))}
    </View>
  );
}
