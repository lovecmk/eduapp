import { apiClient } from './network/ApiClient';
import { peekItem, StorageKeys } from './storage/secureStorage';

let checking: Promise<unknown> | null = null;

/**
 * 사진 요청이 실패했을 때, 토큰이 만료돼서였다면 새 토큰을 돌려준다(아니면 null).
 *
 * 사진은 ApiClient 를 거치지 않아 401 을 받아도 갱신이 돌지 않는다. 액세스 토큰은 15분이라
 * 탭을 열어 둔 웹에서는 돌아왔을 때 모든 사진이 '불러올 수 없어요'가 된다. 이미지 컴포넌트는
 * 실패 사유(401/404)를 알려 주지 않으므로, 인증이 필요한 가벼운 요청 하나로 토큰을 확인한다 —
 * 만료였다면 ApiClient 가 평소대로 갱신한다. 여러 장이 함께 실패해도 확인은 한 번만 한다.
 */
export async function renewImageToken(used: string): Promise<string | null> {
  const fresh = () => {
    const now = peekItem(StorageKeys.accessToken);
    return now && now !== used ? now : null;
  };
  const already = fresh();
  if (already) return already;
  checking ??= apiClient.get('/inner/api/v1/auth/me', { retries: 0 })
    .catch(() => undefined)
    .finally(() => { checking = null; });
  await checking;
  return fresh();
}
