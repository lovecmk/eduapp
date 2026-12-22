/**
 * 브릿지 전용 입장 — 웹 배포본에서만 켜진다(scripts/build-web.mjs 가 `EXPO_PUBLIC_WEB_AUTH=bridge`).
 *
 * 웹에는 자체 로그인이 없다. 브릿지에 로그인한 브라우저가 가진 세션 쿠키를 서버가 확인해
 * 앱 토큰으로 바꿔 준다. 쿠키는 HttpOnly 라 앱이 읽지 않고, 같은 도메인이라 저절로 실린다.
 *
 * **refresh 토큰을 두지 않는다.** 액세스 토큰이 만료될 때마다 브릿지 세션을 다시 확인하므로,
 * 브릿지에서 로그아웃하면 이 앱도 토큰 수명(15분) 안에 끝난다. 모바일 앱의 로그인·갱신은
 * 이 파일과 무관하다(환경 변수가 없고 document 도 없어 항상 false).
 */
export const bridgeAuth = {
  enabled: process.env.EXPO_PUBLIC_WEB_AUTH === 'bridge' && typeof document !== 'undefined',
  /** 브릿지에서 로그인하거나 돌아갈 주소. */
  homeUrl: process.env.EXPO_PUBLIC_WEB_BRIDGE_HOME || '/',
};

export const BRIDGE_SESSION_PATH = '/inner/api/v1/auth/bridge-session';

/** 다른 사이트의 폼·이미지로는 붙일 수 없는 헤더 — 서버가 CSRF 를 거를 때 쓴다. */
export const BRIDGE_HEADERS = { 'X-Requested-With': 'daily3min-web' };

/** 브릿지로 이동한다. 플랫폼 화면 안(iframe)에 있으면 바깥 창을 옮긴다. */
export function openBridge(): void {
  try {
    (window.top ?? window).location.assign(bridgeAuth.homeUrl);
  } catch {
    window.location.assign(bridgeAuth.homeUrl);
  }
}
