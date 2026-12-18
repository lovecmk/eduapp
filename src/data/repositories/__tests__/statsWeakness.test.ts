// 취약분야 API — 라우트가 없는 옛 서버(404/405/501)는 오류 화면이 아니라 '준비 전'으로 받는다.
jest.mock('../../network/env', () => ({
  env: { useMockData: false, apiBaseUrl: 'https://api.test', apiTimeoutMs: 5000 },
}));
jest.mock('../../storage/secureStorage', () => ({
  StorageKeys: { accessToken: 'accessToken', refreshToken: 'refreshToken' },
  secureStorage: {
    getItem: () => Promise.resolve('tok'),
    setItem: () => Promise.resolve(),
    removeItem: () => Promise.resolve(),
  },
}));
jest.mock('../../network/offlineQueue', () => ({
  enqueue: jest.fn(() => Promise.resolve()),
  flushQueue: jest.fn(() => Promise.resolve(0)),
  hasPendingWrites: jest.fn(() => Promise.resolve(false)),
  setQueueSender: jest.fn(),
}));

import { StatsRepository, weaknessUnsupported } from '../StatsRepository';
import { setLogSink, resetLogSink } from '../../../utils/logger';

const resp = (status: number, body: unknown) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
  text: async () => (body === undefined ? '' : JSON.stringify(body)),
});

beforeAll(() => setLogSink(() => {}));
afterAll(() => resetLogSink());

describe('StatsRepository.getWeakness', () => {
  it('인증된 GET 으로 /inner/api/v1/stats/weakness 를 부르고 매핑한다', async () => {
    const calls: { url: string; auth?: string }[] = [];
    global.fetch = jest.fn(async (url: string, init: { headers: Record<string, string> }) => {
      calls.push({ url, auth: init.headers.Authorization });
      return resp(200, { learned: 4, peer_available: false, areas: [{ category_cd: 'E', category: '전기', level: 'watch', score: 40 }] });
    }) as unknown as typeof fetch;

    const w = await new StatsRepository().getWeakness();
    expect(calls).toEqual([{ url: 'https://api.test/inner/api/v1/stats/weakness', auth: 'Bearer tok' }]);
    expect(w.supported).toBe(true);
    expect(w.learned).toBe(4);
    expect(w.areas[0]).toMatchObject({ category: '전기', level: 'watch', score: 40 });
  });

  it.each([404, 405, 501])('%i 이면 오류 대신 supported:false 를 돌려준다', async (status) => {
    global.fetch = jest.fn(async () => resp(status, { message: 'no route' })) as unknown as typeof fetch;
    const w = await new StatsRepository().getWeakness();
    expect(w).toEqual({ supported: false, learned: 0, peerAvailable: false, areas: [] });
  });

  it('그 밖의 오류는 그대로 던진다(화면이 다시 시도를 보여 준다)', async () => {
    global.fetch = jest.fn(async () => resp(403, {})) as unknown as typeof fetch;
    await expect(new StatsRepository().getWeakness()).rejects.toMatchObject({ status: 403 });
  });

  it('weaknessUnsupported 는 라우트 없음 상태만 참이다', () => {
    expect(weaknessUnsupported({ status: 404 })).toBe(true);
    expect(weaknessUnsupported({ status: 500 })).toBe(false);
    expect(weaknessUnsupported(new Error('x'))).toBe(false);
    expect(weaknessUnsupported(null)).toBe(false);
  });
});
