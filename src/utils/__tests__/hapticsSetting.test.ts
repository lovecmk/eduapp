jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
const mockSelection = jest.fn(() => Promise.resolve());
jest.mock('expo-haptics', () => ({ selectionAsync: () => mockSelection(), ImpactFeedbackStyle: {}, NotificationFeedbackType: {} }));
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import { hapticSelection } from '../haptics';
import { useSettingsStore } from '../../store/settingsStore';

it('설정에서 진동 피드백을 끄면 모든 햅틱이 멈춘다', () => {
  mockSelection.mockClear();
  hapticSelection();
  expect(mockSelection).toHaveBeenCalledTimes(1);
  useSettingsStore.getState().toggleHapticsEnabled();
  hapticSelection();
  expect(mockSelection).toHaveBeenCalledTimes(1);
  useSettingsStore.getState().toggleHapticsEnabled();
  hapticSelection();
  expect(mockSelection).toHaveBeenCalledTimes(2);
});
