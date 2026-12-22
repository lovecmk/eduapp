import { useEffect } from 'react';
import { Platform } from 'react-native';
import { useAuthStore } from '../store/authStore';
import { OWNER_KEY } from '../store/sessionScope';
import { StorageKeys } from '../data/storage/secureStorage';
import { webKey } from '../data/storage/webNamespace';

/**
 * 다른 탭에서 로그아웃·계정 전환이 일어났는가.
 *
 * 토큰 값만 바뀐 것은 갱신(refresh)이므로 무시한다 — 여기서 새로고침하면 15분마다
 * 학습 중인 화면이 날아간다.
 */
export function sessionChangedElsewhere(
  event: { key: string | null; newValue: string | null },
  userId: string | null,
): boolean {
  if (event.key === null) return userId !== null; // localStorage.clear()
  // 로그인해 있으면 토큰이 사라졌을 때, 로그인 화면이면 토큰이 생겼을 때.
  if (event.key === webKey(StorageKeys.accessToken)) return (event.newValue === null) === (userId !== null);
  if (event.key === webKey(OWNER_KEY)) return event.newValue !== null && event.newValue !== userId;
  return false;
}

/**
 * 웹 탭 사이의 세션을 맞춘다.
 *
 * 토큰은 탭끼리 공유되는데 화면·스토어는 탭마다 따로다. 한 탭에서 다른 사람으로
 * 로그인하면 남은 탭은 **앞사람의 학습 기록을 뒷사람 토큰으로** 서버에 보낸다.
 * 세션이 바뀐 탭은 새로고침해 처음부터 다시 세운다.
 */
export function useWebTabSync(): void {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onStorage = (event: StorageEvent) => {
      if (sessionChangedElsewhere(event, useAuthStore.getState().user?.id ?? null)) window.location.reload();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
}
