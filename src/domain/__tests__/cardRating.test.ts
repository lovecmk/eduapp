import { CARD_RATINGS, ratingOf, ratingOfGrade } from '../cardRating';
import { applyPersonalReviewPolicy } from '../../data/network/personalReviewPolicy';
import { initialState, schedule } from '../srs';

describe('cardRating — 뒷면 난이도 버튼', () => {
  it('버튼 세 개를 상 · 중 · 하 순서(왼쪽부터 어려워요)로 쉬운 말로 보여 준다', () => {
    expect(CARD_RATINGS.map(r => [r.label, r.level])).toEqual([['어려워요', '상'], ['보통이에요', '중'], ['쉬워요', '하']]);
  });

  it('각 버튼이 등급 · 체감 난이도 · 집계 표로 이어진다', () => {
    expect(ratingOf('easy')).toMatchObject({ grade: 'easy', perceived: 'EASY', vote: 'easy' });
    expect(ratingOf('normal')).toMatchObject({ grade: 'hard', perceived: 'MEDIUM', vote: 'normal' });
    expect(ratingOf('hard')).toMatchObject({ grade: 'again', perceived: 'HARD', vote: 'hard' });
  });

  it('쉬워요만 복습에서 빠지고 보통이에요 · 어려워요는 다시 복습한다', () => {
    const now = Date.UTC(2026, 11, 17, 3);
    for (const r of CARD_RATINGS) {
      const prev = initialState(now);
      const next = applyPersonalReviewPolicy(prev, schedule(prev, r.grade, now), r.grade);
      const leaves = next.dueAt - now > 365 * 86400000;
      expect([r.key, leaves]).toEqual([r.key, r.key === 'easy']);
    }
  });

  it('저장된 등급을 버튼으로 읽는다(옛 알고 있어요=good 은 쉬워요)', () => {
    expect(ratingOfGrade('easy')).toBe('easy');
    expect(ratingOfGrade('good')).toBe('easy');
    expect(ratingOfGrade('hard')).toBe('normal');
    expect(ratingOfGrade('again')).toBe('hard');
    expect(ratingOfGrade(null)).toBeNull();
  });
});
