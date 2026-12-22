import { Platform } from 'react-native';
import NetInfo from '@react-native-community/netinfo';

/**
 * 연결됨/끊김을 알린다(구독 즉시 지금 상태도 한 번).
 *
 * 웹에서 NetInfo 는 Chrome·Edge 의 `navigator.connection` 변화만 듣는데, 이 신호는 연결이
 * 돌아와도 오지 않을 때가 있다. 그러면 끊긴 동안 쌓인 학습 기록이 다음 행동까지 전송되지
 * 않는다. 브라우저의 online/offline 이벤트를 직접 듣는다.
 */
export function onConnectivityChange(listener: (connected: boolean) => void): () => void {
  if (Platform.OS !== 'web') return NetInfo.addEventListener((s) => listener(s.isConnected !== false));
  const report = () => listener(navigator.onLine);
  window.addEventListener('online', report);
  window.addEventListener('offline', report);
  report();
  return () => {
    window.removeEventListener('online', report);
    window.removeEventListener('offline', report);
  };
}
