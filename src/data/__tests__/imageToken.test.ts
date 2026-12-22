const get = jest.fn();
let current: string | null = 'old';
jest.mock('../network/ApiClient', () => ({ apiClient: { get: (...a: unknown[]) => get(...a) } }));
jest.mock('../storage/secureStorage', () => ({ peekItem: () => current, StorageKeys: { accessToken: 'accessToken' } }));
import { renewImageToken } from '../imageToken';

beforeEach(() => { get.mockReset(); current = 'old'; });

it('여러 장이 함께 실패해도 토큰 확인은 한 번만 하고 새 토큰을 나눠 쓴다', async () => {
  get.mockImplementation(async () => { current = 'new'; });
  await expect(Promise.all([renewImageToken('old'), renewImageToken('old')])).resolves.toEqual(['new', 'new']);
  expect(get).toHaveBeenCalledTimes(1);
});

it('이미 갱신돼 있으면 서버에 묻지 않는다', async () => {
  current = 'new';
  await expect(renewImageToken('old')).resolves.toBe('new');
  expect(get).not.toHaveBeenCalled();
});

it('토큰이 멀쩡하거나(없는 사진) 확인이 실패하면 null — 되풀이하지 않는다', async () => {
  get.mockResolvedValueOnce({});
  await expect(renewImageToken('old')).resolves.toBeNull();
  get.mockRejectedValueOnce(new Error('offline'));
  await expect(renewImageToken('old')).resolves.toBeNull();
});
