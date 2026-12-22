import { Platform } from 'react-native';
import { env } from '../network/env';

/**
 * OTA(Over-The-Air) 업데이트 감지 서비스 — PART 5.2
 *
 * GitHub Actions 는 배포 때마다 웹 루트에 `version.json` 을 새로 밀어 넣는다.
 * 이 서비스는 현재 번들에 구워진 버전(`env.build`)과 원격 `version.json` 을
 * 비교해 "새 배포가 존재하는지"를 판정하고, 필요 시 브라우저 캐시를 깨고
 * 최신 코드를 하드 리로드한다.
 */

export interface RemoteVersion {
  version: string;
  buildNumber: number;
  commit: string;
  buildTime: string;
}

/**
 * 앱이 놓인 하위 경로(app.json `experiments.baseUrl`, 예: `/eduapp`).
 * 상대 경로로 두면 `/eduapp/content/12` 에서 `/eduapp/content/version.json` 을 불러
 * 새 배포를 영영 알아채지 못한다.
 */
const BASE_PATH = (process.env.EXPO_BASE_URL ?? '').replace(/\/+$/, '');
const VERSION_MANIFEST_PATH = `${BASE_PATH}/version.json`;
const FETCH_TIMEOUT_MS = 6_000;

function isValidManifest(data: unknown): data is RemoteVersion {
  if (typeof data !== 'object' || data === null) return false;
  const d = data as Record<string, unknown>;
  return (
    typeof d.version === 'string' &&
    typeof d.buildNumber === 'number' &&
    Number.isFinite(d.buildNumber)
  );
}

/**
 * 원격 매니페스트를 캐시 버스팅과 함께 조회한다.
 * 네트워크 지연/오류/잘못된 응답은 모두 `null` 로 흡수해 호출부를 단순하게 유지.
 */
export async function fetchRemoteVersion(): Promise<RemoteVersion | null> {
  // 웹이 아닌 네이티브에서는 스토어/EAS Update 가 담당하므로 스킵.
  if (Platform.OS !== 'web' || typeof fetch === 'undefined') return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    // 쿼리스트링 + no-store 로 CDN/브라우저 캐시를 우회해 항상 최신 매니페스트 확보.
    const url = `${VERSION_MANIFEST_PATH}?t=${Date.now()}`;
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data: unknown = await res.json();
    return isValidManifest(data) ? data : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * 원격 버전이 현재 실행 중인 번들보다 "새 배포"인지 판정.
 * buildNumber(단조 증가) 를 1차 기준으로 하되, 로컬(baked buildNumber=0)에서는
 * 오탐(false positive)을 막기 위해 항상 최신으로 간주한다.
 */
export function isUpdateAvailable(remote: RemoteVersion): boolean {
  const current = env.build.buildNumber;
  if (current <= 0) return false; // 로컬/개발 번들은 업데이트 알림 비활성
  return remote.buildNumber > current;
}

/**
 * 캐시를 깨고 최신 코드를 강제로 다시 불러온다(웹 전용).
 * 캐시 버스팅 쿼리와 함께 하드 리로드한다.
 *
 * Cache Storage·ServiceWorker 는 도메인 단위라 건드리지 않는다. 이 앱은 둘 다 만들지 않고,
 * 전부 지우면 같은 도메인에서 도는 플랫폼의 것까지 해제된다.
 */
export async function applyUpdate(remote?: RemoteVersion): Promise<void> {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;

  // 캐시 버스팅 쿼리와 함께 하드 리로드 → 최신 index.html/번들 로드
  //
  // 이전 버스팅 값은 **덮어쓴다.** 그냥 이어 붙이면 업데이트를 받을 때마다
  // 주소가 `?v=1&v=2&v=3…` 으로 길어진다(끝이 없다). 사용자가 그 주소를
  // 북마크하거나 공유하면 그 쓰레기까지 함께 따라다닌다.
  const bust = String(remote?.buildNumber ?? Date.now());
  const { location } = window;
  const params = new URLSearchParams(location.search);
  params.set('v', bust);
  location.replace(`${location.pathname}?${params.toString()}${location.hash}`);
}
