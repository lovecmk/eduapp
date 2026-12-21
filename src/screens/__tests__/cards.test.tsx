// 학습 카드 화면 — 조작 요소 구조 회귀 테스트.
//
// 과거 버그: 카드 면 전체가 '탭하여 뒤집기' Pressable(accessibilityRole="button")이고
// 그 **안에** 진짜 버튼들이 들어 있었다 — 앞면의 보기 선택·이미지 확대, 뒷면의
// 추천·저장·신고. 웹(react-native-web)은 role="button" 을 진짜 <button> 으로 그리므로
// <button> 안에 <button> 이 되어 유효하지 않은 DOM 이었고, 스크린 리더는 카드 전체를
// 이름 하나짜리 덩어리로 읽어 안쪽 버튼들이 통째로 묻혔다.
//
// 지금은 카드 면이 '역할 없는 탭 판'이다. 그래서 두 가지를 함께 고정한다.
//  1) 버튼 안에 버튼이 없다.
//  2) 그럼에도 '뒤집기'는 이름을 가진 버튼으로 여전히 닿을 수 있다 —
//     클래식 트랙은 '카드 뒤집기' 버튼이, 스와이프 트랙은 안내 줄이 그 역할을 한다.
//     (1)만 있으면 역할을 떼는 것으로 통과해 버리므로, 접근 경로까지 함께 묶어야 한다.

const mockPush = jest.fn();
const mockMark = jest.fn(() => Promise.resolve());
const mockDifficultyVote = jest.fn();
let mockRestDay = false;
let mockParams: { category?: string; focusId?: string; mode?: string } = {};
let mockAvailableCards: LearningCard[] = [];
let mockAssignedCards: LearningCard[] | null = null;
let mockAssignedReview = false;
let mockDueCards: LearningCard[] = [];
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  useNavigation: () => undefined,
  useLocalSearchParams: () => mockParams,
  // 포커스 시점의 뒤로가기 가로채기 — 이 검사와 무관하다.
  useFocusEffect: (effect: () => void) => require('react').useEffect(effect, [effect]),
}));

// 데이터 훅은 네트워크·react-query 를 끌고 온다. 화면 구조만 보므로 덱 한 장으로 고정한다.
jest.mock('../../hooks/useCards', () => ({
  useAllCards: () => ({ data: mockAvailableCards, isLoading: false, error: null, refetch: jest.fn() }),
  useMarkCard: () => ({ mutate: mockMark, mutateAsync: mockMark }),
}));
jest.mock('../../hooks/useReview', () => ({ useReview: () => ({ dueCards: mockDueCards }) }));
jest.mock('../../hooks/useDifficultyPoll', () => ({
  useDifficultyVote: () => mockDifficultyVote,
  useDifficultyPoll: () => ({ counts: null, mine: null, loaded: true }),
}));
jest.mock('../../hooks/useDailyQuota', () => ({
  useDailyQuota: () => ({ limit: mockRestDay ? 0 : 3, used: 0, remaining: mockRestDay ? 0 : 3, canLearn: !mockRestDay, isRestDay: mockRestDay, restDayName: '주말' }),
  recordNewLearned: jest.fn(),
}));
jest.mock('../../hooks/useDailyAssignment', () => ({
  DAILY_ASSIGNMENT_KEY: 'daily-assignment',
  useDailyAssignment: () => ({ assignment: { cards: (mockAssignedCards ?? [mockCard]).map(card => ({ card, kind: mockAssignedReview ? 'review' : 'new', done: false })) } }),
}));

import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { Animated } from 'react-native';
import { useDiffPollStore } from '../../store/diffPollStore';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import CardsScreen from '../../../app/(tabs)/cards';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { useAuthStore } from '../../store/authStore';
import { useAccountRestoreStore } from '../../store/accountRestoreStore';
import { getSessionEpoch } from '../../data/network/sessionEpoch';
import { useSrsStore } from '../../store/srsStore';
import { initialState } from '../../domain/srs';
import { useSettingsStore } from '../../store/settingsStore';
import { useCollectionStore } from '../../store/collectionStore';
import { nestedButtonLabels, type TreeNode } from '../../test-utils/nestedButtons';
import type { LearningCard } from '../../domain/models/LearningCard';
import type { User } from '../../domain/models/User';

