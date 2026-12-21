// 학습 통계(목업) — 하드코딩된 가짜 수치 대신 '실제 로컬 학습 상태'에서 파생한다.
// 그래야 데이터 초기화 직후엔 0/빈 값이 되고, 학습할수록 정직하게 늘어난다(엄격한 상태 관리).
// (실서버 연동 시 GET /inner/api/v1/stats 로 대체 — 담당: 백엔드팀)
import type { IStatsRepository } from '../../../../domain/repositories/IStatsRepository';
import type { StudyStats, CategoryBreakdown } from '../../../../domain/models/StudyStats';
import type { StudyWeakness, WeaknessArea, WeaknessCard, WeaknessLevel, WeaknessQuiz, WeaknessRating } from '../../../../domain/models/StudyWeakness';
import { CARD_SEED } from '../cards.seed';
import { useCardProgressStore } from '../../../../store/cardProgressStore';
import { useAuthoredCardsStore } from '../../../../store/authoredCardsStore';
import { useSrsStore } from '../../../../store/srsStore';
import { useAttendanceStore } from '../../../../store/attendanceStore';
import { isDue, type SrsCardState } from '../../../../domain/srs';
import { dateKey } from '../../../../utils/dateKey';
import { delay } from '../../../../data/repositories/_delay';

const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];

/** 출석 도장(stamps)에서 가장 긴 연속 출석 일수를 구한다. */
function longestStreak(stamps: Record<string, number>): number {
  const days = Object.keys(stamps)
    .map((k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m, d).getTime(); })
    .sort((a, b) => a - b);
  if (days.length === 0) return 0;
  const DAY = 86_400_000;
  let best = 1;
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    const gap = Math.round((days[i] - days[i - 1]) / DAY);
    if (gap === 1) run++;
    else if (gap > 1) run = 1;
    best = Math.max(best, run);
  }
  return best;
}

