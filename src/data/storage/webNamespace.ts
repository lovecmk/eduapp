/**
 * 웹 저장소 이름표 — localStorage 는 **도메인 단위로 하나**다.
 *
 * 웹 앱은 브릿지 플랫폼과 같은 도메인의 하위 경로(`/eduapp`)에서 돈다. 경로가 달라도
 * localStorage 는 공유되므로, 이름표가 없으면 두 가지가 터진다.
 *  · `accessToken`·`notifications` 같은 흔한 키를 플랫폼과 서로 덮어쓴다.
 *  · '데이터 초기화'가 도메인 전체를 비워 **플랫폼의 로그인·설정까지 지운다.**
 */
export const WEB_STORAGE_PREFIX = 'd3m:';

export const webKey = (key: string): string => WEB_STORAGE_PREFIX + key;
