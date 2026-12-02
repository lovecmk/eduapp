jest.mock('@react-native-async-storage/async-storage', () => {
  const mem = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItem: async (k: string) => mem.get(k) ?? null,
      setItem: async (k: string, v: string) => void mem.set(k, v),
      removeItem: async (k: string) => void mem.delete(k),
    },
  };
});

import { INTEREST_FIELDS, isInterestField, learningTrackOf } from '../interests';
import { useSettingsStore } from '../../store/settingsStore';

describe('관심 분야 = 학습 분야(점검 · 영어 2중 1택)', () => {
  it('영어가 있으면 영어, 아니면(예전 설비 칩·빈 값 포함) 점검', () => {
    expect(INTEREST_FIELDS).toEqual(['점검', '영어']);
    expect(learningTrackOf([])).toBe('점검');
    expect(learningTrackOf(undefined)).toBe('점검');
    expect(learningTrackOf(['공정설비', '전기시설'])).toBe('점검');
    expect(learningTrackOf(['영어'])).toBe('영어');
  });

  it('예전 설비 칩 저장값도 버리지 않는다', () => {
    expect(isInterestField('전기시설')).toBe(true);
    expect(isInterestField('영어')).toBe(true);
    expect(isInterestField('일본어')).toBe(false);
  });

  it('하나를 누르면 그 분야 하나만 남는다', () => {
    useSettingsStore.setState({ interests: ['공정설비', '전기시설'] });
    useSettingsStore.getState().toggleInterest('영어');
    expect(useSettingsStore.getState().interests).toEqual(['영어']);
    useSettingsStore.getState().toggleInterest('영어');
    expect(useSettingsStore.getState().interests).toEqual(['영어']);
    useSettingsStore.getState().toggleInterest('점검');
    expect(useSettingsStore.getState().interests).toEqual(['점검']);
  });
});
