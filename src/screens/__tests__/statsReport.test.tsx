// 나의 학습 리포트(/(tabs)/stats) — 학습통계 / 학습분석 탭 전환 회귀 테스트.

let mockParams: Record<string, string | undefined> = {};
const mockRefetch = { stats: jest.fn(), all: jest.fn(), weakness: jest.fn() };
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useNavigation: () => undefined,
  useLocalSearchParams: () => mockParams,
}));
jest.mock('../../hooks/useStats', () => ({
  useStudyStats: () => ({
    data: { totalLearned: 3, totalCards: 10, streakDays: 2, bestStreak: 4, weekly: [] },
    isLoading: false, error: null, refetch: mockRefetch.stats,
  }),
  useStudyWeakness: () => ({
    data: { supported: true, learned: 0, peerAvailable: false, areas: [] },
    isLoading: false, isError: false, refetch: mockRefetch.weakness,
  }),
}));
jest.mock('../../hooks/useCards', () => ({
  useAllCards: () => ({ data: [], isLoading: false, error: null, refetch: mockRefetch.all }),
}));
jest.mock('../../hooks/useDailyQuota', () => ({
  useDailyQuota: () => ({ used: 1, limit: 9, remaining: 8, canLearn: true, isRestDay: false, restDayName: '' }),
}));
jest.mock('../../data/network/ApiClient', () => ({ apiClient: { get: jest.fn(), post: jest.fn() } }));

import React from 'react';
import { RefreshControl } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import StatsScreen from '../../../app/(tabs)/stats';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { reportTabIndex } from '../../constants/studyReport';

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = () => render(
  <SafeAreaProvider initialMetrics={metrics}><ThemeProvider><StatsScreen /></ThemeProvider></SafeAreaProvider>,
);

beforeEach(() => { mockParams = {}; });

it('기본은 학습통계 탭 — 학습실적·학습분야·학습코스만 보이고 취약분야는 없다', () => {
  renderScreen();
  expect(screen.getByRole('tab', { name: '학습통계', selected: true })).toBeTruthy();
  expect(screen.getByRole('tab', { name: '학습분석', selected: false })).toBeTruthy();
  expect(screen.getByText('학습실적')).toBeTruthy();
  expect(screen.getByText('학습분야')).toBeTruthy();
  expect(screen.getByText('학습코스')).toBeTruthy();
  expect(screen.queryByText('취약분야')).toBeNull();
});

it('학습분석을 누르면 취약분야만 보이고 다시 학습통계로 돌아올 수 있다', () => {
  renderScreen();
  fireEvent.press(screen.getByRole('tab', { name: '학습분석' }));
  expect(screen.getByRole('tab', { name: '학습분석', selected: true })).toBeTruthy();
  expect(screen.getByText('취약분야')).toBeTruthy();
  expect(screen.queryByText('학습실적')).toBeNull();
  fireEvent.press(screen.getByRole('tab', { name: '학습통계' }));
  expect(screen.getByText('학습실적')).toBeTruthy();
  expect(screen.queryByText('취약분야')).toBeNull();
});

it('tab=analysis 딥링크는 학습분석 탭으로 연다', () => {
  mockParams = { tab: 'analysis' };
  renderScreen();
  expect(screen.getByRole('tab', { name: '학습분석', selected: true })).toBeTruthy();
  expect(screen.getByText('취약분야')).toBeTruthy();
});

it('당겨서 새로고침은 탭과 관계없이 통계·카드·취약분야를 모두 다시 불러온다', async () => {
  renderScreen();
  await act(async () => { await screen.UNSAFE_getByType(RefreshControl).props.onRefresh(); });
  expect(mockRefetch.stats).toHaveBeenCalledTimes(1);
  expect(mockRefetch.all).toHaveBeenCalledTimes(1);
  expect(mockRefetch.weakness).toHaveBeenCalledTimes(1);
});

it('reportTabIndex 는 analysis 만 학습분석으로 본다', () => {
  expect(reportTabIndex(undefined)).toBe(0);
  expect(reportTabIndex('stats')).toBe(0);
  expect(reportTabIndex('analysis')).toBe(1);
  expect(reportTabIndex(['analysis'])).toBe(1);
  expect(reportTabIndex('x')).toBe(0);
});
