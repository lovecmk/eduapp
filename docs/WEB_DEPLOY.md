# 웹 서비스 — 브릿지 플랫폼에 올리기

작성 2026-12-22 · 서버(브릿지)·인프라 담당자용

앱 코드는 준비돼 있다. `npm run build:web` 이 만든 폴더를 **브릿지와 같은 도메인의 하위 경로**에
올리면 브릿지에 로그인한 사람이 휴대폰·PC 브라우저에서 같은 계정, 같은 학습 기록으로 쓸 수 있다.

```
https://bridge.kfpa.or.kr/eduapp/          ← 이 저장소의 웹 배포본(정적 파일)
https://bridge.kfpa.or.kr/inner/api/v1/…   ← 이미 운영 중인 앱 API (+ 입장 API 하나)
```

> 이 저장소에서는 브릿지 코드와 운영 서버를 볼 수 없다. 아래 '확인' 항목은 앱 쪽에서 추정한
> 위험이므로 담당자가 실제 설정과 대조해야 한다.

---

## 1. 서버·브릿지에서 할 일

**웹은 브릿지에 로그인한 사람만 들어온다.** 앱에 아이디·비밀번호 화면이 없고, 열 때마다 브릿지 세션을
서버에 확인한다. 모바일 앱의 로그인과 API 는 바뀌지 않는다.

```
브릿지 로그인 ─ 메뉴 클릭 → /eduapp/ ─ POST /inner/api/v1/auth/bridge-session (쿠키) → 앱 토큰(15분)
                                         └ 401 → "브릿지에서 이용할 수 있어요" 안내
토큰 만료 때마다 같은 확인을 되풀이 → 브릿지에서 로그아웃했으면 그때 끝난다
```

### 1-1. 백엔드 (`BE/daily3min`) — 새 API 하나 + 확인 둘

**① 브릿지 세션을 앱 토큰으로 바꾸는 API — 필수.** 이것이 배포되기 전에는 웹에 아무도 들어올 수 없고
"웹 서비스를 준비하고 있어요" 가 뜬다. 배포되면 앱을 다시 빌드하지 않아도 바로 열린다.

```jsonc
// POST /inner/api/v1/auth/bridge-session      본문 없음
// 헤더: X-Requested-With: daily3min-web · Origin: https://bridge.kfpa.or.kr · Cookie: access_token_mybrdg=…
// 200
{ "access_token": "앱 액세스 토큰", "user": { /* /auth/login 과 같은 UserDTO */ } }
```

| 조건 | 응답 |
|---|---|
| `X-Requested-With` 가 없거나 `Origin` 이 우리 도메인이 아님 | 403 — 다른 사이트가 몰래 부르는 것(CSRF)을 막는다 |
| 브릿지 세션이 없거나 만료 | **401** |
| `able == false` 등 이용 불가 | **403** + `message` (앱이 그 문장을 그대로 보여 준다) |
| 정상 | 200 + `Cache-Control: no-store` |

- 쿠키 검증은 관리 콘솔(`/api/admin/*`)이 이미 `access_token_mybrdg` 로 하는 것과 같은 함수를 쓰면 된다.
- 회원 조회·등급 매핑·액세스 토큰 발급은 `/auth/login` 의 비밀번호 확인 **다음 단계**를 그대로 쓴다.
- **refresh 토큰은 주지 않는다.** 주더라도 웹은 저장하지 않는다. 30일짜리 토큰이 있으면 브릿지에서
  로그아웃해도 웹이 계속 살아 있게 된다.

흐름 예(함수 이름은 실제 코드에 맞게 바꾼다):

```go
func (h *AuthHandler) BridgeSession(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if r.Header.Get("X-Requested-With") != "daily3min-web" || r.Header.Get("Origin") != h.webOrigin {
		writeError(w, http.StatusForbidden, "")
		return
	}
	cookie, err := r.Cookie("access_token_mybrdg")
	if err != nil {
		writeError(w, http.StatusUnauthorized, "")
		return
	}
	memberID, err := h.bridge.VerifySession(r.Context(), cookie.Value) // 콘솔과 같은 검증
	if err != nil {
		writeError(w, http.StatusUnauthorized, "")
		return
	}
	user, err := h.members.FindActive(r.Context(), memberID) // login 과 같은 able·등급 규칙
	if errors.Is(err, ErrDisabled) {
		writeError(w, http.StatusForbidden, "이용이 정지된 계정입니다.")
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"access_token": h.tokens.IssueAccess(user.ID), "user": toUserDTO(user)})
}
```

