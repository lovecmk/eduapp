import {
  countList, courseDurationLabel, courseIntro, estimatedDays, newCardShare, orderedFormats, orderedLearningTypes,
  outlineList, percentOf, planSummary, sumCounts, textList,
} from '../courseDetail';
import { parseProgramOverview } from '../../data/repositories/LearningProgramRepository';

jest.mock('../../data/network/ApiClient', () => ({ apiClient: { get: jest.fn(), post: jest.fn() } }));

describe('코스 상세 — 정규화', () => {
  it('배열이 아니거나 문자열이 아닌 값은 버린다', () => {
    expect(textList(undefined)).toEqual([]);
    expect(textList('배선')).toEqual([]);
    expect(textList([' 배선 점검 담당 ', 3, '', null, '실무자'])).toEqual(['배선 점검 담당', '실무자']);
    expect(outlineList({})).toEqual([]);
    expect(outlineList([{ title: '전선의 구조', detail: '도체와 절연체' }, { detail: '제목 없음' }, {}, null, 'x']))
      .toEqual([{ title: '전선의 구조', detail: '도체와 절연체' }, { title: '제목 없음', detail: '' }]);
    expect(countList([{ name: '객관식', count: 30 }, { name: '객관식', count: 4 }, { name: 'OX', count: -2 }, { count: 3 }, { name: '주관식', count: '5' }]))
      .toEqual([{ name: '객관식', count: 34 }, { name: 'OX', count: 0 }, { name: '주관식', count: 0 }]);
  });

  it('한 줄 소개는 short_intro, 없으면 설명의 첫 문장', () => {
    expect(courseIntro(' 짧은 소개 ', '긴 설명.')).toBe('짧은 소개');
    expect(courseIntro('', '천장 속 전원코드는 안전할까요? 전선을 살펴봅니다.')).toBe('천장 속 전원코드는 안전할까요?');
    expect(courseIntro('', '첫 줄\n둘째 줄')).toBe('첫 줄');
    expect(courseIntro('', '')).toBe('');
  });
});

describe('코스 상세 — 시간 · 기간', () => {
  it('목업 기준: 50장 1440초 → 24분, 약 12일', () => {
    expect(courseDurationLabel(1440)).toBe('24분');
    expect(estimatedDays(1440, 180, newCardShare(0.3))).toBe(12);
  });
  it('1분 미만은 초, 그 이상은 반올림한 분', () => {
    expect(courseDurationLabel(45)).toBe('45초');
    expect(courseDurationLabel(89)).toBe('1분');
    expect(courseDurationLabel(90)).toBe('2분');
  });
  it('복습 비율이 없거나 이상하면 새 카드 몫 70%', () => {
    expect(newCardShare(undefined)).toBe(0.7);
    expect(newCardShare(1)).toBe(0.7);
    expect(newCardShare(-0.1)).toBe(0.7);
    expect(newCardShare(0.5)).toBe(0.5);
  });
  it('예상 기간은 올림, 학습시간이 없으면 0', () => {
    expect(estimatedDays(0)).toBe(0);
    expect(estimatedDays(127)).toBe(2); // 127 / 126 → 2일
    expect(estimatedDays(126)).toBe(1);
    expect(estimatedDays(360, 0, 0)).toBe(3); // 잘못된 값은 기본(180초 · 70%)
  });
  it('계획 안내 문구에 실제 하루 시간과 비율을 쓴다', () => {
    expect(planSummary({ cardCount: 50, totalSeconds: 1440, dailySeconds: 180, newShare: 0.7 })).toEqual({
      title: '하루 3분씩, 약 12일',
      body: '새 카드 50장의 학습시간은 총 24분입니다. 하루 3분 중 70%를 새 카드에, 30%를 복습에 쓰는 경우의 예상 기간입니다.',
    });
    expect(planSummary({ cardCount: 10, totalSeconds: 300, dailySeconds: 180, newShare: 0.6 }).body).toContain('60%를 새 카드에, 40%를 복습에');
  });
});

describe('코스 상세 — 학습유형 · 문제형식', () => {
  it('문제형식은 표준 5가지 순서로, 없는 형식은 0장', () => {
    expect(orderedFormats([{ name: '순서 맞추기', count: 2 }, { name: '객관식', count: 34 }, { name: '기타', count: 1 }, { name: '빈칸', count: 0 }]))
      .toEqual([
        { name: '객관식', count: 34 }, { name: 'OX', count: 0 }, { name: '짝 맞추기', count: 0 },
        { name: '순서 맞추기', count: 2 }, { name: '주관식', count: 0 }, { name: '기타', count: 1 },
      ]);
    expect(orderedFormats([]).map(f => f.count)).toEqual([0, 0, 0, 0, 0]);
  });
  it('학습유형은 표준 순서, 0장은 숨기고 표준 밖은 뒤로', () => {
    expect(orderedLearningTypes([{ name: '미지정', count: 1 }, { name: '새유형', count: 2 }, { name: '실무지식형', count: 19 }, { name: '기초지식형', count: 15 }, { name: '원리이해형', count: 0 }]).map(t => t.name))
      .toEqual(['기초지식형', '실무지식형', '미지정', '새유형']);
  });
  it('비율은 반올림, 전체가 0이면 0', () => {
    expect(percentOf(15, 50)).toBe(30);
    expect(percentOf(1, 3)).toBe(33);
    expect(percentOf(3, 0)).toBe(0);
    expect(sumCounts([{ name: 'a', count: 15 }, { name: 'b', count: 35 }])).toBe(50);
  });
});

describe('코스 상세 — 응답 해석', () => {
  const base = { enrollments: [], industries: [] };
  it('새 서버의 소개 필드를 옮긴다', () => {
    const out = parseProgramOverview({
      ...base,
      courses: [{
        id: 'c1', title: '전선·배선 화재안전', description: '설명', card_count: 50, estimated_seconds: 1440,
        short_intro: '난연·내열·내화를 구분합니다.', target_audience: ['실무자'], course_level: '기초~중급',
        learning_goals: ['차이를 설명할 수 있습니다.'], course_outline: [{ title: '전선의 구조', detail: '도체와 절연체' }],
        learning_types: [{ name: '기초지식형', count: 15 }], formats: [{ name: '객관식', count: 34 }],
      }],
    });
    expect(out.courses[0]).toMatchObject({
      shortIntro: '난연·내열·내화를 구분합니다.', targetAudience: ['실무자'], courseLevel: '기초~중급',
      learningGoals: ['차이를 설명할 수 있습니다.'], courseOutline: [{ title: '전선의 구조', detail: '도체와 절연체' }],
      learningTypes: [{ name: '기초지식형', count: 15 }], formats: [{ name: '객관식', count: 34 }],
    });
  });
  it('옛 서버(소개 필드 없음)·깨진 값도 빈 값으로 받아 화면을 유지한다', () => {
    const out = parseProgramOverview({
      ...base,
      courses: [
        { id: 'old', title: '옛 코스', card_count: 4, estimated_seconds: 120 },
        { id: 'bad', title: '깨진 코스', short_intro: 3, target_audience: '실무자', course_level: null, learning_goals: {}, course_outline: 'x', learning_types: 1, formats: [null] } as never,
      ],
    });
    for (const co of out.courses) {
      expect(co).toMatchObject({ shortIntro: '', targetAudience: [], courseLevel: '', learningGoals: [], courseOutline: [], learningTypes: [], formats: [] });
    }
    expect(parseProgramOverview({ ...base, courses: 'nope' as never }).courses).toEqual([]);
  });
});
