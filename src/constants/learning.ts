// Standard allocation is three new cards plus at most two due reviews.
// Keep legacy settings defaults aligned with domain.DefaultDailyMin/MaxCards.
// Offline study reuses only the validated server deck for the same day.

/** Legacy settings default. */
export const DAILY_MIN_CARDS = 3;

/** Legacy settings default and combined daily ceiling. */
export const DAILY_MAX_CARDS = 5;

/** Standard daily allocation: three new cards, up to two due reviews. */
export const DAILY_NEW_CARDS = 3;
export const DAILY_REVIEW_CARDS = 2;
/** 첫 복습 — 처음 학습한 날로부터 5일(하루3분ON 학습운영 요구사항 v1.1 §3, 서버 service.FirstReviewDays). */
export const FIRST_REVIEW_DAYS = 5;
/** 다시 헷갈린 카드의 반복 복습 간격. */
export const REVIEW_INTERVAL_DAYS = 3;
