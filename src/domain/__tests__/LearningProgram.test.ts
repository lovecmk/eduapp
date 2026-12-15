import { formatSeconds, kstDate, moveWithinType, plannedSeconds, progressPercent, type Enrollment } from '../models/LearningProgram';
import { buildLearningHistory, dayKeyToTime, filterHistory, historyStatus } from '../learningHistory';
import { parseProgramOverview } from '../../data/repositories/LearningProgramRepository';
import { DailyAssignmentRepository } from '../../data/repositories/DailyAssignmentRepository';

jest.mock('../../data/network/ApiClient', () => ({ apiClient: { get: jest.fn(), post: jest.fn() } }));
jest.mock('../../utils/logger', () => ({ logger: { warn: jest.fn() } }));

const e = (id: string, type: Enrollment['type'], priority: number): Enrollment =>
  ({ id, type, targetId: id, title: id, priority, status: 'WAITING', total: 10, learned: 0, enrolledAt: '' });

describe('수강신청 모델', () => {
  it('같은 유형 안에서만 순서를 바꾸고 끝에서는 움직이지 않는다', () => {
    const list = [e('c1', 'COURSE', 1), e('c2', 'COURSE', 2), e('i1', 'INDUSTRY', 3), e('i2', 'INDUSTRY', 4)];
    expect(moveWithinType(list, 'c2', -1)).toEqual(['c2', 'c1']);
    expect(moveWithinType(list, 'i1', 1)).toEqual(['i2', 'i1']);
    expect(moveWithinType(list, 'c2', 1)).toBeNull(); // 코스 끝 — 업종 앞으로 넘어가지 않는다
    expect(moveWithinType(list, 'i1', -1)).toBeNull();
    expect(moveWithinType(list, 'nope', 1)).toBeNull();
  });
  it('진행률 · 시간 표기', () => {
    expect(progressPercent({ total: 0, learned: 0 })).toBe(0);
    expect(progressPercent({ total: 3, learned: 1 })).toBe(33);
    expect(progressPercent({ total: 3, learned: 9 })).toBe(100);
    expect(formatSeconds(40)).toBe('40초');
    expect(formatSeconds(180)).toBe('3분');
    expect(formatSeconds(150)).toBe('2분 30초');
  });
});

describe('수강신청 응답 해석', () => {
  it('서버 필드를 화면 모델로 옮기고 모르는 값은 버린다', () => {
    const out = parseProgramOverview({
      mode: 'INDUSTRY', mode_title: '배터리(특)',
      enrollments: [
        { id: 'b', type_cd: 'INDUSTRY', target_id: '배터리(특)', title: '배터리(특)', priority: 2, status_cd: 'STUDYING', total: 5, learned: 9, enrolled_at: '2026-12-01T00:00:00Z' },
        { id: 'a', type_cd: 'COURSE', target_id: 'course-1', title: '전기화재 기초', priority: 1, status_cd: 'WAITING', total: 4, learned: 1 },
        { id: 'x', type_cd: 'WHAT', status_cd: 'STUDYING' },
      ],
      completed: [],
      basic: { priority: 3, status_cd: 'WAITING', weak_areas: ['전기'] },
      courses: [{ id: 'course-1', title: '전기화재 기초', card_count: 4, learned_count: 1, estimated_seconds: 100, enrolled: true }],
      industries: [{ name: '배터리(특)', card_count: 5, learned_count: 5, enrolled: true }, { name: '' }],
      shares: { review: 0.3, basic_weak: 0.6, industry: 0.8 },
    });
    expect(out.mode).toBe('INDUSTRY');
    expect(out.enrollments.map(x => x.id)).toEqual(['a', 'b']);
    expect(out.enrollments[1].learned).toBe(5); // total 을 넘지 않는다
    expect(out.basic).toEqual({ priority: 3, status: 'WAITING', weakAreas: ['전기'] });
    expect(out.courses[0]).toMatchObject({ cardCount: 4, learned: 1, estimatedSeconds: 100, enrolled: true });
    expect(out.industries).toHaveLength(1);
    expect(out.shares).toEqual({ review: 0.3, basicWeak: 0.6, industry: 0.8 });
  });
  it('형식이 깨진 응답은 빈 화면으로 숨기지 않고 오류로 알린다', () => {
    expect(() => parseProgramOverview({} as never)).toThrow('수강신청 응답 형식');
  });
});

describe('오늘의 학습 — 학습방식 · 예상 시간', () => {
  it('mode · mode_title · estimated_seconds 를 받고, 모르는 값은 비워 둔다', () => {
    const repo = new DailyAssignmentRepository();
    const ok = repo.parse({ cards: [], mode: 'COURSE', mode_title: '전기화재 기초', estimated_seconds: 180 });
    expect(ok).toMatchObject({ mode: 'COURSE', modeTitle: '전기화재 기초', estimatedSeconds: 180 });
    const old = repo.parse({ cards: [], mode: 'WHAT', estimated_seconds: -1 });
    expect(old.mode).toBeUndefined();
    expect(old.estimatedSeconds).toBeUndefined();
  });
});

