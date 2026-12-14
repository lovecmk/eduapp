import { FOCUS_MAX, WEAK_AREA_OPTIONS, normalizeFocusList, toggleFocus, industryLabel } from '../learnerFocus';
import { DEFAULT_ACCOUNT_SETTINGS, normalizeAccountSettings } from '../../domain/models/UserSettings';

describe('학습 프로필 — 취약 분야 · 희망 업종 · 설비', () => {
  it('정리: 공백 · 중복 · 빈 값 · 목록 밖 값을 거른다', () => {
    expect(normalizeFocusList([' 전기 ', '전기', '', 3, '없는분야'], WEAK_AREA_OPTIONS)).toEqual(['전기']);
    expect(normalizeFocusList(['반도체(특)', '  물류창고(특) '])).toEqual(['반도체(특)', '물류창고(특)']);
    expect(normalizeFocusList('x')).toEqual([]);
  });

  it('토글: 넣고 빼며 최대 개수를 넘기지 않는다', () => {
    expect(toggleFocus(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggleFocus(['a', 'b'], 'a')).toEqual(['b']);
    const full = Array.from({ length: FOCUS_MAX }, (_, i) => `v${i}`);
    expect(toggleFocus(full, 'new')).toHaveLength(FOCUS_MAX);
  });

  it('업종 표시는 특성화 표시를 뗀다', () => {
    expect(industryLabel('반도체(특)')).toBe('반도체');
    expect(industryLabel('화학')).toBe('화학');
  });

  it('서버가 이 칸을 모르면(생략) 기기 값을 남기고, 빈 배열은 해제로 받는다', () => {
    const base = { ...DEFAULT_ACCOUNT_SETTINGS, weakAreas: ['전기'], industries: ['반도체(특)'] };
    expect(normalizeAccountSettings({ job: '안전점검' }, base).weakAreas).toEqual(['전기']);
    expect(normalizeAccountSettings({ weakAreas: [] }, base).weakAreas).toEqual([]);
    expect(normalizeAccountSettings({ weakAreas: ['가스', '모름'] }, base).weakAreas).toEqual(['가스']);
  });
});
