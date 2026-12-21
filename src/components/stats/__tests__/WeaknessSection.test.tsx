import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../../theme/ThemeProvider';
import { WeaknessSection } from '../WeaknessSection';
import { StatsSectionHeader } from '../StatsSectionHeader';
import type { StudyWeakness, WeaknessArea } from '../../../domain/models/StudyWeakness';

const area = (over: Partial<WeaknessArea>): WeaknessArea => ({
  categoryCd: 'E', category: '전기', group: '위험관리',
  learned: 6, available: 20, hard: 3, normal: 2, easy: 1, quizCorrect: 2, quizWrong: 3, reps: 9, lapses: 2,
  lapseRate: 0.2, peerRate: 0, gap: 0, score: 67, level: 'weak',
  subs: [{ name: '배선설비', learned: 3, hard: 2, normal: 1, quizWrong: 2, lapses: 1, score: 83 }],
  cards: [
    { cardId: 'c1', title: '누전차단기 점검', sub: '배선설비', rating: 'HARD', quiz: 'WRONG', reps: 3, lapses: 2 },
    { cardId: 'c2', title: '접지 저항 측정', sub: '배선설비', rating: 'NORMAL', quiz: '', reps: 1, lapses: 0 },
  ],
  ...over,
});

const report = (over: Partial<StudyWeakness> = {}): StudyWeakness => ({
  supported: true, learned: 12, peerAvailable: true, areas: [area({})], ...over,
});

const wrap = (ui: React.ReactElement) => render(<ThemeProvider>{ui}</ThemeProvider>);
const noop = () => {};

describe('StatsSectionHeader', () => {
  it('제목·태그·설명을 머리글로 보여 준다', () => {
    wrap(<StatsSectionHeader icon="medkit-outline" title="취약분야" chip="보완" chipColor="#E2574C" description="보완할 중분류" />);
    expect(screen.getByText('취약분야')).toBeTruthy();
    expect(screen.getByText('보완')).toBeTruthy();
    expect(screen.getByText('보완할 중분류')).toBeTruthy();
    expect(screen.getByRole('header', { name: '취약분야, 보완. 보완할 중분류' })).toBeTruthy();
  });

  it('설명이 없으면 제목과 태그만 둔다', () => {
    wrap(<StatsSectionHeader icon="medkit-outline" title="취약분야" chip="보완" chipColor="#E2574C" />);
    expect(screen.getByRole('header', { name: '취약분야, 보완' })).toBeTruthy();
  });
});