// 객관식 + 이미지 카드 — 앞면에 '진짜 버튼'이 가장 많이 생기는 조합이다
// (보기 4개 + 이미지 확대).
const mockCard: LearningCard = {
  id: 'c-1',
  category: '전기 위험',
  subCategory: '배선설비',
  topic: '전기화재 기본',
  keywords: ['과전류'],
  title: '과전류 차단',
  difficulty: 'easy',
  studySeconds: 30,
  type: 'choice',
  situation: '분전반에서 탄 냄새가 난다.',
  question: '가장 먼저 할 일은?',
  imageUrl: '1-1', // 번들된 로컬 이미지 키 — QuestionImage 가 실제로 그려진다
  choices: ['차단기를 내린다', '물을 뿌린다', '그냥 둔다', '문을 닫는다'],
  answerIndex: 0,
  principle: '과전류는 도체를 발열시킨다.',
  conclusion: '먼저 전원을 끊는다.',
  hasImage: true,
  status: 'new',
  dueAt: null,
};

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const userNamed = (name: string): User => ({
  id: 'u-1',
  name,
  email: 'test@example.com',
  membership: 'basic',
  createdAt: new Date(),
  isActive: true,
  isAdmin: false,
});

/** 트랙은 로그인 이름으로 갈린다(uxTrack) — 스와이프 트랙은 '원진섭'. */
const wrap = (name: string, recovered = true) => {
  useAuthStore.setState({ user: userNamed(name) } as never);
  useAccountRestoreStore.setState({ entries: { progress: { userId: 'u-1', epoch: getSessionEpoch(), status: recovered ? 'ready' : 'loading' } } });
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ThemeProvider>
        <CardsScreen />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
};

const nested = () => nestedButtonLabels(screen.UNSAFE_root as unknown as TreeNode);

it('재설치 직후 학습 기록 복원이 끝나기 전에는 빈 SRS로 학습을 시작하지 않는다', () => {
  useSrsStore.getState().reset();
  wrap('이용재', false);
  expect(screen.getByTestId('learning-recovery-gate')).toBeTruthy();
  expect(screen.queryAllByText(mockCard.question, { exact: false })).toHaveLength(0);
  expect(useSrsStore.getState().cards).toEqual({});
});

it('주말에 단일 신규 카드로 직접 진입해도 문제를 열거나 학습 기록을 만들지 않는다', () => {
  mockRestDay = true; mockParams = { focusId: mockCard.id }; mockAvailableCards = [mockCard];
  useSrsStore.getState().reset();
  try {
    wrap('이용재');
    expect(screen.getByText('오늘은 신규 학습 쉬는 날')).toBeTruthy();
    expect(screen.queryAllByText(mockCard.question, { exact: false })).toHaveLength(0);
    expect(useSrsStore.getState().cards).toEqual({});
  } finally { mockRestDay = false; mockParams = {}; mockAvailableCards = []; }
});

it('주말 카테고리 복습에서 기존 카드는 열고 신규 카드는 제외한다', () => {
  mockRestDay = true; mockParams = { category: mockCard.category };
  const review: LearningCard = { ...mockCard, id: 'already-studied', status: 'learning', question: '기존 학습 복습 문제' };
  mockAvailableCards = [mockCard, review];
  useSrsStore.getState().reset();
  try {
    wrap('이용재');
    expect(screen.getAllByText(review.question, { exact: false }).length).toBeGreaterThan(0);
    expect(screen.queryAllByText(mockCard.question, { exact: false })).toHaveLength(0);
  } finally { mockRestDay = false; mockParams = {}; mockAvailableCards = []; }
});

it('평일에 고정한 덱도 휴무로 바뀌면 신규 카드 대신 기존 복습을 연다', () => {
  const settings = useSettingsStore.getState();
  useSettingsStore.setState({ shuffleCards: false, prioritizeWeakSpots: false });
  mockParams = { category: mockCard.category };
  const review: LearningCard = { ...mockCard, id: 'midnight-review', status: 'learning', question: '자정 이후 복습 문제' };
  mockAvailableCards = [mockCard, review];
  useSrsStore.getState().reset();
  try {
    const view = wrap('이용재');
    expect(screen.getAllByText(mockCard.question, { exact: false }).length).toBeGreaterThan(0);
    mockRestDay = true;
    view.rerender(<SafeAreaProvider initialMetrics={metrics}><ThemeProvider><CardsScreen /></ThemeProvider></SafeAreaProvider>);
    expect(screen.getAllByText(review.question, { exact: false }).length).toBeGreaterThan(0);
    expect(screen.queryAllByText(mockCard.question, { exact: false })).toHaveLength(0);
    expect(useSrsStore.getState().cards).toEqual({});
    view.unmount();
  } finally {
    mockRestDay = false; mockParams = {}; mockAvailableCards = [];
    useSettingsStore.setState({ shuffleCards: settings.shuffleCards, prioritizeWeakSpots: settings.prioritizeWeakSpots });
  }
});

