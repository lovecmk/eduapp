# Expo SDK 52 project

This app is pinned to **Expo SDK 52**. Read the exact versioned docs at
https://docs.expo.dev/versions/v52.0.0/ before writing any code.

## Dependency rules (do NOT break these)

- Every Expo/React Native package must stay on its **SDK 52** version. Do **not**
  bump `expo`, `expo-router`, `react`, or `react-native` to a newer SDK
  individually — the SDK versions are interlocked and a mismatch breaks the
  Metro/CLI startup (e.g. `Cannot find module 'expo-router/internal/routing'`).
- Anchors for SDK 52: `expo ~52.0.x`, `expo-router ~4.0.x`,
  `@expo/metro-runtime ~4.0.x`, `react 18.3.1`, `react-native 0.76.9`.
- To change any Expo dependency version, use `npx expo install <pkg>` (never a
  bare `npm install <pkg>@latest`), then run `npx expo-doctor` and commit the
  updated `package-lock.json`.
- To upgrade the whole SDK deliberately, run `npx expo install --fix` after
  bumping `expo`, then verify with `npx expo-doctor`.

## Fresh clone on another machine

```
npm ci          # installs the exact, committed lockfile — reproducible
npm run web     # or: npx expo start --web --offline
```

`package-lock.json` is committed and authoritative. Always use `npm ci` on a
fresh clone so the locked SDK 52 versions are installed exactly; a loose
`npm install` can drift versions.

## Card learning and release checks

Card reactions belong on the back face (`CardReactionBar`); there is no separate difficulty popup
(`CardDifficultyAsk` was removed 2026-12-17). The back face has three rating buttons that are the grade
(`src/domain/cardRating.ts`): 어려워요 → again, 보통이에요 → hard, 쉬워요 → easy; only 쉬워요 leaves review
through `personalReviewPolicy`. Keep the immutable first decision separate from the latest SRS grade, and
preserve it when merging newer server schedules. Never infer the first decision from a multi-review last grade.
Review detail is read-only for difficulty. Below the back face the order is field tips (`CardTips`) →
one disabled "처음 고른 난이도" row (`CardDifficultyPoll`) that highlights only the immutable first decision,
mapping legacy grades through `ratingOfGrade` (good → 쉬워요), never the latest grade. First decisions
made on the old two-button screen also name the original button in the note (`legacyChoiceLabel`).
Never grade or vote from that screen. Actual learning flow retains its SRS scheduling.
`total_learned` currently counts MASTERED cards, so UI labels must describe current completion,
not lifetime learning attempts. Run `npm run test:card-ui -- <web-export>` for these flows.

Follow README release rules. Since 2026-10-16 use `npm run release` from clean main: bump with
`node scripts/bump-version.mjs`, commit the three version files, run local tests and Expo SDK 52/Gradle
APK build, verify package/versionCode and the existing signing certificate, tag `vX.Y.Z-<short SHA>`,
atomically push main plus that new tag, then upload artifacts/checksums/provenance to a draft GitHub
Release and publish after verification. Do not push main alone. Hosted APK/web/OTA workflows are
manual fallbacks only. Keep existing debug signing compatibility; do not generate a new key.
The certificate baseline belongs in ignored `.release-config.local` or process environment. Never
store GitHub tokens in files/logs. Use `npm run release -- --dry-run` for preflight, or
`npm run release:local -- <current-tag> --publish-only` to resume verified existing artifacts after
upload failure. Never overwrite tags or published assets. Preserve version commits after a build
failure and resume that version with `npm run release -- --resume` instead of bumping again. Use JDK 17
for the RN Gradle toolchain. An ignored local javaHome/Windows ROOT option may handle this PC's
corporate CA without disabling TLS checks or changing global Java configuration. See README.
Keep Java auto-options out of Android build subprocesses: their launcher stderr causes AGP Prefab
to report a false CXX1210. Pass memory/TLS settings through Gradle JVM arguments instead; do not
change NDK/SDK dependencies to work around that stderr parser issue.
Windows needs Ninja 1.12+ in SDK CMake 3.22.1/bin for Reanimated's long generated paths.
Regenerate the JS release bundle even when sources are unchanged: build metadata comes from
process environment and must not retain a previous commit SHA through Gradle output caching.
Expo SDK 52 disables Metro reset-cache in CI mode. Use CI=0 only for the native build, clear
eager bundle reuse, and verify the resulting JS bundle contains HEAD and the production API
before publishing. Tests/prebuild remain non-interactive CI mode.

Preserve the API canonical taxonomy_category_cd/nm separately from the four learning aggregate areas. CategoryTrail uses the canonical name when available; old servers retain aggregate fallback. Never guess unknown codes as electrical hazards. Do not reapply the retired project-taxonomy overwrite SQL.

## Web app rules

The web build is hosted on the same domain as the KFPA bridge platform (see docs/WEB_DEPLOY.md), so
localStorage, Cache Storage and service workers are shared. Import AsyncStorage only from
`src/data/storage/appStorage` (web keys get the `d3m:` prefix) and never clear domain-wide storage.
The web build has no login form: `BridgeGate` exchanges the bridge session cookie through
`POST /auth/bridge-session` (`src/data/network/bridgeAuth.ts`), stores no refresh token, and fails closed when the
bridge cannot confirm the user. Native auth must stay unaffected (`bridgeAuth.enabled` is false there).
Render card photos with `components/ui/CardImage`, which renews an expired token once. Keep
`app.json`/`app.config.js` unchanged for web-only needs: they feed the OTA native hash. Use
`npm run build:web -- --base /path` for another path. After web-facing changes run
`npm run build:web && npm run test:web-host -- dist-web && npm run test:web-learning -- dist-web`.
People mainly open the web app at phone size: check 360-430px widths at the height left by the browser bars.
