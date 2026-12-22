# 웹 서비스 — 브릿지 플랫폼에 올리기

작성 2026-12-22 · 서버(브릿지)·인프라 담당자용

앱 코드는 준비돼 있다. `npm run build:web` 이 만든 폴더를 **브릿지와 같은 도메인의 하위 경로**에
올리면 휴대폰·PC 브라우저에서 같은 계정, 같은 API, 같은 학습 기록으로 쓸 수 있다.

```
https://bridge.kfpa.or.kr/eduapp/          ← 이 저장소의 웹 배포본(정적 파일)
https://bridge.kfpa.or.kr/inner/api/v1/…   ← 이미 운영 중인 앱 API (변경 없음)
```

> 이 저장소에서는 브릿지 코드와 운영 서버를 볼 수 없다. 아래 '확인' 항목은 앱 쪽에서 추정한
> 위험이므로 담당자가 실제 설정과 대조해야 한다.

---

## 1. 서버·브릿지에서 할 일

### 꼭 해야 하는 것

| # | 할 일 | 하지 않으면 |
|---|---|---|
| 1 | **주소 정하기.** 기본은 `/eduapp`. 플랫폼 화면 주소와 겹치지 않아야 한다. 다른 경로를 원하면 §3 처럼 빌드한다 | 플랫폼 화면이 대신 뜬다 |
| 2 | **정적 파일 서빙 + 화면 주소 처리.** 없는 경로는 `index.html`, 없는 `_expo/`·`assets/` 파일은 404 (§2) | 새로고침·링크 공유가 404 |
| 3 | **압축과 캐시.** JS·글꼴 gzip, `index.html`·`version.json` 은 `no-cache` (§2) | 첫 화면이 4.3MB(압축 시 1.1MB) · 새 버전이 안 보임 |
| 4 | **앱 API 는 Bearer 토큰만 인정하는지 확인.** 같은 도메인이라 브라우저가 브릿지 쿠키(`access_token_mybrdg`)를 앱 API 에도 함께 보낸다 | 토큰이 만료됐을 때 쿠키의 사람으로 처리되면 **학습 기록이 다른 사람에게 붙는다**. 쿠키로 쓰기가 되면 CSRF 에도 열린다 |
| 5 | **속도 제한 기준 바꾸기.** 계약서상 `/auth/*` 는 **IP 당 분당 20회**, 전체는 분당 240회/호출자다. 사무실 PC 는 여러 명이 공인 IP 하나를 쓰고, 웹은 화면을 열 때마다 `/auth/me` 를 부른다 | 한 사무실에서 1분에 20번만 열려도 429 로 막힌다. `/auth/me`·`refresh` 와 로그인한 요청은 **사용자 ID** 로 세고, IP 제한은 `login` 같은 무인증 경로에만 둔다 |
| 6 | **플랫폼에 들어가는 메뉴·링크** 추가 | 주소를 아는 사람만 쓴다 |

### 확인만 하면 되는 것

- **플랫폼 로그아웃이 `localStorage.clear()` 를 부르는가.** 그러면 앱도 함께 로그아웃된다(기록은
  서버에 있어 잃지 않는다). 원치 않으면 플랫폼 키만 지우게 바꾼다. 앱의 키는 모두 `d3m:` 로 시작한다.
- **플랫폼에 서비스워커(PWA)가 있는가.** 범위가 `/` 이면 `/eduapp/`·`/inner/` 요청까지 가로챈다. 제외한다.
- **refresh 토큰을 재사용하면 전체 세션을 끊는가.** 갱신 응답을 받기 직전에 새로고침하면 정상 사용자도
  같은 토큰을 한 번 더 낸다. 직전 토큰을 **10~30초쯤 유예**하면 갑작스러운 로그아웃이 없어진다.
- **보안 헤더(CSP).** 플랫폼 전체에 CSP 가 걸려 있으면 §2 의 정책이 필요하다. 사진을 `blob:` 으로
  그리므로 `img-src` 와 `connect-src` 에 `blob:` 이 있어야 한다.
- **HTTPS.** 평문 테스트 서버(`http://test.inplat.org:8090`)에서도 화면은 뜨지만, 브라우저가 탭 간 잠금과
  홈 화면 설치를 막는다. 여러 탭·설치 시험은 HTTPS 에서 한다.

### 있으면 좋은 것 (새 개발)

