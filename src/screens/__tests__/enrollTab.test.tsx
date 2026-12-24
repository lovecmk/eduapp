// 하단 '수강신청' 탭과 우측 상단 MY 의 역할 나눔(2026-12-24 개편) — 학습 메뉴는 탭, 프로필 · 성취 · 활동은 MY.

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }) }));
jest.mock('../../data/network/ApiClient', () => ({ apiClient: { get: jest.fn(), post: jest.fn() } }));

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EnrollTabScreen from '../../../app/(tabs)/enroll';
import MyPageScreen from '../../../app/mypage';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { useAuthStore } from '../../store/authStore';
import { useSettingsStore } from '../../store/settingsStore';

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const show = (node: React.ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}><ThemeProvider>{node}</ThemeProvider></SafeAreaProvider>);

beforeEach(() => {
  mockPush.mockReset();
  useAuthStore.setState({ user: null });
  useSettingsStore.setState({ job: '', experience: '3년 미만' });
});

it('수강신청 탭에는 학습 메뉴 셋과 맞춤 학습 정보만 있다', () => {
  show(<EnrollTabScreen />);
  for (const [title, route] of [['수강신청', '/enrollment'], ['나의 수강현황', '/my-courses'], ['학습이력', '/learning-history'], ['나의 맞춤 학습 정보', '/learner-info']] as const) {
    fireEvent.press(screen.getByText(title));
    expect(mockPush).toHaveBeenLastCalledWith(route);
  }
  for (const gone of ['트로피룸', '나의 학습 리포트', '내 활동']) expect(screen.queryByText(gone)).toBeNull();
});

it('회사 계정의 직무가 맞춤 학습 정보에 바로 반영된다', () => {
  useAuthStore.setState({ user: { id: 'u', jobTitle: '소방설비 관리', membership: 'BASIC' } as never });
  show(<EnrollTabScreen />);
  expect(screen.getByText('소방설비 관리 · 3년 미만')).toBeTruthy();
});

it('MY 에는 성취 · 활동과 설정이 있고 수강신청 메뉴는 없다', () => {
  show(<MyPageScreen />);
  for (const [title, route] of [['나의 학습 리포트', '/(tabs)/stats'], ['트로피룸', '/trophy'], ['학습 목표', '/contents'], ['닉네임으로 친구 찾기', '/user-search']] as const) {
    fireEvent.press(screen.getByText(title));
    expect(mockPush).toHaveBeenLastCalledWith(route);
  }
  fireEvent.press(screen.getByLabelText('설정 열기'));
  expect(mockPush).toHaveBeenLastCalledWith('/settings');
  for (const moved of ['수강신청', '나의 수강현황', '학습이력']) expect(screen.queryByText(moved)).toBeNull();
});
