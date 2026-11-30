import { Platform } from 'react-native';
import * as Updates from 'expo-updates';
import { applyUpdate, fetchRemoteVersion, isUpdateAvailable } from './UpdateService';
import { fetchNativeUpdate, reloadNativeUpdate } from './NativeUpdateService';

/**
 * 설정 › 지원 › '최신 버전 확인' — 사용자가 누른 순간 한 번만 확인한다.
 *
 * 루트의 useAppUpdate 는 5분 주기·재포커스로 조용히 확인하지만, "지금 최신인가?"를
 * 사람이 직접 묻는 길이 없었다(문의 전에 업데이트부터 해 보라는 안내를 따를 수 없었다).
 *  · ready       : 새 버전을 받아 두었다 → applyCheckedUpdate() 로 적용(재시작)한다.
 *  · latest      : 지금이 최신이다.
 *  · unsupported : 이 빌드는 OTA 를 쓰지 않는다(개발 빌드 · Expo Go).
 * 네트워크 오류는 서비스 계층이 null 로 흡수하므로 latest 로 보인다 — 화면은 '확인했어요'로 말한다.
 */
export type ManualUpdateResult = 'ready' | 'latest' | 'unsupported';

let pendingWebVersion: Awaited<ReturnType<typeof fetchRemoteVersion>> = null;

export async function checkAppUpdateNow(): Promise<ManualUpdateResult> {
  if (Platform.OS === 'web') {
    const found = await fetchRemoteVersion();
    if (found && isUpdateAvailable(found)) { pendingWebVersion = found; return 'ready'; }
    return 'latest';
  }
  if (!Updates.isEnabled) return 'unsupported';
  return (await fetchNativeUpdate()) ? 'ready' : 'latest';
}

/** 확인에서 받은 업데이트를 적용한다(웹은 새로고침, 네이티브는 앱 재시작). */
export async function applyCheckedUpdate(): Promise<void> {
  if (Platform.OS === 'web') await applyUpdate(pendingWebVersion ?? undefined);
  else await reloadNativeUpdate();
}