| 우선 | 내용 | 효과 |
|---|---|---|
| 1 | **자동 로그인(SSO).** 브릿지에 로그인한 사람이 앱에서 다시 로그인하지 않게, 세션 쿠키를 앱 토큰으로 바꿔 주는 API (아래 제안) | 지금은 브릿지 계정으로 **한 번 더 로그인**해야 한다 |
| 2 | 웹 푸시(VAPID) 발송 | 지금 웹은 앱 안 알림 목록만 있다 |

SSO 제안 — 아직 **서버·앱 모두 구현 전**이다. 형식이 정해지면 앱에 붙인다.

```jsonc
// POST /inner/api/v1/auth/bridge-session   (본문 없음, access_token_mybrdg 쿠키로 확인)
// 200 — POST /auth/login 과 같은 응답
{ "access_token": "...", "refresh_token": "...", "user": { /* UserDTO */ } }
// 401 — 브릿지에 로그인하지 않음 → 앱은 평소 로그인 화면을 보여 준다
```

쿠키로 동작하는 유일한 앱 API 이므로 **`Origin` 이 같은 도메인인지 검사**하고, 이용 정지(`able == false`)와
등급은 로그인과 똑같이 확인해야 한다.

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
- 새 창·링크로 여는 것을 권한다. 플랫폼 화면에 `iframe` 으로 넣는 것도 같은 도메인이면 된다.

---

## 3. 배포본 만들기

```bash
npm ci
npm run build:web                                     # → dist-web/ (/eduapp, 같은 도메인의 API)
npm run build:web -- --base /service/daily3min        # 다른 경로에 올릴 때
npm run build:web -- --api https://bridge.kfpa.or.kr  # 다른 도메인에 올릴 때만 — 서버에 CORS 필요
npm run test:web-host -- dist-web                     # 격리 서버로 점검(운영 서버에 쓰지 않음)
```

기본 빌드는 API 주소를 **지금 열린 도메인**으로 쓰므로 테스트·운영 서버에 같은 폴더를 올려도 된다.

**올리는 순서** — ① `_expo/`·`assets/` 등 나머지 파일 → ② `index.html` → ③ `version.json`.
`version.json` 이 바뀌면 열려 있던 화면에 "새 버전" 안내가 뜬다. 이전 `_expo/`·`assets/` 는 하루쯤 남겨 둔다.
되돌릴 때는 이전 폴더를 다시 올린다(빌드 번호가 낮아 안내는 뜨지 않고, 새로고침하면 적용된다).

웹 업데이트 안내는 빌드 번호가 **올라야** 뜬다. 릴리스(`npm run release`)로 버전을 올린 커밋에서 빌드한다.

## 4. 올린 뒤 확인

1. `https://도메인/eduapp/version.json` 이 JSON 으로 열린다.
2. `https://도메인/eduapp/settings` 를 주소창에 바로 넣으면 (404 가 아니라) 로그인 화면이 뜬다.
3. 브릿지 계정으로 로그인 → 사진이 있는 카드가 보인다 → 한 장 학습 → 휴대폰 앱에서도 기록이 보인다.
4. 브릿지에 로그인한 채 앱에서 '데이터 초기화' → **브릿지 로그인은 유지**된다.
5. 15분 넘게 열어 둔 뒤 사진이 있는 카드를 연다 → 로그아웃되지 않고 사진이 보인다.

## 5. 웹에서 다른 점

| 기능 | 웹 |
|---|---|
| 학습·복습·통계·커뮤니티·도감·설정 동기화 | 앱과 같다 |
| 학습 시간 알림·푸시 | 안 됨 — 화면에 "모바일 앱에서" 라고 안내 |
| 생체인증 잠금·진동 | 설정에서 숨김 |
| 프로필 사진 변경 | 안 됨 — 앱에서 바꾸도록 안내 |
| 오프라인 | 열어 둔 화면은 끊겨도 기록을 쌓았다 보낸다. **끊긴 상태에서 새로 열 수는 없다** |
| 홈 화면에 추가 | 됨 (HTTPS) |

토큰은 `localStorage` 에 있다. 같은 도메인의 다른 화면에 XSS 가 있으면 앱 토큰도 노출되므로 플랫폼 전체의
CSP 가 중요하다. 완전히 나누려면 별도 하위 도메인(예: `learn.kfpa.or.kr`)에 앱과 `/inner/api/v1` 프록시를
함께 두면 된다 — 같은 빌드가 그대로 돌고 CORS 도 필요 없다.
