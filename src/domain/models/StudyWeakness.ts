// 중분류별 개인 취약도 — 통계 화면 '취약분야'.
// 점수(0~100)는 학습한 카드 한 장당 (어려워요 1 · 보통이에요 0.5 · 쉬워요였지만 잊은 적 있음 0.25)의 평균이다.

/**
 * 판정 등급.
 * weak=취약 · watch=주의 · shared=모두 어려워하는 분야(개인 약점이 아니라 콘텐츠가 어려움)
 * ok=양호 · few=학습 카드가 적어(3장 미만) 판단 보류.
 */
export type WeaknessLevel = 'weak' | 'watch' | 'shared' | 'ok' | 'few';

export const WEAKNESS_LEVELS: readonly WeaknessLevel[] = ['weak', 'watch', 'shared', 'ok', 'few'];

/** 마지막으로 고른 난이도. 빈 문자열 = 기록 없음. */
export type WeaknessRating = 'HARD' | 'NORMAL' | 'EASY' | '';

export interface WeaknessSub {
  /** 소분류 이름 */
  name: string;
  learned: number;
  hard: number;
  normal: number;
  lapses: number;
  /** 0~100 */
  score: number;
}

export interface WeaknessCard {
  cardId: string;
  title: string;
  sub: string;
  rating: WeaknessRating;
  reps: number;
  lapses: number;
  lastReviewedAt?: string;
}

export interface WeaknessArea {
  categoryCd: string;
  /** 중분류 이름 */
  category: string;
  /** 대분류 이름 */
  group: string;
  learned: number;
  available: number;
  hard: number;
  normal: number;
  easy: number;
  reps: number;
  lapses: number;
  lapseRate: number;
  peerRate: number;
  gap: number;
  /** 0~100, 클수록 취약 */
  score: number;
  level: WeaknessLevel;
  subs: WeaknessSub[];
  cards: WeaknessCard[];
}

export interface StudyWeakness {
  /** false = 이 서버에 취약분야 API 가 아직 없다(404/405/501). 오류가 아니라 '준비 전'으로 보여 준다. */
  supported: boolean;
  /** 난이도를 고른 학습 카드 수 */
  learned: number;
  /** 다른 학습자 비교값을 쓸 수 있는지(false 면 화면에서 남 이야기를 하지 않는다) */
  peerAvailable: boolean;
  /** 서버가 취약한 순(weak → watch → shared → ok → few)으로 정렬해 준다. */
  areas: WeaknessArea[];
}

export const UNSUPPORTED_WEAKNESS: StudyWeakness = Object.freeze({
  supported: false,
  learned: 0,
  peerAvailable: false,
  areas: [],
}) as StudyWeakness;
