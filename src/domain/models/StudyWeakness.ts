// 중분류별 개인 취약도 — 통계 화면 '취약분야'.
// 점수(0~100)는 학습한 카드 한 장당 '앞면 퀴즈 결과 × 뒷면 자기평가'의 평균이다(서버 service/weakness.go).
//            어려워요  보통이에요  쉬워요
//   오답        1        0.85      0.7
//   정답       0.6       0.3        0
// 퀴즈가 없는 카드 · 예전 기록은 자기평가만(어려워요 1 · 보통이에요 0.5 · 쉬워요였지만 잊은 적 있음 0.25).
// 분야는 점수 하나로 판정한다 — 잊은 횟수는 카드 한 장에만 보여 준다.

/**
 * 판정 등급.
 * weak=취약(점수 50 이상) · watch=주의(25 이상) · ok=양호 · few=학습 카드가 적어(3장 미만) 판단 보류.
 * shared(모두 어려워하는 분야)는 또래 비교를 그만둔 지금 서버가 보내지 않는다 — 예전 서버 응답만 읽는다.
 */
export type WeaknessLevel = 'weak' | 'watch' | 'shared' | 'ok' | 'few';

export const WEAKNESS_LEVELS: readonly WeaknessLevel[] = ['weak', 'watch', 'shared', 'ok', 'few'];

/** 마지막으로 고른 난이도. 빈 문자열 = 기록 없음. */
export type WeaknessRating = 'HARD' | 'NORMAL' | 'EASY' | '';

/** 마지막 앞면 퀴즈 결과. 빈 문자열 = 퀴즈가 없거나 기록 없음. */
export type WeaknessQuiz = 'CORRECT' | 'WRONG' | '';

export interface WeaknessSub {
  /** 소분류 이름 */
  name: string;
  learned: number;
  hard: number;
  normal: number;
  /** 마지막 퀴즈를 틀린 카드 수 */
  quizWrong: number;
  lapses: number;
  /** 0~100 */
  score: number;
}

export interface WeaknessCard {
  cardId: string;
  title: string;
  sub: string;
  rating: WeaknessRating;
  quiz: WeaknessQuiz;
  reps: number;
  /** 이 카드를 잊은(어려워요를 고른) 횟수 */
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
  /** 마지막 퀴즈를 맞힌 · 틀린 카드 수(퀴즈 기록이 없는 카드는 세지 않는다) */
  quizCorrect: number;
  quizWrong: number;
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
