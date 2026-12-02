import React, { useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet, type GestureResponderEvent } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { fontBody, fontCute, fontDisplay } from '../../theme/tokens';
import type { LearningCard } from '../../domain/models/LearningCard';
import { arrangeQuiz } from '../../constants/arrangeQuestion';
import { gradeQuiz, initialQuizState, quizReducer, responseIsComplete, type QuizAction } from '../../features/quiz-examples/quiz';
import { CARD_CHOICE_LINE_HEIGHT, CARD_CHOICE_TEXT_SIZE } from './cardPresentation';

const stop = (e?: GestureResponderEvent) => (e as unknown as { stopPropagation?: () => void })?.stopPropagation?.();

/**
 * 순서맞추기형 · 짝맞추기형 앞면 풀이.
 *
 * 섞인 보기를 순서대로 누르거나(다시 누르면 취소), 왼쪽을 고른 뒤 오른쪽을 눌러 짝을 짓는다.
 * 다 고르면 '정답 확인'으로 한 번에 채점한다 — 부분 점수는 없다(quiz.ts gradeQuiz).
 * 채점 결과는 onResult 로 알리고(햅틱 · 뒤집기 허용), 복습 일정은 OX · 객관식과 똑같이
 * 학습자가 뒷면을 본 뒤 고르는 '알았음 / 다시'가 정한다.
 * 카드가 바뀌면 부르는 쪽이 key 로 새로 그린다.
 */
