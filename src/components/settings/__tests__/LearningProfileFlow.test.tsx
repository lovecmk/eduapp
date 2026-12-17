import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { LearningProfileFlow } from '../LearningProfileFlow';
import { useSettingsStore, selectAccountSettings } from '../../../store/settingsStore';

let mockUser: { id: string; jobTitle?: string } = { id: 'u' };
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }: { children: React.ReactNode }) => children }));
jest.mock('../../../store/authStore', () => ({ useAuthStore: (selector: (state: unknown) => unknown) => selector({ user: mockUser }) }));

beforeEach(() => {
  mockUser = { id: 'u' };
  useSettingsStore.setState({ job: '', experience: '', weakAreas: [], industries: [], equipment: [] });
});

it('직무 · 경력을 채워야 다음으로 가고, 취약 분야 · 업종은 건너뛸 수 있다', () => {
  const done = jest.fn();
  const view = render(<LearningProfileFlow totalSteps={2} finishLabel="학습 시작하기" onDone={done} />);
  expect(view.getByText('시작하기 · 1 / 2')).toBeTruthy();
  expect(view.getByText('직무와 경력을 입력해주세요')).toBeTruthy();
  fireEvent.press(view.getByText('다음 · 맞춤 학습'));
  expect(view.queryByText('무엇을 먼저 보완할까요?')).toBeNull();

  fireEvent.changeText(view.getByLabelText('직무 (필수)'), '안전점검');
  expect(view.getByText('경력을 선택해주세요')).toBeTruthy();
  fireEvent.press(view.getByLabelText('3년 이상 ~ 7년 미만'));
  fireEvent.press(view.getByText('다음 · 맞춤 학습'));
  const s = selectAccountSettings(useSettingsStore.getState());
  expect([s.job, s.experience]).toEqual(['안전점검', '3~7년 미만']);

  expect(view.getByText('무엇을 먼저 보완할까요?')).toBeTruthy();
  expect(view.queryByText(/수강신청하기/)).toBeNull(); // 시작하기 중에는 다른 화면으로 나가지 않는다
  fireEvent.press(view.getByText('건너뛰고 학습 시작하기'));
  expect(done).toHaveBeenCalledTimes(1);
});

it('취약 분야를 고르면 버튼이 바로 시작하기가 되고, 회사 계정 직무는 입력을 대신한다', () => {
  mockUser = { id: 'u', jobTitle: '소방설비 관리' };
  const done = jest.fn();
  const view = render(<LearningProfileFlow stepOffset={0} totalSteps={3} finishLabel="다음 · 진영 선택" onDone={done} />);
  expect(view.queryByLabelText('직무 (필수)')).toBeNull();
  expect(view.getByText(/소방설비 관리 · 회사 계정 정보를 사용해요/)).toBeTruthy();
  fireEvent.press(view.getByLabelText('10년 이상'));
  fireEvent.press(view.getByText('다음 · 맞춤 학습'));
  expect(useSettingsStore.getState().job).toBe('소방설비 관리');
  expect(view.getByText(/시작하기 · 2 \/ 3/)).toBeTruthy();
  fireEvent.press(view.getByLabelText('전기'));
  fireEvent.press(view.getByText('다음 · 진영 선택'));
  expect(done).toHaveBeenCalledTimes(1);
  expect(useSettingsStore.getState().weakAreas).toEqual(['전기']);
});

it('둘째 단계에서 Android 뒤로가기는 첫 단계로 돌아간다', () => {
  const { BackHandler } = require('react-native');
  const handlers: Array<() => boolean> = [];
  const spy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((...args: unknown[]) => {
    const fn = args[1] as () => boolean;
    handlers.push(fn);
    return { remove: () => { const i = handlers.indexOf(fn); if (i >= 0) handlers.splice(i, 1); } };
  });
  mockUser = { id: 'u', jobTitle: '소방설비 관리' };
  const view = render(<LearningProfileFlow totalSteps={2} finishLabel="학습 시작하기" onDone={jest.fn()} />);
  expect(handlers).toHaveLength(0); // 첫 단계(필수)는 화면이 막는다
  fireEvent.press(view.getByLabelText('10년 이상'));
  fireEvent.press(view.getByText('다음 · 맞춤 학습'));
  expect(view.getByText('무엇을 먼저 보완할까요?')).toBeTruthy();
  expect(handlers).toHaveLength(1);
  const { act } = require('@testing-library/react-native');
  act(() => { expect(handlers[handlers.length - 1]()).toBe(true); });
  expect(view.getByText('시작하기 · 1 / 2')).toBeTruthy();
  expect(handlers).toHaveLength(0);
  spy.mockRestore();
});
