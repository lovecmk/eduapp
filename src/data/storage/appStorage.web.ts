import { WEB_STORAGE_PREFIX, webKey } from './webNamespace';

/**
 * 웹 전용 저장소 — 이름표(`d3m:`)가 붙은 키만 읽고, 쓰고, 지운다.
 * 원본의 `clear()` 는 `localStorage.clear()` 라 같은 도메인의 플랫폼 데이터까지 지운다.
 */
const appStorage = {
  async getItem(key: string): Promise<string | null> {
    return window.localStorage.getItem(webKey(key));
  },
  async setItem(key: string, value: string): Promise<void> {
    window.localStorage.setItem(webKey(key), value);
  },
  async removeItem(key: string): Promise<void> {
    window.localStorage.removeItem(webKey(key));
  },
  async multiRemove(keys: readonly string[]): Promise<void> {
    keys.forEach((key) => window.localStorage.removeItem(webKey(key)));
  },
  async clear(): Promise<void> {
    // 지우면서 돌면 색인이 당겨져 건너뛰므로 목록을 먼저 만든다.
    const keys = Array.from({ length: window.localStorage.length }, (_, i) => window.localStorage.key(i));
    keys.forEach((key) => { if (key?.startsWith(WEB_STORAGE_PREFIX)) window.localStorage.removeItem(key); });
  },
};

export default appStorage;
