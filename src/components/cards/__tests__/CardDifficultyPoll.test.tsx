import React from 'react';
import { render } from '@testing-library/react-native';
import { CardDifficultyPoll } from '../CardDifficultyPoll';
import { useDifficultyPoll } from '../../../hooks/useDifficultyPoll';
import { useSrsStore } from '../../../store/srsStore';
import { initialState } from '../../../domain/srs';

jest.mock('../../../hooks/useDifficultyPoll', () => ({ useDifficultyPoll: jest.fn() }));
const poll = useDifficultyPoll as jest.MockedFunction<typeof useDifficultyPoll>;
beforeEach(() => useSrsStore.setState({ cards: {} }));

const record = (firstGrade: 'again' | 'hard' | 'good' | 'easy', lastGrade = firstGrade) =>
  useSrsStore.setState({ cards: { a: { ...initialState(1), reps: 2, firstGrade, firstReviewedAt: 1, lastGrade, lastReviewedAt: 2 } } });

it('처음 고른 난이도와 다른 학습자 분포를 보여 주며 입력 버튼이 없다', () => {
  poll.mockReturnValue({ mine: 'hard', counts: { easy: 1, normal: 2, hard: 7 }, loaded: true });
  record('again');
  const view = render(<CardDifficultyPoll cardId="a" />);
  expect(view.getByLabelText('어려워요 · 처음 선택').props.accessibilityState).toEqual({ disabled: true, selected: true });
  expect(view.getByText('10명 참여')).toBeTruthy();
  expect(view.getByLabelText('어려워요 70% · 내 선택')).toBeTruthy();
  expect(view.queryAllByRole('button')).toHaveLength(0);
});

it.each([
  ['again', 'easy', '어려워요', '쉬워요'],
  ['hard', 'easy', '보통이에요', '어려워요'],
  ['easy', 'again', '쉬워요', '보통이에요'],
  ['good', 'again', '쉬워요', '어려워요'],
] as const)('처음 등급 %s(마지막 %s)는 %s로 표시하고 바꾸지 않는다', (firstGrade, lastGrade, selected, other) => {
  poll.mockReturnValue({ mine: null, counts: null, loaded: true });
  record(firstGrade, lastGrade);
  const before = useSrsStore.getState().cards.a;
  const view = render(<CardDifficultyPoll cardId="a" />);
  expect(view.getByTestId('review-difficulty').findByProps({ testID: 'recorded-review-choice' })).toBeTruthy();
  expect(view.getByLabelText(`${selected} · 처음 선택`).props.accessibilityState).toEqual({ disabled: true, selected: true });
  expect(view.getByLabelText(other).props.accessibilityState).toEqual({ disabled: true, selected: false });
  expect(useSrsStore.getState().cards.a).toEqual(before);
});

it('쉬워요를 골랐으면 복습 카드에서 빠졌다고 알려 준다', () => {
  poll.mockReturnValue({ mine: 'easy', counts: null, loaded: true });
  record('easy');
  const view = render(<CardDifficultyPoll cardId="a" />);
  expect(view.getByTestId('first-review-choice').props.children).toBe('쉬워요를 골라 복습 카드에서 빠졌어요. 변경할 수 없어요.');
  expect(view.getByText('다른 학습자들의 난이도를 모아 보여주는 기능은 준비 중이에요.')).toBeTruthy();
});

it('여러 번 학습한 카드의 최초 기록이 없으면 마지막 선택을 대신 강조하지 않는다', () => {
  poll.mockReturnValue({ mine: null, counts: null, loaded: true });
  useSrsStore.setState({ cards: { a: { ...initialState(1), reps: 2, lastGrade: 'good', lastReviewedAt: 2 } } });
  const view = render(<CardDifficultyPoll cardId="a" />);
  expect(view.getByText('이 카드의 처음 선택 기록을 확인할 수 없어요.')).toBeTruthy();
  for (const label of ['어려워요', '보통이에요', '쉬워요']) {
    expect(view.getByLabelText(label).props.accessibilityState).toEqual({ disabled: true, selected: false });
  }
});

it('난이도 기록은 한 칸이다(처음 선택한 답변 · 체감 난이도를 따로 두지 않는다)', () => {
  poll.mockReturnValue({ mine: 'easy', counts: null, loaded: true });
  const view = render(<CardDifficultyPoll cardId="a" />);
  expect(view.getAllByRole('header').map((h) => h.props.children)).toEqual(['처음 고른 난이도']);
});

it.each([
  ['good', 1, "예전 화면에서 '알고 있어요'를 고른 기록이에요(지금의 쉬워요). 변경할 수 없어요."],
  ['again', 1, "예전 화면에서 '다음에 한번 더'를 고른 기록이에요(지금의 어려워요). 변경할 수 없어요."],
  ['again', Date.parse('2026-12-18T09:00:00+09:00'), '처음 고른 기록이에요. 변경할 수 없어요.'],
] as const)('예전 버튼으로 고른 첫 기록(%s)은 원래 고른 말을 함께 알려 준다', (firstGrade, at, note) => {
  poll.mockReturnValue({ mine: null, counts: null, loaded: true });
  useSrsStore.setState({ cards: { a: { ...initialState(1), reps: 2, firstGrade, firstReviewedAt: at, lastGrade: 'hard', lastReviewedAt: at + 1 } } });
  const view = render(<CardDifficultyPoll cardId="a" />);
  expect(view.getByTestId('first-review-choice').props.children).toBe(note);
});
