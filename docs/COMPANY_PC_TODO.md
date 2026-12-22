# 회사 PC 에서 할 일 — 웹 서비스 열기

작성 2026-12-22. 앱 코드는 `main` 에 들어 있다. 아래는 회사 PC·사내망·브릿지 저장소가 있어야 하는 일이다.
위에서부터 하면 된다. **1 과 2 는 서로 기다리지 않아도 되고**, 웹은 2 → 3 → 4 가 모두 끝나야 열린다.

## 0. 준비

- [ ] `git checkout main` → `git pull` → `npm ci`
- [ ] `npm run verify` — 타입 검사와 전체 테스트

## 1. 모바일 앱 릴리스

이번 변경에는 앱에도 들어가는 것이 있다: 토큰이 만료된 뒤에도 카드 사진을 다시 받고, 태블릿처럼 넓은 화면에서
상세·약관·로그인이 늘어나지 않는다. 로그인 방식은 그대로다. 네이티브 구성이 바뀌지 않아 OTA 로도 나간다.

- [ ] `npm run release -- --dry-run`
- [ ] `npm run release` — 버전을 올리고 APK·태그·OTA 까지 한 번에
- [ ] 실제 휴대폰에서: 로그인 유지, 사진 카드, 확대 보기, 로그아웃 → 다시 로그인

클라우드에서 확인하지 못한 화면 검사 6개는 여기서 돌린다. 클라우드의 브라우저가 구버전이라 이번 변경 전 코드에서도
같은 자리에서 멈췄다. 회사 PC 에서도 실패하면 진짜 문제다.

- [ ] `npx expo export --platform web --output-dir dist` 다음, 아래를 하나씩 `node scripts/qa/<이름>.mjs dist`
  - `account-restore-check` · `daily-welcome-check` · `home-quote-check`
  - `learning-completion-check` · `learning-calendar-check` · `new-first-calendar-check`

## 2. 브릿지 저장소 — 완료(2026-12-23, dev push)

- [x] 백엔드 `49f8d22ec` · 프론트(`FE/bridge`) `e59309baf`. 내용은 [WEB_DEPLOY.md](./WEB_DEPLOY.md) §1
- [ ] 운영 배포(백엔드 · 브릿지 프론트) — 배포 담당자

## 3. 웹 배포본 만들기

1 의 릴리스를 마친 `main` 에서 만든다. 웹의 "새 버전" 안내는 빌드 번호가 올라야 뜨기 때문이다.

- [ ] `npm run build:web` → `dist-web/` (경로가 `/eduapp` 이 아니면 `-- --base /경로`)
- [ ] `npm run test:web-host -- dist-web` — 14개 통과

## 4. 서버에 올리기

- [ ] 경로 확정 — 기본 `/eduapp`, 브릿지 화면 주소와 겹치지 않는지
- [ ] nginx 설정 ([WEB_DEPLOY.md](./WEB_DEPLOY.md) §2) → `nginx -t`
- [ ] **테스트 서버 먼저**: 백엔드(2) → 웹 파일(3) → 메뉴 링크 순서. 메뉴를 먼저 열면 "준비하고 있어요" 만 보인다
- [ ] [WEB_DEPLOY.md](./WEB_DEPLOY.md) §4 점검표 7개
- [ ] 운영 서버에 같은 순서로

## 5. 결정할 것

- [ ] **GitHub 저장소 공개 여부.** `lovecmk/eduapp` 이 지금 공개(public)다. 문서에는 공개로 바꾸지 않는다고 적혀 있다.
      의도한 것이 아니면 Settings → General → Danger Zone 에서 비공개로 바꾼다.
