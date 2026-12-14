import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { LearnerFocusFields } from '../LearnerFocusFields';
import { useSettingsStore, selectAccountSettings } from '../../../store/settingsStore';

beforeEach(() => useSettingsStore.setState({ weakAreas: [], industries: [], equipment: [], job: '안전점검', experience: '7~10년 미만' }));

it('고른 취약 분야 · 업종 · 설비가 계정 설정(서버 동기화 값)에 담긴다', () => {
  const view = render(<LearnerFocusFields />);
  fireEvent.press(view.getByLabelText('전기'));
  fireEvent.press(view.getByLabelText('반도체 특성화 업종'));
  fireEvent.press(view.getByText('설비별'));
  fireEvent.press(view.getByLabelText('분전반'));
  const s = selectAccountSettings(useSettingsStore.getState());
  expect(s.weakAreas).toEqual(['전기']);
  expect(s.industries).toEqual(['반도체(특)']);
  expect(s.equipment).toEqual(['분전반']);
  expect(view.getByText('반도체')).toBeTruthy();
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