it('할당 목록의 날짜 갱신이 늦어도 휴무로 바뀐 오늘 학습에서 복습을 연다', () => {
  const review: LearningCard = { ...mockCard, id: 'today-midnight-review', status: 'learning', question: '자정 이후 오늘 복습 문제' };
  mockAssignedCards = [mockCard, review];
  useSrsStore.getState().reset();
  try {
    const view = wrap('이용재');
    expect(screen.getAllByText(mockCard.question, { exact: false }).length).toBeGreaterThan(0);
    mockRestDay = true;
    view.rerender(<SafeAreaProvider initialMetrics={metrics}><ThemeProvider><CardsScreen /></ThemeProvider></SafeAreaProvider>);
    expect(screen.getAllByText(review.question, { exact: false }).length).toBeGreaterThan(0);
    expect(screen.queryAllByText(mockCard.question, { exact: false })).toHaveLength(0);
    view.unmount();
  } finally { mockRestDay = false; mockAssignedCards = null; }
});

it('같은 렌더에서 두 번 탭해도 앞면으로 돌아오고 뒷면 빈 공간도 탭할 수 있다', () => {
  const type = mockCard.type;
  mockCard.type = 'explanation';
  try {
    wrap('이용재');
    const button = screen.getByLabelText('카드 뒤집기');
    act(() => { fireEvent.press(button); fireEvent.press(button); jest.advanceTimersByTime(400); });
    expect(screen.getByTestId('learning-card-front').props.pointerEvents).toBe('auto');
    act(() => { fireEvent.press(screen.getByLabelText('카드 뒤집기')); jest.advanceTimersByTime(400); });
    const stopPropagation = jest.fn();
    fireEvent.press(screen.getByTestId('learning-card-back-tap'), { stopPropagation });
    expect(stopPropagation).toHaveBeenCalledTimes(1);
    act(() => jest.advanceTimersByTime(400));
    expect(screen.getByTestId('learning-card-front').props.pointerEvents).toBe('auto');
  } finally { mockCard.type = type; }
});

// 카드 등장 애니메이션(스프링)은 렌더가 끝난 뒤에도 계속 값을 갱신해서, 그때마다
// "not wrapped in act(...)" 경고가 쏟아진다. 이 검사는 구조만 보므로 애니메이션을
// 진행시킬 이유가 없다 — 타이머를 세워 둔 채로 첫 프레임만 본다.
beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

