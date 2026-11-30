import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
const mockCommunity = jest.fn();
jest.mock('../../../hooks/useCommunity', () => ({ useCommunity: () => mockCommunity() }));
jest.mock('../RooftopCrates', () => ({ RooftopCrates: () => null }));
import { CommunityBuildCard } from '../CommunityBuildCard';
import { ThemeProvider } from '../../../theme/ThemeProvider';
import { useFactionStore } from '../../../store/factionStore';

const building = {
  floorSize: 20000,
  floorRule: 'flat',
  current: { month: '2026-10', label: '10월', problems: 200000, floors: 10, winner: 'flame', factions: [
    { id: 'flame', floors: 5, problems: 100000 },
    { id: 'frost', floors: 3, problems: 70000 },
    { id: 'volt', floors: 1, problems: 30000 },
  ] }, history: [],
};
it('shows every faction and identical metrics without expanding, highlighting mine', () => {
  useFactionStore.setState({ faction: 'frost' });
  mockCommunity.mockReturnValue({ data: { building } });
  render(<ThemeProvider><CommunityBuildCard /></ThemeProvider>);
  expect(screen.getByText('프로스트 (나)')).toBeTruthy();
  expect(screen.getByText('플레임')).toBeTruthy();
  expect(screen.getByText('볼트')).toBeTruthy();
  expect(screen.getAllByText('지은 층수')).toHaveLength(3);
  expect(screen.getAllByText('기여 문제')).toHaveLength(3);
  expect(screen.getAllByText('전체 비중')).toHaveLength(3);
  expect(screen.getByText('100,000')).toBeTruthy();
  expect(screen.getByText('70,000')).toBeTruthy();
  expect(screen.getByText('30,000')).toBeTruthy();
});
it('shows aggregate-unavailable status rather than fabricating faction values', () => {
  mockCommunity.mockReturnValue({ data: { building: { ...building, current: { ...building.current, factions: undefined } } } });
  render(<ThemeProvider><CommunityBuildCard /></ThemeProvider>);
  expect(screen.queryByText('기여 문제')).toBeNull();
  expect(screen.getByText(/집계/)).toBeTruthy();
});
it('keeps a loading state rather than hiding the building section', () => {
  mockCommunity.mockReturnValue({ data: undefined, isLoading: true });
  render(<ThemeProvider><CommunityBuildCard /></ThemeProvider>);
  expect(screen.getByText('진영 현황을 불러오는 중이에요')).toBeTruthy();
});
it('shows API errors and retries the same repository query', () => {
  const retry = jest.fn();
  mockCommunity.mockReturnValue({ data: undefined, isLoading: false, isError: true, refetch: retry });
  render(<ThemeProvider><CommunityBuildCard /></ThemeProvider>);
  fireEvent.press(screen.getByText('진영 현황 다시 불러오기'));
  expect(retry).toHaveBeenCalledTimes(1);
  expect(screen.getByText(/불러오지 못했어요/)).toBeTruthy();
});
it('keeps an empty state explicit', () => {
  mockCommunity.mockReturnValue({ data: undefined, isLoading: false, isError: false });
  render(<ThemeProvider><CommunityBuildCard /></ThemeProvider>);
  expect(screen.getByText('아직 진영 현황이 없어요')).toBeTruthy();
});

describe('건물 그림과 층 규칙', () => {
  const escalating = (problems: number, floors: number) => ({
    floorSize: 10, floorRule: 'escalating', history: [],
    current: { month: '2026-12', label: '12월', problems, floors, winner: '', factions: undefined },
  });
  it('0층이면 완성 층 없이 시공 중인 층만 그린다', () => {
    mockCommunity.mockReturnValue({ data: { building: escalating(5, 0) } });
    render(<ThemeProvider><CommunityBuildCard /></ThemeProvider>);
    expect(screen.queryAllByTestId('building-art-floor')).toHaveLength(0);
    expect(screen.getAllByTestId('building-art-construction')).toHaveLength(1);
    expect(screen.getByText(/50% · 5문제 남음/)).toBeTruthy();
  });
  it('완성한 층수만큼 쌓고, 많으면 6층까지만 그린다', () => {
    mockCommunity.mockReturnValue({ data: { building: escalating(60, 3) } });
    const view = render(<ThemeProvider><CommunityBuildCard /></ThemeProvider>);
    expect(screen.getAllByTestId('building-art-floor')).toHaveLength(3);
    // 3층(누적 60) 다음 4층은 40문제 — 아직 0 쌓음
    expect(screen.getByText(/0% · 40문제 남음/)).toBeTruthy();
    view.unmount();
    mockCommunity.mockReturnValue({ data: { building: escalating(2100, 20) } });
    render(<ThemeProvider><CommunityBuildCard /></ThemeProvider>);
    expect(screen.getAllByTestId('building-art-floor')).toHaveLength(6);
  });
});