export function ArrangeQuiz({ card, revealed, onResult }: { card: LearningCard; revealed: boolean; onResult: (correct: boolean) => void }) {
  const { theme, fontScale: fs } = useTheme();
  const c = theme.colors;
  const quiz = useMemo(() => arrangeQuiz(card), [card]);
  const [state, setState] = useState(() => (quiz ? initialQuizState(quiz) : null));
  if (!quiz || !state) return null;

  const act = (action: QuizAction, e?: GestureResponderEvent) => {
    stop(e);
    if (revealed) return;
    setState((current) => (current ? quizReducer(quiz, current, action) : current));
  };
  const complete = responseIsComplete(quiz, state.response);
  const result = revealed && state.submitted ? gradeQuiz(quiz, state.response) : null;
  const submit = (e?: GestureResponderEvent) => {
    stop(e);
    if (revealed || !complete) return;
    setState({ ...state, submitted: true });
    onResult(gradeQuiz(quiz, state.response) === 'correct');
  };

  const tone = (selected: boolean, ok?: boolean) => {
    if (result && ok !== undefined) return { borderColor: ok ? c.success : c.error, backgroundColor: (ok ? c.success : c.error) + '14' };
    return { borderColor: selected ? c.primary : c.border, backgroundColor: selected ? c.primary + '12' : c.surface };
  };
  const itemText = { color: c.textPrimary, fontSize: CARD_CHOICE_TEXT_SIZE * fs, lineHeight: CARD_CHOICE_LINE_HEIGHT * fs, fontFamily: fontCute, flex: 1 };

  let body: React.ReactNode;
  if (quiz.kind === 'ordering') {
    const picked = state.response.ids;
    body = (
      <View style={styles.list} accessibilityLabel="순서 보기">
        {quiz.options.map((o) => {
          const at = picked.indexOf(o.id);
          const ok = at >= 0 ? quiz.correctOrder[at] === o.id : undefined;
          return (
            <Pressable key={o.id} accessibilityRole="button" disabled={revealed}
              accessibilityLabel={at >= 0 ? `${at + 1}번째로 고름: ${o.text}` : o.text}
              accessibilityState={{ selected: at >= 0, disabled: revealed }}
              onPress={(e) => act({ type: 'toggle', id: o.id }, e)} style={[styles.item, tone(at >= 0, ok)]}>
              <View style={[styles.badge, { backgroundColor: at >= 0 ? c.primary : c.border }]}>
                <Text style={{ color: '#fff', fontSize: 12 * fs, fontFamily: fontDisplay }}>{at >= 0 ? at + 1 : ''}</Text>
              </View>
              <Text style={itemText}>{o.text}</Text>
            </Pressable>
          );
        })}
      </View>
    );
  } else if (quiz.kind === 'matching') {
    const pairOf = (left: string) => state.response.pairs.find((p) => p[0] === left)?.[1];
    const rightText = (id?: string) => (quiz.right.find((r) => r.id === id)?.text ?? '');
    body = (
      <View style={styles.matching}>
        <View style={styles.column} accessibilityLabel="왼쪽 항목">
          {quiz.left.map((l) => {
            const paired = pairOf(l.id);
            const ok = paired ? quiz.correctPairs.some(([a, b]) => a === l.id && b === paired) : undefined;
            return (
              <Pressable key={l.id} accessibilityRole="button" disabled={revealed}
                accessibilityLabel={paired ? `${l.text}, ${rightText(paired)}와 연결됨` : l.text}
                accessibilityState={{ selected: state.activeLeft === l.id, disabled: revealed }}
                onPress={(e) => act({ type: 'left', id: l.id }, e)}
                style={[styles.item, styles.matchItem, tone(state.activeLeft === l.id && !revealed, result ? ok ?? false : undefined)]}>
                <Text style={itemText}>{l.text}</Text>
                {paired ? <Text style={{ color: c.primary, fontSize: 12 * fs, fontFamily: fontBody }}>→ {rightText(paired)}</Text> : null}
              </Pressable>
            );
          })}
        </View>
        <View style={styles.column} accessibilityLabel="오른쪽 항목">
          {quiz.right.map((r) => {
            const used = state.response.pairs.some((p) => p[1] === r.id);
            return (
              <Pressable key={r.id} accessibilityRole="button" disabled={revealed || !state.activeLeft}
                accessibilityLabel={r.text} accessibilityState={{ selected: used, disabled: revealed }}
                onPress={(e) => act({ type: 'pair', id: r.id }, e)}
                style={[styles.item, styles.matchItem, tone(false), { opacity: used && !revealed ? 0.55 : 1 }]}>
                <Text style={itemText}>{r.text}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }

  return (
    <View testID="arrange-quiz" style={{ width: '100%', gap: 12 }}>
      <Text style={{ color: c.textSecondary, fontSize: 13 * fs, fontFamily: fontBody }}>
        {quiz.kind === 'ordering' ? '보기를 순서대로 눌러 주세요. 다시 누르면 취소돼요.' : '왼쪽 항목을 고른 뒤 알맞은 오른쪽 짝을 눌러 주세요.'}
      </Text>
      {body}
      {!revealed ? (
        <Pressable accessibilityRole="button" accessibilityLabel="정답 확인" disabled={!complete} accessibilityState={{ disabled: !complete }}
          onPress={submit} style={[styles.submit, { backgroundColor: c.primary, opacity: complete ? 1 : 0.45 }]}>
          <Text style={{ color: '#fff', fontSize: 15 * fs, fontFamily: fontDisplay }}>정답 확인</Text>
        </Pressable>
      ) : (
        <View accessibilityLiveRegion="polite" style={{ alignItems: 'center', gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name={result === 'correct' ? 'happy' : 'sad'} size={20} color={result === 'correct' ? c.success : c.error} />
            <Text style={{ color: result === 'correct' ? c.success : c.error, fontSize: 15 * fs, fontFamily: fontDisplay }}>
              {result === 'correct' ? '정답이에요! 🎉' : '아쉬워요 — 정답은 뒷면에서 확인하세요'}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Ionicons name="hand-left-outline" size={13} color={c.textSecondary} />
            <Text style={{ color: c.textSecondary, fontSize: 12 * fs, fontFamily: fontBody }}>카드를 탭하면 해설을 볼 수 있어요</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, borderWidth: 1.5, paddingVertical: 12, paddingHorizontal: 14, minHeight: 48 },
  matchItem: { flexDirection: 'column', alignItems: 'flex-start', gap: 4 },
  badge: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  matching: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  column: { flex: 1, minWidth: 0, gap: 10 },
  submit: { minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', padding: 12 },
});