describe.each(['이용재', '원진섭'])('난이도 버튼 — 팝업 없이 바로 채점 (%s)', name => {
  it.each([
    { mode: 'category', status: 'learning', seeded: true, again: false },
    { mode: 'category', status: 'learning', seeded: true, again: true },
    { mode: 'due', status: 'learning', seeded: true, again: false },
    { mode: 'due', status: 'learning', seeded: true, again: true },
    { mode: 'assignment-review', status: 'new', seeded: false, again: false },
    { mode: 'focus', status: 'mastered', seeded: true, again: true },
    { mode: 'today', status: 'learning', seeded: false, again: false },
    { mode: 'focus', status: 'new', seeded: true, again: true },
    { mode: 'category', status: 'new', seeded: false, again: false },
  ] as const)('$mode / $status / seeded=$seeded / again=$again', ({ mode, status, seeded, again }) => {
    const review: LearningCard = { ...mockCard, id: 'review-no-prompt', type: 'explanation', status };
    mockAvailableCards = [review]; mockAssignedCards = [review]; mockDueCards = [review];
    mockAssignedReview = mode === 'assignment-review';
    mockParams = mode === 'category' ? { category: review.category } : mode === 'due' ? { mode: 'due' } : mode === 'focus' ? { focusId: review.id } : {};
    const previous = { ...initialState(), reps: 1, lastGrade: 'again' as const, firstGrade: 'again' as const, firstReviewedAt: Date.now() - 86400000 };
    useSrsStore.getState().reset();
    if (seeded) useSrsStore.setState({ cards: { [review.id]: previous } });
    useDiffPollStore.setState({ myVotes: { [review.id]: 'hard' } });
    let finish!: (result: { finished: boolean }) => void;
    const parallel = jest.spyOn(Animated, 'parallel').mockReturnValue({ start: cb => { finish = cb!; }, stop: jest.fn(), reset: jest.fn() });
    const view = wrap(name);
    try {
      fireEvent.press(screen.getByLabelText('카드 뒤집기'));
      act(() => jest.advanceTimersByTime(400));
      const choice = screen.getByText(again ? '어려워요' : '쉬워요');
      act(() => { fireEvent.press(choice); fireEvent.press(choice); });
      expect(screen.queryByText('이 문제, 얼마나 어려웠나요?')).toBeNull();
      expect(parallel).toHaveBeenCalledTimes(1);
      expect(mockDifficultyVote).not.toHaveBeenCalled();
      act(() => finish({ finished: true }));
      const result = useSrsStore.getState().cards[review.id];
      expect(result.reps).toBe((seeded ? 1 : 0) + 1);
      expect(result.lastGrade).toBe(again ? 'again' : 'easy');
      expect(result.firstGrade).toBe(seeded ? 'again' : again ? 'again' : 'easy');
      // 버튼이 곧 체감 난이도다 — 복습 카드도 남긴다(집계 표는 다시 던지지 않는다)
      expect(result.perceivedDifficulty).toBe(again ? 'HARD' : 'EASY');
      expect(useDiffPollStore.getState().myVotes[review.id]).toBe('hard');
    } finally {
      view.unmount(); parallel.mockRestore();
      mockParams = {}; mockAvailableCards = []; mockAssignedCards = null; mockDueCards = []; mockAssignedReview = false;
      useSrsStore.getState().reset();
    }
  });
});

describe.each(['이용재', '원진섭'])('신규 카드 난이도 버튼 (%s)', name => {
  it.each([
    ['쉬워요', 'easy', 'EASY', 'easy', true],
    ['보통이에요', 'hard', 'MEDIUM', 'normal', false],
    ['어려워요', 'again', 'HARD', 'hard', false],
  ] as const)('%s → 등급 %s · 체감 %s · 집계 %s, 복습에서 빠짐=%s', (label, grade, perceived, voteKey, leavesReview) => {
    const type = mockCard.type;
    mockCard.type = 'explanation';
    useSrsStore.getState().reset();
    mockDifficultyVote.mockClear();
    const parallel = jest.spyOn(Animated, 'parallel').mockReturnValue({ start: cb => cb?.({ finished: true }), stop: jest.fn(), reset: jest.fn() });
    const view = wrap(name);
    try {
      fireEvent.press(screen.getByLabelText('카드 뒤집기'));
      act(() => jest.advanceTimersByTime(400));
      // 뒷면 하단에 버튼 세 개 — 왼쪽부터 어려워요 · 보통이에요 · 쉬워요
      const buttons = screen.getByTestId('card-rating-buttons');
      expect([...new Set(buttons.findAllByProps({ accessibilityRole: 'button' }).map((b: { props: { accessibilityLabel?: string } }) => b.props.accessibilityLabel))]).toEqual(['어려워요', '보통이에요', '쉬워요']);
      expect(screen.queryByText('다음에 한번더')).toBeNull();
      expect(screen.queryByText('알고 있어요')).toBeNull();
      fireEvent.press(screen.getByText(label));
      expect(screen.queryByText('이 문제, 얼마나 어려웠나요?')).toBeNull();
      const result = useSrsStore.getState().cards[mockCard.id];
      expect(result.lastGrade).toBe(grade);
      expect(result.firstGrade).toBe(grade);
      expect(result.perceivedDifficulty).toBe(perceived);
      expect(mockDifficultyVote).toHaveBeenCalledTimes(1);
      expect(mockDifficultyVote).toHaveBeenCalledWith(mockCard.id, voteKey);
      // 쉬워요만 복습에서 빠진다(아주 먼 예정), 나머지는 한 달 안에 다시 복습
      expect(result.dueAt - Date.now() > 365 * 86400000).toBe(leavesReview);
    } finally {
      view.unmount(); parallel.mockRestore(); mockCard.type = type; useSrsStore.getState().reset();
    }
  });

  it.each([
    ['물을 뿌린다', 'WRONG', 1],
    ['차단기를 내린다', 'CORRECT', 0],
  ] as const)('앞면 퀴즈에서 %s → 채점과 함께 퀴즈 결과 %s 를 기록한다', (pick, quiz, wrongs) => {
    useSrsStore.getState().reset();
    const parallel = jest.spyOn(Animated, 'parallel').mockReturnValue({ start: cb => cb?.({ finished: true }), stop: jest.fn(), reset: jest.fn() });
    const view = wrap(name);
    try {
      fireEvent.press(screen.getByText(pick));
      fireEvent.press(screen.getByLabelText('카드 뒤집기'));
      act(() => jest.advanceTimersByTime(400));
      // 틀렸는데 쉬워요 — 서버 취약 점수에서 '잘못 알고 있음'으로 보는 조합이다
      fireEvent.press(screen.getByText('쉬워요'));
      const result = useSrsStore.getState().cards[mockCard.id];
      expect(result.lastGrade).toBe('easy');
      expect(result).toMatchObject({ lastQuiz: quiz, quizTries: 1, quizWrongs: wrongs });
    } finally {
      view.unmount(); parallel.mockRestore(); useSrsStore.getState().reset();
    }
  });
});

