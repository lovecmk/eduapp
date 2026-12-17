/**
 * 학습카드 뒷면의 난이도 버튼 — 상 · 중 · 하를 쉬운 말로 고르게 하고, 그 선택이 곧 채점이다.
 *
 * 예전에는 뒷면에서 '다음에 한번더 / 알고 있어요'를 고른 뒤 넘기기 직전에 체감 난이도 팝업을 한 번 더 띄웠다.
 * 이제 버튼 세 개가 둘을 대신한다.
 *  · 쉬워요(하)     → easy  : 복습에서 뺀다(개인 복습 정책이 아는 등급을 '복습 완료'로 둔다).
 *  · 보통이에요(중) → hard  : 며칠 뒤 다시 복습한다.
 *  · 어려워요(상)   → again : 며칠 뒤 다시 복습하고, 자주 어려워하면 더 빨리 만난다.
 * 체감 난이도(EASY · MEDIUM · HARD)와 난이도 집계 표(easy · normal · hard)도 같은 선택에서 나온다.
 */
import type { Ionicons } from '@expo/vector-icons';
import type { DiffVote } from './models/DifficultyPoll';
import type { Grade } from './srs';

export type CardRating = 'easy' | 'normal' | 'hard';

export interface CardRatingMeta {
  key: CardRating;
  /** 버튼 글자 */
  label: string;
  /** 스크린 리더가 덧붙여 읽는 결과 안내 */
  hint: string;
  /** 문제 난이도 표기(상 · 중 · 하) */
  level: '상' | '중' | '하';
  grade: Grade;
  perceived: 'EASY' | 'MEDIUM' | 'HARD';
  vote: DiffVote;
  icon: keyof typeof Ionicons.glyphMap;
  /** 테마 색 이름 */
  color: 'success' | 'warning' | 'error';
}

/** 화면 왼쪽부터의 순서(오른쪽 = 쉬움 — 스와이프 트랙의 오른쪽 넘김과 같다) */
export const CARD_RATINGS: readonly CardRatingMeta[] = [
  { key: 'hard', label: '어려워요', hint: '며칠 뒤 복습 카드로 다시 나와요', level: '상', grade: 'again', perceived: 'HARD', vote: 'hard', icon: 'refresh-circle', color: 'error' },
  { key: 'normal', label: '보통이에요', hint: '며칠 뒤 복습 카드로 한 번 더 나와요', level: '중', grade: 'hard', perceived: 'MEDIUM', vote: 'normal', icon: 'remove-circle', color: 'warning' },
  { key: 'easy', label: '쉬워요', hint: '복습 카드에서 빠져요', level: '하', grade: 'easy', perceived: 'EASY', vote: 'easy', icon: 'checkmark-circle', color: 'success' },
];

export function ratingOf(key: CardRating): CardRatingMeta {
  return CARD_RATINGS.find((r) => r.key === key)!;
}

/**
 * 저장된 등급 → 버튼. 옛 기록도 읽는다 — 'good'(알고 있어요)은 복습에서 빠졌으므로 쉬워요로 본다.
 */
export function ratingOfGrade(grade: Grade | null | undefined): CardRating | null {
  switch (grade) {
    case 'easy':
    case 'good':
      return 'easy';
    case 'hard':
      return 'normal';
    case 'again':
      return 'hard';
    default:
      return null;
  }
}
