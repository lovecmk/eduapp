import appStorage from '../appStorage.web';

/** 같은 도메인의 플랫폼(브릿지)이 쓰는 값은 어떤 경로로도 바뀌지 않아야 한다. */
class FakeStorage {
  private map = new Map<string, string>();
  get length() { return this.map.size; }
  key(i: number) { return [...this.map.keys()][i] ?? null; }
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) { this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
}
let store: FakeStorage;
beforeEach(() => {
  store = new FakeStorage();
  (globalThis as unknown as { window: unknown }).window = { localStorage: store };
  store.setItem('accessToken', 'platform');
});
afterAll(() => { delete (globalThis as unknown as { window?: unknown }).window; });

it('같은 이름의 키라도 플랫폼 값과 섞이지 않는다', async () => {
  await expect(appStorage.getItem('accessToken')).resolves.toBeNull();
  await appStorage.setItem('accessToken', 'app');
  await expect(appStorage.getItem('accessToken')).resolves.toBe('app');
  await appStorage.removeItem('accessToken');
  expect(store.getItem('accessToken')).toBe('platform');
});

it('초기화는 앱 데이터를 모두 지우되 플랫폼 데이터는 남긴다', async () => {
  for (const key of ['a', 'b', 'c']) await appStorage.setItem(key, '1');
  await appStorage.clear();
  expect(store.length).toBe(1);
  expect(store.getItem('accessToken')).toBe('platform');
});