it('완료 버튼 연타와 화면 이탈 후 애니메이션 완료가 중복/늦은 판정을 만들지 않는다', () => {
  const type = mockCard.type;
  mockCard.type = 'explanation';
  useDiffPollStore.setState({ myVotes: { [mockCard.id]: 'easy' } });
  let callback!: (result: { finished: boolean }) => void;
  const parallel = jest.spyOn(Animated, 'parallel').mockReturnValue({
    start: (cb) => { callback = cb!; }, stop: jest.fn(), reset: jest.fn(),
  });
  try {
    const view = wrap('이용재');
    fireEvent.press(screen.getByLabelText('카드 뒤집기'));
    act(() => jest.advanceTimersByTime(400));
    fireEvent.press(screen.getByText('쉬워요'));
    fireEvent.press(screen.getByText('쉬워요'));
    expect(parallel).toHaveBeenCalledTimes(1);
    view.unmount();
    act(() => callback({ finished: true }));
    expect(mockMark).not.toHaveBeenCalled();
  } finally {
    parallel.mockRestore();
    mockCard.type = type;
  }
});

describe.each([
  ['클래식 트랙', '이용재'],
  ['스와이프 트랙', '원진섭'],
])('학습 카드 화면(%s) — 조작 요소 구조', (_label, name) => {
  it('카드가 실제로 그려진다(빈 화면으로 통과하는 헛검사 방지)', () => {
    wrap(name);
    // 앞면의 문제와 보기는 카드가 그려졌을 때만 존재한다.
    // (좋아요·저장·신고는 카드 뒷면에 있다.)
    expect(screen.getByText(mockCard.situation!)).toBeTruthy();
    expect(screen.getByText(mockCard.choices![0])).toBeTruthy();
  });

  it('버튼 안에 버튼이 없다', () => {
    wrap(name);
    expect(nested()).toEqual([]);
  });

  it("'뒤집기'는 이름을 가진 버튼으로 닿을 수 있다", () => {
    wrap(name);
    // 클래식은 하단 '카드 뒤집기' 버튼의 글자, 스와이프는 안내 줄의 접근성 이름.
    const byName =
      screen.queryAllByText('카드 뒤집기').length + screen.queryAllByLabelText('카드 뒤집기').length;
    expect(byName).toBeGreaterThan(0);
  });
});

