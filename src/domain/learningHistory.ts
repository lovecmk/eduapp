import type { SrsCardState } from './srs';
import { FIRST_REVIEW_DAYS } from '../constants/learning';

const DAY = 86_400_000;
const KST = 9 * 3_600_000;
const kstMidnight = (t: number) => Math.floor((t + KST) / DAY) * DAY - KST;
/** 이보다 먼 예정은 '복습 완료'(이해했어요 — 서버도 다시 내지 않는다). */
export const REVIEW_DONE_AFTER = 3650 * DAY;

/**
 * 학습이력 한 줄 — 하루3분ON 학습운영 요구사항 v1.1 §4 'MY › 학습이력'.
 * 처음 학습한 날, 복습 횟수(첫 학습 뒤 다시 본 횟수), 마지막 학습 시각, 다음 복습 예정.
 */
export interface LearningHistoryRow {
  cardId: string;
  title: string;
  firstStudiedAt: number | null;
  reviewCount: number;
  lastStudiedAt: number | null;
  nextReviewAt: number | null;
}

/** `YYYY-M-D`(월 0부터, KST) → 그날 KST 자정의 epoch ms. 형식이 다르면 null. */
export function dayKeyToTime(key: string): number | null {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(key);
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]), Number(m[3])) - 9 * 3_600_000;
}

/**
 * 학습 상태 · 날짜별 기록을 카드별 이력으로 모은다. 최근에 학습한 카드가 위로 온다.
 * 처음 학습한 날은 기기에 남은 첫 평가 시각을 쓰고, 없으면 날짜별 기록에서 가장 이른 날을 쓴다.
 */
export function buildLearningHistory(
  cards: Record<string, SrsCardState>,
  history: Record<string, string[]>,
  titleOf: (id: string) => string | undefined,
  missingTitle = '카드 정보를 불러오는 중',
): LearningHistoryRow[] {
  const firstDay = new Map<string, number>();
  for (const [day, ids] of Object.entries(history)) {
    const t = dayKeyToTime(day);
    if (t === null) continue;
    for (const id of ids) {
      const prev = firstDay.get(id);
      if (prev === undefined || t < prev) firstDay.set(id, t);
    }
  }
  const ids = new Set([...Object.keys(cards).filter(id => (cards[id]?.reps ?? 0) > 0), ...firstDay.keys()]);
  const rows: LearningHistoryRow[] = [];
  for (const id of ids) {
    const s = cards[id];
    const reps = s?.reps ?? 0;
    const first = s?.firstReviewedAt ?? firstDay.get(id) ?? s?.lastReviewedAt ?? null;
    rows.push({
      cardId: id,
      title: titleOf(id) ?? missingTitle,
      firstStudiedAt: first,
      reviewCount: Math.max(0, reps - 1),
      lastStudiedAt: s?.lastReviewedAt ?? first,
      nextReviewAt: nextReview(s, reps, first),
    });
  }
  return rows.sort((a, b) => (b.lastStudiedAt ?? 0) - (a.lastStudiedAt ?? 0) || a.cardId.localeCompare(b.cardId));
}

/**
 * 다음 복습 예정. 처음 한 번 배운 카드는 첫 학습일로부터 5일 전에는 나오지 않는다(서버 reviewDueAt 과 같은 바닥) —
 * 옛 기기 상태의 1 · 3일 예정을 그대로 보여 주면 서버가 내지 않는 날짜를 약속하게 된다.
 */
function nextReview(s: SrsCardState | undefined, reps: number, first: number | null): number | null {
  if (!s || reps <= 0 || s.dueAt <= 0) return null;
  if (s.dueAt - Date.now() > REVIEW_DONE_AFTER) return s.dueAt;
  const at = reps === 1 ? s.lastReviewedAt ?? first : null;
  return at === null ? s.dueAt : Math.max(s.dueAt, kstMidnight(at) + FIRST_REVIEW_DAYS * DAY);
}