export class MockStatsRepository implements IStatsRepository {
  async getStudyStats(): Promise<StudyStats> {
    await delay(300);

    const statuses = useCardProgressStore.getState().status;
    const authored = useAuthoredCardsStore.getState().cards;
    const allSeed = [...CARD_SEED, ...authored];
    const totalCards = allSeed.length;

    let mastered = 0;
    let learning = 0;
    for (const s of Object.values(statuses)) {
      if (s === 'mastered') mastered++;
      else if (s === 'learning') learning++;
    }
    const totalLearned = mastered + learning;

    const attendance = useAttendanceStore.getState();
    const streakDays = attendance.currentStreak();
    const bestStreak = Math.max(streakDays, longestStreak(attendance.stamps));

    const srs = useSrsStore.getState();
    const now = Date.now();
    const dueToday = allSeed.filter((c) => { const st = srs.cards[c.id]; return st ? isDue(st, now) : false; }).length;

    // 최근 28일 학습량(캘린더 히트맵과 동일한 실제 history 기반).
    const weekly = Array.from({ length: 28 }).map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (27 - i));
      return { label: WEEKDAY[d.getDay()], count: (srs.history[dateKey(d)] ?? []).length };
    });

    // 카테고리별 분석 — 시드 카드를 분야로 묶고, 마스터 수를 실제 상태에서 센다.
    const catMap = new Map<string, { total: number; mastered: number }>();
    for (const card of allSeed) {
      const prev = catMap.get(card.category) ?? { total: 0, mastered: 0 };
      prev.total++;
      if (statuses[card.id] === 'mastered') prev.mastered++;
      catMap.set(card.category, prev);
    }
    const categoryBreakdown: CategoryBreakdown[] = [...catMap.entries()].map(([category, v]) => ({
      category,
      total: v.total,
      mastered: v.mastered,
      accuracy: v.total > 0 ? v.mastered / v.total : 0,
    }));

    const accuracy = totalLearned > 0 ? mastered / totalLearned : 0;

    // 최근 7일 인사이트.
    const last7 = weekly.slice(-7);
    const weeklyTotal = last7.reduce((a, b) => a + b.count, 0);
    const activeDays = last7.filter((d) => d.count > 0).length;
    const avgPerActiveDay = activeDays > 0 ? Math.round((weeklyTotal / activeDays) * 10) / 10 : 0;
    const ranked = [...categoryBreakdown].sort((a, b) => b.accuracy - a.accuracy);
    const top = ranked[0];
    const weak = ranked[ranked.length - 1];
    const level = Math.floor(totalLearned / 10) + 1;
    const nextLevelIn = 10 - (totalLearned % 10);

    return {
      streakDays,
      bestStreak,
      totalLearned,
      totalCards,
      accuracy,
      dueToday,
      weekly,
      categoryBreakdown,
      // 리더보드는 커뮤니티(타인) 데모 데이터라 그대로 둔다.
      rankings: [
        { rank: 1, nickname: '김안전', score: 98 },
        { rank: 2, nickname: '박현장', score: 85 },
        { rank: 3, nickname: '최예방', score: 72 },
      ],
      insights: {
        weeklyTotal,
        activeDays,
        avgPerActiveDay,
        topCategory: top?.category ?? '-',
        topCategoryAccuracy: top ? Math.round(top.accuracy * 100) : 0,
        weakCategory: weak?.category ?? '-',
        weakCategoryAccuracy: weak ? Math.round(weak.accuracy * 100) : 0,
        level,
        levelTitle: level >= 5 ? '현장 전문가' : level >= 3 ? '현장 실무자' : '현장 입문자',
        nextLevelIn,
      },
    };
  }

  /**
   * 중분류별 취약도(목업) — 서버와 같은 규칙으로 로컬 SRS 상태에서 계산한다.
   * 카드 한 장 = 앞면 퀴즈 결과 × 자기평가(오답 1 · 0.85 · 0.7 / 정답 0.6 · 0.3 · 0, 어려워요 · 보통이에요 · 쉬워요 순).
   * 퀴즈 기록이 없으면 어려워요=1 · 보통이에요=0.5 · 쉬워요였지만 잊은 적 있음=0.25. 판정은 점수 하나로 한다.
   */
  async getWeakness(): Promise<StudyWeakness> {
    await delay(200);
    const srs = useSrsStore.getState().cards;
    const allSeed = [...CARD_SEED, ...useAuthoredCardsStore.getState().cards];
    const ratingOf = (st: SrsCardState): WeaknessRating =>
      st.lastGrade === 'again' ? 'HARD' : st.lastGrade === 'hard' ? 'NORMAL' : st.lastGrade ? 'EASY' : '';
    const weightOf = (r: WeaknessRating, quiz: WeaknessQuiz, lapses: number) => {
      if (quiz === 'WRONG') return r === 'HARD' ? 1 : r === 'NORMAL' ? 0.85 : 0.7;
      if (quiz === 'CORRECT') return r === 'HARD' ? 0.6 : r === 'NORMAL' ? 0.3 : 0;
      return r === 'HARD' ? 1 : r === 'NORMAL' ? 0.5 : lapses > 0 ? 0.25 : 0;
    };

    const byArea = new Map<string, { group: string; available: number; cards: (WeaknessCard & { w: number; topic: string })[] }>();
    for (const card of allSeed) {
      const key = card.subCategory || card.category;
      const area = byArea.get(key) ?? { group: card.category, available: 0, cards: [] };
      area.available++;
      const st = srs[card.id];
      const rating = st ? ratingOf(st) : '';
      if (st && rating) {
        const quiz: WeaknessQuiz = st.lastQuiz ?? '';
        area.cards.push({
          cardId: card.id, title: card.title, sub: card.topic, rating, quiz, reps: st.reps, lapses: st.lapses,
          ...(st.lastReviewedAt ? { lastReviewedAt: new Date(st.lastReviewedAt).toISOString() } : {}),
          w: weightOf(rating, quiz, st.lapses), topic: card.topic,
        });
      }
      byArea.set(key, area);
    }

    const order: WeaknessLevel[] = ['weak', 'watch', 'ok', 'few'];
    let learned = 0;
    const areas: WeaknessArea[] = [...byArea.entries()].map(([name, a]) => {
      const n = a.cards.length;
      learned += n;
      const score = n > 0 ? Math.round((a.cards.reduce((s, c) => s + c.w, 0) / n) * 100) : 0;
      const level: WeaknessLevel = n < 3 ? 'few' : score >= 50 ? 'weak' : score >= 25 ? 'watch' : 'ok';
      const subs = new Map<string, typeof a.cards>();
      for (const c of a.cards) subs.set(c.topic, [...(subs.get(c.topic) ?? []), c]);
      const lapses = a.cards.reduce((s, c) => s + c.lapses, 0);
      const reps = a.cards.reduce((s, c) => s + c.reps, 0);
      return {
        categoryCd: name, category: name, group: a.group,
        learned: n, available: a.available,
        hard: a.cards.filter((c) => c.rating === 'HARD').length,
        normal: a.cards.filter((c) => c.rating === 'NORMAL').length,
        easy: a.cards.filter((c) => c.rating === 'EASY').length,
        quizCorrect: a.cards.filter((c) => c.quiz === 'CORRECT').length,
        quizWrong: a.cards.filter((c) => c.quiz === 'WRONG').length,
        reps, lapses, lapseRate: reps > 0 ? lapses / reps : 0, peerRate: 0, gap: 0, score, level,
        subs: [...subs.entries()].map(([sub, cs]) => ({
          name: sub, learned: cs.length,
          hard: cs.filter((c) => c.rating === 'HARD').length,
          normal: cs.filter((c) => c.rating === 'NORMAL').length,
          quizWrong: cs.filter((c) => c.quiz === 'WRONG').length,
          lapses: cs.reduce((s, c) => s + c.lapses, 0),
          score: Math.round((cs.reduce((s, c) => s + c.w, 0) / cs.length) * 100),
        })).sort((x, y) => y.score - x.score),
        cards: [...a.cards].sort((x, y) => y.w - x.w || y.lapses - x.lapses).slice(0, 5)
          .map(({ w: _w, topic: _t, ...c }) => c),
      };
    }).sort((x, y) => order.indexOf(x.level) - order.indexOf(y.level) || y.score - x.score);

    return { supported: true, learned, peerAvailable: false, areas };
  }
}
