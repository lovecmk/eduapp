# 개인맞춤형 학습 호환 계약

Expo SDK 52와 기존 학습 API를 유지한다. 새 백엔드 배포 전에는 기존 오늘의 학습과 SRS 정책이 동작한다.

- 가입·프로필의 직무/경력/관심분야는 선택 입력이다. 회사 직무가 있으면 재입력하지 않는다.
- `POST /inner/api/v1/settings`의 기존 설정에 `job`, `experience`, `interests`를 추가한다. 구버전 서버는 추가 필드를 무시하고 서버가 반환하지 않은 선택 필드는 기기 값을 유지한다.
- `POST /inner/api/v1/progress/grade`의 기존 durable 재전송 경로에 `event_id`, 실제 `last_reviewed_at`, `self_check` (`KNOWN`/`REVIEW`), `perceived_difficulty` (`EASY`/`MEDIUM`/`HARD`)를 보낸다.
- 오늘의 배정은 서버가 결정하며 `kind`를 신규/복습으로 표시한다. `recommend_reason`, `recommend_score`는 선택 필드다.
- 목록 누락·중복 카드·잘못된 목표/완료 건수는 서버 오류로 표시한다. 검증에 실패한 응답은 복습 정책을 변경하지 않는다.
- 이전 계정의 지연 응답은 취소하며, 받은 정책 객체는 복사해서 현재 세션에만 적용한다.
- `personalized=true`와 유효한 `review_policy`가 함께 오면 최초/반복 복습 주기를 적용한다. 로그인이 바뀌거나 구버전 응답이면 기존 SRS로 돌아간다.
- 서버와 공유하는 날짜 키는 KST `YYYY-M-D`이고 월은 기존 계약대로 0부터 시작한다. 시각은 ISO UTC로 전송한다.
- 자유학습도 실제 자가진단·체감난이도 이력에 반영한다. 일일 신규 상한 사용량은 오늘의 학습에서만 보고한다.

## 자동 확인

```powershell
npm test
npm run typecheck
npx expo export --platform web --output-dir dist-audit
npm run test:ui
$env:TZ='UTC'
npx jest --selectProjects logic --runInBand --runTestsByPath src/utils/__tests__/dateKey.test.ts src/data/network/__tests__/personalization.test.ts
Remove-Item Env:TZ
```

통합 감사 보고서는 윈도우 저장소의 `docs/e2e-audit/20261006-audit.md`에 있다. 운영 DB 마이그레이션이나 백엔드 활성화는 이 앱 릴리스에 포함되지 않는다. `main` push 후 기존 APK 워크플로가 버전을 계산하고 릴리스 태그와 APK를 생성하므로 수동으로 중복 태그/빌드를 만들지 않는다.

## 학습운영 v1.1 — 수강신청 · 시간 예산 (2026-12-14)

근거: `하루3분ON_학습운영_개발요구사항_v1.1`. 서버 정본은 `daily3min/service/time_budget_plan.go` · `learning_program.go`.