**② 속도 제한 — 필수.** 계약서상 `/auth/*` 는 **IP 당 분당 20회**다. 사무실은 여러 명이 공인 IP 하나를
쓰고 웹은 화면을 열 때마다 `bridge-session` 을 부르므로, 한 사무실에서 1분에 20번만 열려도 429 가 난다.
`bridge-session`·`/auth/me` 는 IP 가 아니라 **사용자 ID** 로 센다. IP 제한은 `login` 같은 무인증 경로에만 둔다.

**③ 나머지 앱 API 는 Bearer 토큰만 인정하는지 확인.** 같은 도메인이라 브라우저가 브릿지 쿠키를 모든 요청에
함께 보낸다. 토큰이 틀렸을 때 쿠키의 사람으로 처리하면 **학습 기록이 다른 사람에게 붙는다.** 쿠키를 받는
앱 API 는 `bridge-session` 하나뿐이어야 한다.

### 1-2. 프론트 (`FE/mybrdg`) — 두 곳

**① 메뉴 추가 — 필수.** 새 창이든 같은 창이든 된다. SPA 라우터 링크(`<router-link>`)가 아니라 **일반 링크**로
열어야 브릿지 라우터가 가로채지 않는다.

```html
<a href="/eduapp/">하루3분ON</a>
```

**② 로그아웃 때 한 줄 — 권장.** 없어도 15분 안에 끝나지만, 있으면 열려 있던 하루3분ON 화면이 **즉시** 닫힌다.

```js
localStorage.removeItem('d3m:accessToken')
```

확인할 것 — 브릿지에 서비스워커가 있으면 `/eduapp/`·`/inner/` 를 제외한다. 로그아웃이 `localStorage.clear()` 를
부르고 있다면 ②는 이미 되는 셈이다(기록은 서버에 있어 잃지 않는다).

### 1-3. 인프라

- 정적 파일 서빙과 화면 주소 처리, 압축·캐시(§2). 경로 기본값은 `/eduapp` 이고 브릿지 화면 주소와 겹치면 안 된다.
- 쿠키 `access_token_mybrdg` 의 `Path` 가 `/` 여야 `/inner/api/v1/…` 에도 실린다.
- 브릿지 세션이 브릿지 화면의 활동으로만 연장된다면, 하루3분ON 만 오래 쓰는 사람은 브릿지 세션 만료와 함께
  끝난다. 문제가 되면 `bridge-session` 호출도 활동으로 쳐서 연장한다.
- HTTPS. 평문 테스트 서버에서는 브라우저가 탭 간 잠금과 홈 화면 설치를 막는다(화면은 뜬다).

> **막는 것은 서버다.** 정적 파일(HTML·JS)은 누구나 받을 수 있지만 그 안에 카드나 회원 정보는 없다. 모든
> 데이터는 `bridge-session` 이 준 토큰이 있어야 나온다. 파일까지 숨기려면 nginx `auth_request` 로 브릿지 세션을
> 확인한다. 모바일 앱이 쓰는 `/auth/login` 은 그대로 열려 있어야 한다.

### 1-4. 나중에 (선택)

웹 푸시(VAPID) 발송 — 지금 웹은 앱 안 알림 목록만 있다.

---

## 2. nginx 설정 예

nginx 1.24 에서 이 저장소의 배포본으로 동작을 확인한 설정이다. 파일은 `/srv/web/eduapp/` 에 둔다.

```nginx
location = /eduapp { return 301 /eduapp/; }

# 화면 주소(/eduapp/content/12 등)는 파일이 없으면 index.html 이 받는다. 늘 새로 확인시킨다.
location /eduapp/ {
    root /srv/web;
    try_files $uri /eduapp/index.html;
    include /etc/nginx/snippets/daily3min-headers.conf;
    add_header Cache-Control "no-cache" always;
}

# 파일 이름에 내용 해시가 있어 오래 캐시해도 된다. 없는 파일은 반드시 404 로 둔다.
location ~ ^/eduapp/(_expo|assets)/ {
    root /srv/web;
    try_files $uri =404;
    include /etc/nginx/snippets/daily3min-headers.conf;
    add_header Cache-Control "public, max-age=31536000, immutable";
}
```

`/etc/nginx/snippets/daily3min-headers.conf` — 이 CSP 로 `npm run test:web-host` 가 통과한다.

