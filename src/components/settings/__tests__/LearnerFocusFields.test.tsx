import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { LearnerFocusFields } from '../LearnerFocusFields';
import { useSettingsStore, selectAccountSettings } from '../../../store/settingsStore';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

beforeEach(() => useSettingsStore.setState({ weakAreas: [], industries: [], equipment: [], job: '안전점검', experience: '7~10년 미만' }));

it('고른 취약 분야 · 특별 업종이 계정 설정(서버 동기화 값)에 담기고 설비는 묻지 않는다', () => {
  const view = render(<LearnerFocusFields />);
  fireEvent.press(view.getByLabelText('전기'));
  fireEvent.press(view.getByLabelText('반도체 특별 업종'));
  expect(view.queryByText('설비별')).toBeNull();
  expect(view.queryByText(/관심 지식/)).toBeNull();
  const s = selectAccountSettings(useSettingsStore.getState());
  expect(s.weakAreas).toEqual(['전기']);
  expect(s.industries).toEqual(['반도체(특)']);
  expect(s.equipment).toEqual([]);
  expect(view.getAllByText('반도체')).toHaveLength(2); // 칩 + 맞춤 학습 정보 요약
  expect(view.getByText('안전점검 · 7~10년 미만')).toBeTruthy();
  // 다시 누르면 해제된다
  fireEvent.press(view.getByLabelText('전기'));
  expect(useSettingsStore.getState().weakAreas).toEqual([]);
});

it('처음엔 중분류 8개만 보이고 전체 보기로 15개를 연다', () => {
  const view = render(<LearnerFocusFields />);
  expect(view.queryByLabelText('경보설비')).toBeNull();
  fireEvent.press(view.getByText(/전체 중분류 보기/));
  expect(view.getByLabelText('경보설비')).toBeTruthy();
});

it('업종 아래 수강신청으로 이어지는 길을 준다 — 희망 업종은 자동 신청되지 않는다', () => {
  const view = render(<LearnerFocusFields />);
  fireEvent.press(view.getByText('업종별 학습 · 코스학습 수강신청하기'));
  expect(mockPush).toHaveBeenCalledWith('/enrollment');
});