- 학습방식 우선순위: 코스학습(1, 정해진 순서 100%) › 업종별 학습(2, 신청 업종 80% · 그 밖 20%) › 기본학습(3, 상시 · 취약 분야 60% · 그 밖 40%). 비율은 누적 신규 카드 기준이고 한쪽이 바닥나면 다른 쪽으로 채운다.
- 하루 예산 180초, 신규:복습 = 시간 기준 70:30(126초:54초, 카드 단위 근사), 카드 시간 20/30/40초(옛 60초 카드는 60초로 센다), 최대 9장. 시간이 넘어도 강제 종료하지 않는다.
- 첫 복습은 처음 학습한 날로부터 5일(앱 `FIRST_REVIEW_DAYS`), 다시 헷갈린 카드는 3일. 연체된 복습이 먼저 나온다. 이해했어요(good/easy)는 지금처럼 복습 완료다.
- 신청 시점의 대상 카드 id 를 스냅숏으로 저장하고 진도는 카드 id 로 잇는다. 오늘 학습을 시작하기 전의 신청 · 순서 변경 · 취소 · 프로필 변경은 오늘 편성을 다시 짜고, 시작한 뒤에는 다음 날부터 반영된다. 취소해도 이력과 복습 대상은 남는다.
- 학습 트랙(점검/영어) 선택은 유지한다 — 공개 카드 대부분이 외국어라 문서 그대로 '전체 카드'로 넓히면 점검 학습자에게 영어가 98% 나온다. 신청한 업종 · 코스 카드는 트랙과 무관하게 나온다.
- 앱 화면: 하단 수강신청 탭(수강신청 · 나의 수강현황 · 학습이력 · 맞춤 학습 정보 — 2026-12-24 에 MY · 내 프로필에서 옮김. MY 는 모든 탭의 우측 상단 버튼), HOME 오늘의 학습에 학습방식 · 예상 시간 · 신규/복습 수. 학습 프로필은 취약 분야 → 희망 업종(특별 업종 6개, 보조 가중치 · 자동 신청 없음) 순이고 문서의 '관심 지식 분야' · 설비 선택은 없앴다(`equipment` 는 늘 빈 배열, 서버도 옛 설비 · 일반 업종 값을 무시). 학습 분야(점검/영어) 라디오는 위 이유로 남긴다. 취약 분야는 화재·폭발 중분류라 영어 분야 학습자에게는 비율이 적용되지 않는다(화면 안내에 명시).
- 최초 로그인 학습 프로필(2026-12-15): 직무 · 업무 경력은 필수다. 회원가입에서 받고, 시작하기는 ① 직무 · 경력 → ② 취약 분야 · 희망 업종(선택, 건너뛰기) → ③ 진영 순이다(`LearningProfileFlow`). 진영은 있는데 직무 · 경력이 빈 옛 계정은 계정 설정 복원이 끝난 뒤 HOME 이 `learning-profile` 화면을 한 번 연다. 회사 계정 직무(`jobTitle`)가 있으면 직무 입력을 대신한다.
- 학습이력(2026-12-15): 카드별 처음 학습 · 복습 횟수 · 마지막 · 다음 복습에 더해, 카드를 누르면 학습한 날을 날짜순(처음 학습 → 복습 n회차)으로 펼친다. 출처는 학습 동기화의 날짜별 기록(`SyncSnapshot.History`)이라 기기를 바꿔도 이어진다. 전체 · 복습할 때 · 복습 완료로 거른다.
- 개인화 엔진(2026-12-15): 엔진은 기본학습 자리만 대신한다. 진행 중인 코스 · 업종 신청이 있으면 엔진 대상자라도 v1.1 편성(신청 순서 · 180초)을 받는다. 오늘 개인화 편성을 이미 풀기 시작했으면 다음 학습일부터 바뀐다.
- API: `GET /inner/api/v1/learning/programs`, `POST /learning/enrollments {type_cd,target_id}`, `POST /learning/enrollments/order {type_cd,ids}`, `POST /learning/enrollments/:id/cancel`. 코스는 스튜디오(Tier 1) `/admin/studio/courses` 에서 만든다.

## 학습 프로필 가중치 (2026-12, v1.1 이전 — 기록용)

- 프로필 화면에서 고르는 `weak_areas`(취약 분야 · 중분류 이름), `industries`(희망 업종 · 업종 목록 그대로), `equipment`(희망 설비)를 `POST /inner/api/v1/settings`에 함께 보낸다. 서버는 이 칸을 생략한 옛 앱의 저장에서도 기존 값을 지킨다.
- 기본모드(`/learning/today`)는 그날 처음 편성할 때 이 값과 맞는 신규 카드를 3장 중 최대 2장까지 앞세우고(취약 분야 > 업종 · 설비), 1장은 다른 분야에 남긴다. 그날 편성은 얼려 두므로 바꾼 프로필은 다음 편성부터 반영된다.
- 이유는 `recommend_reason`으로 온다: `WEAKNESS`(취약분야), `INDUSTRY`(희망 업종·설비).