describe.each(['category', 'due'] as const)('복습 페이지 이동 (%s)', mode => {
  function prepare(count: number, type: LearningCard['type'] = 'explanation') {
    const cards = Array.from({ length: count }, (_, index): LearningCard => ({
      ...mockCard, id: `review-page-${index + 1}`, question: `복습 문제 ${index + 1}`,
      type, status: 'learning', imageUrl: undefined, hasImage: false,
    }));
    mockAvailableCards = cards;
    mockDueCards = cards;
    mockParams = mode === 'category' ? { category: mockCard.category } : { mode: 'due' };
    useSrsStore.getState().reset();
    const previous = useSettingsStore.getState();
    useSettingsStore.setState({ shuffleCards: false, prioritizeWeakSpots: false });
    const view = wrap('이용재');
    return { cards, view, clean: () => {
      view.unmount();
      mockAvailableCards = []; mockDueCards = []; mockParams = {};
      useSettingsStore.setState({ shuffleCards: previous.shuffleCards, prioritizeWeakSpots: previous.prioritizeWeakSpots });
      useSrsStore.getState().reset();
    } };
  }

  it('36장 중 7번째에서 이전·다음으로 이동해도 채점하거나 목록 순서를 바꾸지 않는다', () => {
    const { clean } = prepare(36);
    const studyBefore = useCollectionStore.getState().studyTotal;
    try {
      expect(screen.getByText('1 / 36')).toBeTruthy();
      fireEvent.press(screen.getByLabelText('이전 복습 카드'));
      expect(screen.getByText('1 / 36')).toBeTruthy();
      act(() => { for (let i = 0; i < 6; i++) fireEvent.press(screen.getByLabelText('다음 복습 카드')); });
      expect(screen.getByText('7 / 36')).toBeTruthy();
      expect(screen.getByText('복습 문제 7')).toBeTruthy();
      fireEvent.press(screen.getByLabelText('이전 복습 카드'));
      expect(screen.getByText('6 / 36')).toBeTruthy();
      expect(screen.getByText('복습 문제 6')).toBeTruthy();
      act(() => { for (let i = 0; i < 40; i++) fireEvent.press(screen.getByLabelText('다음 복습 카드')); });
      expect(screen.getByText('36 / 36')).toBeTruthy();
      fireEvent.press(screen.getByLabelText('다음 복습 카드'));
      expect(screen.getByText('36 / 36')).toBeTruthy();
      expect(screen.queryByText('복습 완료!')).toBeNull();
      expect(useSrsStore.getState().cards).toEqual({});
      expect(useCollectionStore.getState().studyTotal).toBe(studyBefore);
      expect(mockDifficultyVote).not.toHaveBeenCalled();
    } finally { clean(); }
  });

  it('완료한 카드로 돌아가도 SRS와 적립이 중복되지 않고, 마지막 카드만 풀어도 나머지를 완료 처리하지 않는다', () => {
    const { cards, clean } = prepare(3);
    const studyBefore = useCollectionStore.getState().studyTotal;
    const parallel = jest.spyOn(Animated, 'parallel').mockReturnValue({ start: cb => cb?.({ finished: true }), stop: jest.fn(), reset: jest.fn() });
    const grade = (label: string) => {
      fireEvent.press(screen.getByLabelText('카드 뒤집기'));
      act(() => jest.advanceTimersByTime(400));
      fireEvent.press(screen.getByText(label));
    };
    try {
      fireEvent.press(screen.getByLabelText('다음 복습 카드'));
      act(() => {
        fireEvent.press(screen.getByLabelText('다음 복습 카드'));
        fireEvent.press(screen.getByLabelText('이전 복습 카드'));
      });
      expect(screen.getByText('2 / 3')).toBeTruthy();
      fireEvent.press(screen.getByLabelText('이전 복습 카드'));
      expect(screen.getByText('1 / 3')).toBeTruthy();
      grade('쉬워요');
      expect(screen.getByText('2 / 3')).toBeTruthy();
      fireEvent.press(screen.getByLabelText('이전 복습 카드'));
      expect(screen.getByTestId('learning-card-front').props.pointerEvents).toBe('auto');
      grade('어려워요');
      expect(useSrsStore.getState().cards[cards[0].id].reps).toBe(1);
      expect(useSrsStore.getState().cards[cards[0].id].firstGrade).toBe('easy');
      expect(useSrsStore.getState().cards[cards[0].id].lastGrade).toBe('easy');
      expect(useCollectionStore.getState().studyTotal).toBe(studyBefore + 1);
      fireEvent.press(screen.getByLabelText('다음 복습 카드'));
      expect(screen.getByText('3 / 3')).toBeTruthy();
      grade('쉬워요');
      expect(screen.getByText('2 / 3')).toBeTruthy();
      expect(screen.queryByText('복습 완료!')).toBeNull();
      expect(useSrsStore.getState().cards[cards[1].id]).toBeUndefined();
      grade('쉬워요');
      expect(screen.getByText('복습 완료!')).toBeTruthy();
      expect(useCollectionStore.getState().studyTotal).toBe(studyBefore + 3);
      expect(mockDifficultyVote).not.toHaveBeenCalled();
    } finally { parallel.mockRestore(); clean(); }
  });

  it('카드 완료 애니메이션 중에는 페이지 이동을 잠그고 완료 후에는 다시 이동할 수 있다', () => {
    const { clean } = prepare(3);
    let complete!: (value: { finished: boolean }) => void;
    const parallel = jest.spyOn(Animated, 'parallel').mockReturnValue({ start: cb => { complete = cb!; }, stop: jest.fn(), reset: jest.fn() });
    try {
      fireEvent.press(screen.getByLabelText('카드 뒤집기'));
      act(() => jest.advanceTimersByTime(400));
      fireEvent.press(screen.getByText('쉬워요'));
      fireEvent.press(screen.getByLabelText('다음 복습 카드'));
      expect(screen.getByText('1 / 3')).toBeTruthy();
      act(() => complete({ finished: true }));
      expect(screen.getByText('2 / 3')).toBeTruthy();
      fireEvent.press(screen.getByLabelText('이전 복습 카드'));
      expect(screen.getByText('1 / 3')).toBeTruthy();
    } finally { parallel.mockRestore(); clean(); }
  });

  it('정답을 확인한 퀴즈도 이동 후에는 앞면과 미선택 상태로 돌아온다', () => {
    const { clean } = prepare(2, 'choice');
    try {
      fireEvent.press(screen.getByText('차단기를 내린다'));
      expect(screen.getByText('정답이에요! 🎉')).toBeTruthy();
      fireEvent.press(screen.getByLabelText('다음 복습 카드'));
      expect(screen.queryByText('정답이에요! 🎉')).toBeNull();
      fireEvent.press(screen.getByLabelText('이전 복습 카드'));
      expect(screen.getByTestId('learning-card-front').props.pointerEvents).toBe('auto');
      expect(screen.queryByText('정답이에요! 🎉')).toBeNull();
      fireEvent.press(screen.getByText('차단기를 내린다'));
      expect(screen.getByText('정답이에요! 🎉')).toBeTruthy();
      expect(useSrsStore.getState().cards).toEqual({});
    } finally { clean(); }
  });
});