```nginx
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
```

`http { }` 에 형식과 압축을 더한다(이미 있으면 빠진 형식만).

```nginx
types { application/manifest+json webmanifest; font/ttf ttf; }
gzip on; gzip_vary on; gzip_proxied any;
gzip_types application/javascript application/json application/manifest+json font/ttf image/x-icon;
```

- 카드 사진이 외부 주소(`https://…`)이면 그 도메인을 `img-src` 에 더한다.
- 브릿지 Go 서버가 직접 서빙한다면 규칙은 같다: 실제 파일 → 그대로, `_expo/`·`assets/` 의 없는 파일 → 404,
  나머지 `/eduapp/*` → `index.html`(200).

---

## 3. 배포본 만들기

```bash
npm ci
npm run build:web                                     # → dist-web/ (/eduapp, 브릿지 전용)
npm run build:web -- --bridge /login                  # "브릿지로 이동" 버튼이 갈 주소(기본 /)
npm run build:web -- --base /service/daily3min        # 다른 경로에 올릴 때
npm run build:web -- --auth login                     # 시험용: 브릿지 없이 아이디·비밀번호 로그인
npm run test:web-host -- dist-web                     # 격리 서버로 점검(운영 서버에 쓰지 않음)
npm run test:web-learning -- dist-web                 # 학습을 끝까지 풀어 보는 점검(휴대폰 크기 · 끊김 · 만료)
```

기본 빌드는 API 주소를 **지금 열린 도메인**으로 쓰므로 테스트·운영 서버에 같은 폴더를 올려도 된다.

**올리는 순서** — ① `_expo/`·`assets/` 등 나머지 파일 → ② `index.html` → ③ `version.json`.
`version.json` 이 바뀌면 열려 있던 화면에 "새 버전" 안내가 뜬다. 이전 `_expo/`·`assets/` 는 하루쯤 남겨 둔다.
되돌릴 때는 이전 폴더를 다시 올린다(빌드 번호가 낮아 안내는 뜨지 않고, 새로고침하면 적용된다).

웹 업데이트 안내는 빌드 번호가 **올라야** 뜬다. 릴리스(`npm run release`)로 버전을 올린 커밋에서 빌드한다.

## 4. 올린 뒤 확인

1. `https://도메인/eduapp/version.json` 이 JSON 으로 열린다.
2. 브릿지에 **로그인하지 않은 채** `https://도메인/eduapp/settings` 를 주소창에 넣으면 (404 가 아니라)
   "브릿지에서 이용할 수 있어요" 가 뜬다.
3. 브릿지에 로그인하고 메뉴로 연다 → 로그인 없이 시작되고, 사진이 있는 카드가 보인다 → 한 장 학습 → 휴대폰 앱에서도 기록이 보인다.
4. 브릿지에 로그인한 채 앱에서 '데이터 초기화' → **브릿지 로그인은 유지**된다.
5. 15분 넘게 열어 둔 뒤 사진이 있는 카드를 연다 → 끊기지 않고 사진이 보인다.
6. 다른 탭에서 브릿지를 로그아웃한다 → 하루3분ON 도 끝난다(§1-2 ② 가 없으면 15분 안에).
7. 브릿지에 다른 사람으로 로그인해 연다 → 앞사람 이름·기록이 보이지 않는다.

## 5. 웹에서 다른 점

| 기능 | 웹 |
|---|---|
| 학습·복습·통계·커뮤니티·도감·설정 동기화 | 앱과 같다 |
| 학습 시간 알림·푸시 | 안 됨 — 화면에 "모바일 앱에서" 라고 안내 |
| 로그인·로그아웃 | 브릿지에서 한다. 앱에는 '브릿지로 돌아가기' 만 있다 |
| 생체인증 잠금·진동 | 설정에서 숨김 |
| 프로필 사진 변경 | 안 됨 — 앱에서 바꾸도록 안내 |
| 오프라인 | 열어 둔 화면은 끊겨도 기록을 쌓았다 보낸다. **끊긴 상태에서 새로 열 수는 없다** |
| 홈 화면에 추가 | 됨 (HTTPS) |

15분짜리 앱 토큰은 `localStorage` 에 있다(refresh 토큰은 없다). 같은 도메인의 다른 화면에 XSS 가 있으면 앱 토큰도 노출되므로 플랫폼 전체의
CSP 가 중요하다.