describe('WeaknessSection', () => {
  it('불러오는 중에는 작은 스켈레톤을 보여 준다', () => {
    wrap(<WeaknessSection isLoading isError={false} onRetry={noop} />);
    expect(screen.getByLabelText('취약분야를 불러오는 중')).toBeTruthy();
  });

  it('오류면 작은 다시 시도 단추를 보여 주고 누르면 다시 부른다', () => {
    const onRetry = jest.fn();
    wrap(<WeaknessSection isLoading={false} isError onRetry={onRetry} />);
    expect(screen.getByText('취약분야를 불러오지 못했어요')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('취약분야 다시 불러오기'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('오프라인이라 조회가 멈춰 값이 없으면 빈 칸 대신 연결 안내를 보여 준다', () => {
    wrap(<WeaknessSection isLoading={false} isError={false} onRetry={noop} />);
    expect(screen.getByText('인터넷에 연결되면 취약분야를 불러와요')).toBeTruthy();
  });

  it('옛 서버(미지원)는 오류가 아니라 준비 전 안내를 보여 준다', () => {
    wrap(<WeaknessSection data={report({ supported: false, learned: 0, areas: [] })} isLoading={false} isError={false} onRetry={noop} />);
    expect(screen.getByText(/아직 서버에 준비되지 않았어요/)).toBeTruthy();
    expect(screen.queryByText('다시 시도')).toBeNull();
  });

  it('학습한 카드가 없으면 친절한 빈 안내를 보여 준다', () => {
    wrap(<WeaknessSection data={report({ learned: 0, areas: [] })} isLoading={false} isError={false} onRetry={noop} />);
    expect(screen.getByText('카드를 학습하고 난이도를 고르면 취약분야를 알려 드려요')).toBeTruthy();
  });

  it('분야는 취약 점수만 보여 주고, 누르면 소분류 점수와 카드별 퀴즈 결과 · 판정 · 잊은 횟수를 편다', () => {
    wrap(<WeaknessSection data={report()} isLoading={false} isError={false} onRetry={noop} />);
    expect(screen.queryByText(/고른 카드 기준/)).toBeNull();
    expect(screen.getByText('전기')).toBeTruthy();
    expect(screen.getByText('위험관리')).toBeTruthy();
    expect(screen.getByText('취약')).toBeTruthy();
    expect(screen.getByText('67')).toBeTruthy();
    expect(screen.getByText('학습 6/20장')).toBeTruthy();
    // 분야 줄에는 판정 수 · 잊은 횟수를 늘어놓지 않는다 — 점수 하나로 본다.
    expect(screen.queryByText(/어려워요 3/)).toBeNull();
    expect(screen.queryByText('누전차단기 점검')).toBeNull();

    const row = screen.getByRole('button', { name: /전기, 위험관리, 취약, 취약도 67점/ });
    fireEvent.press(row);
    expect(screen.getByText('소분류')).toBeTruthy();
    expect(screen.getByLabelText('소분류 배선설비, 취약도 83점, 학습 3장')).toBeTruthy();
    expect(screen.getByText('취약도 83')).toBeTruthy();
    expect(screen.getByText('누전차단기 점검')).toBeTruthy();
    expect(screen.getByLabelText('누전차단기 점검, 배선설비, 퀴즈 오답, 어려워요, 어려워요 누른 횟수 2회')).toBeTruthy();
    expect(screen.getByText('퀴즈 오답')).toBeTruthy();
    expect(screen.getByText('어려워요 2회')).toBeTruthy();
    expect(screen.getByText('어려워요')).toBeTruthy();
    // 퀴즈가 없는 카드(설명형)는 퀴즈 결과를 지어내지 않는다.
    expect(screen.getByLabelText('접지 저항 측정, 배선설비, 보통이에요')).toBeTruthy();
    expect(screen.queryByText('퀴즈 정답')).toBeNull();

    fireEvent.press(row);
    expect(screen.queryByText('누전차단기 점검')).toBeNull();
  });

  it('shared 등급은 비교값이 있을 때만 다른 학습자 안내를 붙인다', () => {
    const shared = report({ areas: [area({ level: 'shared' })] });
    const { unmount } = wrap(<WeaknessSection data={shared} isLoading={false} isError={false} onRetry={noop} />);
    expect(screen.getByText('모두 어려워함')).toBeTruthy();
    expect(screen.getByText('다른 학습자도 어려워하는 분야예요')).toBeTruthy();
    unmount();
    wrap(<WeaknessSection data={{ ...shared, peerAvailable: false }} isLoading={false} isError={false} onRetry={noop} />);
    expect(screen.queryByText('다른 학습자도 어려워하는 분야예요')).toBeNull();
  });

  it('다섯 개가 넘으면 처음엔 다섯 개만, 전체 보기/접기로 편다', () => {
    const names = ['전기', '화기', '가스', '소방', '건축', '피난', '정전기'];
    const many = report({ areas: names.map((n, i) => area({ categoryCd: `c${i}`, category: n, level: 'ok', score: 10 })) });
    wrap(<WeaknessSection data={many} isLoading={false} isError={false} onRetry={noop} />);
    expect(screen.getByText('건축')).toBeTruthy();
    expect(screen.queryByText('피난')).toBeNull();
    fireEvent.press(screen.getByText('전체 보기 (7)'));
    expect(screen.getByText('정전기')).toBeTruthy();
    fireEvent.press(screen.getByText('접기'));
    expect(screen.queryByText('정전기')).toBeNull();
  });

  it('판단 보류 등급은 보류 이유를 보여 준다', () => {
    wrap(<WeaknessSection data={report({ areas: [area({ level: 'few', learned: 1 })] })} isLoading={false} isError={false} onRetry={noop} />);
    expect(screen.getByText('판단 보류')).toBeTruthy();
    expect(screen.getByText('학습한 카드가 적어 아직 판단하지 않았어요')).toBeTruthy();
  });
});