it.each([{}, { focusId: mockCard.id }])('오늘 학습·단일 카드에서는 복습 페이지 화살표를 표시하지 않는다(%j)', params => {
  mockParams = params;
  mockAvailableCards = [mockCard];
  useSrsStore.getState().reset();
  const view = wrap('이용재');
  try {
    expect(screen.queryByLabelText('이전 복습 카드')).toBeNull();
    expect(screen.queryByLabelText('다음 복습 카드')).toBeNull();
  } finally { view.unmount(); mockParams = {}; mockAvailableCards = []; }
});

it.each(['choice', 'explanation'] as const)('앞면 %s도 아래 내용이 남으면 더 있어요 안내를 표시하고 끝에서는 숨긴다', type => {
  const originalType = mockCard.type;
  mockCard.type = type;
  useSrsStore.getState().reset();
  const view = wrap('이용재');
  try {
    const scroll = screen.getByTestId(type === 'choice' ? 'learning-card-quiz-scroll' : 'learning-card-front-scroll');
    const front = within(screen.getByTestId('learning-card-front'));
    expect(front.queryByText('더 있어요 👇')).toBeNull();
    fireEvent(scroll, 'contentSizeChange', 300, 900);
    fireEvent(scroll, 'layout', { nativeEvent: { layout: { height: 400 } } });
    expect(front.getByText('더 있어요 👇')).toBeTruthy();
    fireEvent.scroll(scroll, { nativeEvent: { contentOffset: { y: 500 }, layoutMeasurement: { height: 400 }, contentSize: { height: 900 } } });
    expect(front.queryByText('더 있어요 👇')).toBeNull();
    fireEvent.scroll(scroll, { nativeEvent: { contentOffset: { y: 0 }, layoutMeasurement: { height: 400 }, contentSize: { height: 900 } } });
    expect(front.getByText('더 있어요 👇')).toBeTruthy();
    fireEvent(scroll, 'contentSizeChange', 300, 300);
    expect(front.queryByText('더 있어요 👇')).toBeNull();
  } finally { view.unmount(); mockCard.type = originalType; }
});
