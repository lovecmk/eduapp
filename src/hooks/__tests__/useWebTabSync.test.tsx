import { sessionChangedElsewhere } from '../useWebTabSync';

const token = (newValue: string | null) => ({ key: 'd3m:accessToken', newValue });
const owner = (newValue: string | null) => ({ key: 'd3m:session-owner-id', newValue });

it('토큰 갱신에는 새로고침하지 않고, 로그아웃과 계정 전환에만 새로고침한다', () => {
  expect(sessionChangedElsewhere(token('refreshed'), 'u1')).toBe(false);
  expect(sessionChangedElsewhere(owner('u1'), 'u1')).toBe(false);
  expect(sessionChangedElsewhere(token(null), 'u1')).toBe(true);
  expect(sessionChangedElsewhere(owner('u2'), 'u1')).toBe(true);
});

it('로그인 화면의 탭은 다른 탭이 로그인하면 따라간다', () => {
  expect(sessionChangedElsewhere(owner('u1'), null)).toBe(true);
  // 같은 사람이 다시 로그인하면 주인 값은 그대로라 토큰이 생긴 것만 보인다.
  expect(sessionChangedElsewhere(token('new'), null)).toBe(true);
  expect(sessionChangedElsewhere(token(null), null)).toBe(false);
});

it('플랫폼이 쓰는 같은 이름의 키는 무시한다', () => {
  expect(sessionChangedElsewhere({ key: 'accessToken', newValue: null }, 'u1')).toBe(false);
});
