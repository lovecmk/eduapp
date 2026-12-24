import type { SrsCardState } from './srs';
import { FIRST_REVIEW_DAYS } from '../constants/learning';

const DAY = 86_400_000;
const KST = 9 * 3_600_000;
const kstMidnight = (t: number) => Math.floor((t + KST) / DAY) * DAY - KST;
/** 이보다 먼 예정은 '복습 완료'(쉬워요 · 옛 알고 있어요 — 서버도 다시 내지 않는다). */
export const REVIEW_DONE_AFTER = 3650 * DAY;

/**
 * 학습이력 한 줄 — 하루3분ON 학습운영 요구사항 v1.1 §2 '수강신청 탭 › 학습이력(개별 카드 최초 학습 및 복습 이력)'.
 * 처음 학습한 날, 복습 횟수(첫 학습 뒤 다시 본 횟수), 마지막 학습 시각, 다음 복습 예정, 날짜별 학습 기록.
 */
export interface LearningHistoryRow {
  cardId: string;
  title: string;
  firstStudiedAt: number | null;
  reviewCount: number;
  lastStudiedAt: number | null;
  nextReviewAt: number | null;
  /** 이 카드를 학습한 날(KST 자정, 오래된 순). 첫째 날이 처음 학습, 나머지가 복습한 날이다. */
  studyDays: number[];
}

/** 이력 화면의 묶음 — 전체, 복습할 때가 된 카드, 더 복습하지 않는 카드(쉬워요 — 학습 완료). */
export type HistoryFilter = 'all' | 'due' | 'done';

export function historyStatus(row: LearningHistoryRow, now = Date.now()): 'due' | 'done' | 'scheduled' | 'none' {
  if (row.nextReviewAt === null) return 'none';
  if (row.nextReviewAt - now > REVIEW_DONE_AFTER) return 'done';
  return row.nextReviewAt <= now ? 'due' : 'scheduled';
}

export function filterHistory(rows: readonly LearningHistoryRow[], filter: HistoryFilter, now = Date.now()): LearningHistoryRow[] {
  return filter === 'all' ? [...rows] : rows.filter(r => historyStatus(r, now) === filter);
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
  const days = new Map<string, Set<number>>();
  for (const [day, ids] of Object.entries(history)) {
    const t = dayKeyToTime(day);
    if (t === null) continue;
    for (const id of ids) {
      if (!days.has(id)) days.set(id, new Set());
      days.get(id)!.add(t);
    }
  }
  const firstDay = new Map<string, number>([...days].map(([id, set]) => [id, Math.min(...set)]));
  const ids = new Set([...Object.keys(cards).filter(id => (cards[id]?.reps ?? 0) > 0), ...firstDay.keys()]);
  const rows: LearningHistoryRow[] = [];
  for (const id of ids) {
    const s = cards[id];
    const reps = s?.reps ?? 0;
    const first = s?.firstReviewedAt ?? firstDay.get(id) ?? s?.lastReviewedAt ?? null;
    // 날짜별 기록이 비었거나(옛 기기) 일부만 남았어도 처음 · 마지막 학습한 날은 이력에 넣는다.
    const studied = new Set(days.get(id) ?? []);
    if (first !== null) studied.add(kstMidnight(first));
    if (s?.lastReviewedAt) studied.add(kstMidnight(s.lastReviewedAt));
    const studyDays = [...studied].sort((a, b) => a - b);
    rows.push({
      studyDays,
      cardId: id,
      title: titleOf(id) ?? missingTitle,
      firstStudiedAt: first,
      // 같은 날 두 번 본 복습도 센다(평가 횟수). 기기 상태가 덜 넘어왔으면 기록된 학습 날 수로 바닥을 둔다.
      reviewCount: Math.max(0, reps - 1, (days.get(id)?.size ?? 0) - 1),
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
