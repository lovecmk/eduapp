import { WeaknessMapper } from '../WeaknessMapper';
import type { WeaknessDTO } from '../../dto/StatsDTO';

const full: WeaknessDTO = {
  learned: 12,
  peer_available: true,
  areas: [
    {
      category_cd: 'E01', category: '전기', group: '위험관리',
      learned: 6, available: 20, hard: 3, normal: 2, easy: 1, quiz_correct: 2, quiz_wrong: 3, reps: 9, lapses: 2,
      lapse_rate: 0.22, peer_rate: 0.1, gap: 0.12, score: 66.7, level: 'weak',
      subs: [{ name: '배선', learned: 3, hard: 2, normal: 1, quiz_wrong: 2, lapses: 1, score: 83 }],
      cards: [{ card_id: 'c1', title: '누전차단기', sub: '배선', rating: 'HARD', quiz: 'WRONG', reps: 3, lapses: 2, last_reviewed_at: '2026-12-17T01:00:00Z' }],
    },
  ],
};

describe('WeaknessMapper.toDomain', () => {
  it('서버 필드를 도메인 이름으로 옮긴다', () => {
    const w = WeaknessMapper.toDomain(full);
    expect(w.supported).toBe(true);
    expect(w.learned).toBe(12);
    expect(w.peerAvailable).toBe(true);
    const a = w.areas[0];
    expect(a).toMatchObject({ categoryCd: 'E01', category: '전기', group: '위험관리', learned: 6, available: 20, hard: 3, normal: 2, easy: 1, quizCorrect: 2, quizWrong: 3, lapseRate: 0.22, score: 66.7, level: 'weak' });
    expect(a.subs[0]).toEqual({ name: '배선', learned: 3, hard: 2, normal: 1, quizWrong: 2, lapses: 1, score: 83 });
    expect(a.cards[0]).toEqual({ cardId: 'c1', title: '누전차단기', sub: '배선', rating: 'HARD', quiz: 'WRONG', reps: 3, lapses: 2, lastReviewedAt: '2026-12-17T01:00:00Z' });
  });

  it('null·빈 응답도 빈 보고서로 받는다', () => {
    for (const dto of [null, undefined, {}, { areas: null, learned: null, peer_available: null }]) {
      const w = WeaknessMapper.toDomain(dto as WeaknessDTO);
      expect(w).toEqual({ supported: true, learned: 0, peerAvailable: false, areas: [] });
    }
  });

  it('빠진 필드는 0·빈 배열로 메우고 모르는 등급은 판단 보류(few)로 둔다', () => {
    const w = WeaknessMapper.toDomain({ areas: [{ category: '화기', level: 'critical', subs: null, cards: null }, { level: null }] } as WeaknessDTO);
    expect(w.areas[0]).toMatchObject({ category: '화기', group: '', learned: 0, available: 0, hard: 0, score: 0, level: 'few', subs: [], cards: [] });
    expect(w.areas[0].categoryCd).toBe('area-0');
    expect(w.areas[1].level).toBe('few');
    expect(w.areas[1].category).toBe('분류 없음');
  });

  it('등급·난이도 대소문자를 가리지 않고, 모르는 난이도는 빈 값이다', () => {
    const w = WeaknessMapper.toDomain({ areas: [{ category: '전기', level: 'WATCH', cards: [{ card_id: 'a', rating: 'normal', quiz: 'maybe' }, { card_id: 'b', rating: 'GOOD' }, { card_id: 'c' }] }] } as WeaknessDTO);
    expect(w.areas[0].level).toBe('watch');
    expect(w.areas[0].cards.map((c) => c.rating)).toEqual(['NORMAL', '', '']);
    expect(w.areas[0].cards.map((c) => c.quiz)).toEqual(['', '', '']);
    expect(w.areas[0].cards[2].title).toBe('제목 없는 카드');
    expect(w.areas[0].cards[2]).not.toHaveProperty('lastReviewedAt');
  });

  it('점수는 0~100, 건수는 음수가 되지 않으며 숫자가 아닌 값은 0이다', () => {
    const w = WeaknessMapper.toDomain({
      learned: -3,
      areas: [{ category: '전기', score: 140, hard: -2, normal: 'x' as unknown as number, learned: '4' as unknown as number, subs: [{ score: -5 }] }],
    } as WeaknessDTO);
    expect(w.learned).toBe(0);
    expect(w.areas[0].score).toBe(100);
    expect(w.areas[0].hard).toBe(0);
    expect(w.areas[0].normal).toBe(0);
    expect(w.areas[0].learned).toBe(4);
    expect(w.areas[0].subs[0]).toMatchObject({ name: '기타', score: 0 });
  });

  it('배열 안의 null·원시값은 건너뛴다', () => {
    const w = WeaknessMapper.toDomain({ areas: [null, 3, { category: '전기', subs: [null, { name: 'a' }], cards: ['x', { card_id: 'k' }] }] } as unknown as WeaknessDTO);
    expect(w.areas).toHaveLength(1);
    expect(w.areas[0].subs).toHaveLength(1);
    expect(w.areas[0].cards).toHaveLength(1);
  });

  it('peer_available 은 true 일 때만 참이다', () => {
    expect(WeaknessMapper.toDomain({ peer_available: 'yes' as unknown as boolean }).peerAvailable).toBe(false);
  });
});