describe('학습이력', () => {
  it('날짜 키(월 0부터)를 KST 자정으로 읽는다', () => {
    expect(new Date(dayKeyToTime('2026-11-14')!).toISOString()).toBe('2026-12-13T15:00:00.000Z');
    expect(dayKeyToTime('bad')).toBeNull();
  });
  it('처음 학습한 날 · 복습 횟수 · 다음 복습을 카드별로 모으고 최근 학습이 위로 온다', () => {
    const t = (iso: string) => Date.parse(iso);
    const rows = buildLearningHistory(
      {
        a: { box: 1, dueAt: t('2026-12-10T15:00:00Z'), reps: 3, lapses: 1, lastGrade: 'again', lastReviewedAt: t('2026-12-05T01:00:00Z'), firstReviewedAt: t('2026-11-20T01:00:00Z') },
        b: { box: 4, dueAt: t('2126-12-01T00:00:00Z'), reps: 1, lapses: 0, lastGrade: 'good', lastReviewedAt: t('2026-12-06T01:00:00Z') },
        c: { box: 0, dueAt: 0, reps: 0, lapses: 0, lastGrade: null, lastReviewedAt: null },
      },
      { '2026-10-30': ['b'], 'junk': ['a'] },
      (id) => (id === 'a' ? '카드 A' : undefined),
    );
    expect(rows.map(r => r.cardId)).toEqual(['b', 'a']); // 학습하지 않은 c 는 빼고 최근 순
    expect(rows[1]).toMatchObject({ title: '카드 A', reviewCount: 2, firstStudiedAt: t('2026-11-20T01:00:00Z') });
    expect(rows[0].firstStudiedAt).toBe(dayKeyToTime('2026-10-30'));
    expect(rows[0].reviewCount).toBe(0);
    expect(rows[1].nextReviewAt).toBe(t('2026-12-10T15:00:00Z')); // 두 번 이상 본 카드는 기기 예정 그대로
  });
  it('카드별 날짜 기록 — 처음 학습한 날과 복습한 날을 오래된 순으로, 묶음(복습할 때 · 복습 완료)으로 거른다', () => {
    const t = (iso: string) => Date.parse(iso);
    const now = t('2026-12-15T03:00:00Z');
    const rows = buildLearningHistory(
      {
        a: { box: 2, dueAt: t('2026-12-14T15:00:00Z'), reps: 3, lapses: 0, lastGrade: 'good', lastReviewedAt: t('2026-12-08T01:00:00Z') },
        b: { box: 4, dueAt: t('2126-12-01T00:00:00Z'), reps: 2, lapses: 0, lastGrade: 'good', lastReviewedAt: t('2026-12-07T01:00:00Z') },
      },
      { '2026-11-1': ['a'], '2026-11-6': ['a', 'b'], '2026-11-8': ['a'], '2026-11-2': ['b'] }, // 월은 0부터 — 12월
      () => '카드',
    );
    const a = rows.find(r => r.cardId === 'a')!;
    expect(a.studyDays).toEqual([dayKeyToTime('2026-11-1'), dayKeyToTime('2026-11-6'), dayKeyToTime('2026-11-8')]);
    expect(a.reviewCount).toBe(2);
    expect(historyStatus(a, now)).toBe('due');
    expect(historyStatus(rows.find(r => r.cardId === 'b')!, now)).toBe('done');
    expect(filterHistory(rows, 'due', now).map(r => r.cardId)).toEqual(['a']);
    expect(filterHistory(rows, 'done', now).map(r => r.cardId)).toEqual(['b']);
    expect(filterHistory(rows, 'all', now)).toHaveLength(2);
  });
  it('처음 한 번 본 카드의 다음 복습은 첫 학습일로부터 5일보다 이르지 않다(서버와 같은 바닥)', () => {
    const at = Date.parse('2026-12-01T01:00:00Z'); // KST 12/1 10시
    const rows = buildLearningHistory({ a: { box: 1, dueAt: at + 86_400_000, reps: 1, lapses: 1, lastGrade: 'again', lastReviewedAt: at } }, {}, () => 'A');
    expect(new Date(rows[0].nextReviewAt!).toISOString()).toBe('2026-12-05T15:00:00.000Z'); // KST 12/6 0시
  });
  it('HOME 예상 시간은 서버 값을 쓰고, 없을 때만 카드 시간을 더한다', () => {
    expect(plannedSeconds(180, [40, 40, 40, 40, 40, 40])).toBe(180);
    expect(plannedSeconds(undefined, [20, 30, undefined])).toBe(80);
    expect(plannedSeconds(0, [20])).toBe(20);
  });
  it('완료일은 KST 날짜로 보인다(UTC 서버 시각도 하루 밀리지 않는다)', () => {
    expect(kstDate('2026-12-14T23:30:00Z')).toBe('2026.12.15');
    expect(kstDate('2026-12-15T08:00:00+09:00')).toBe('2026.12.15');
    expect(kstDate(undefined)).toBe('');
    expect(kstDate('not a date')).toBe('');
  });
});
