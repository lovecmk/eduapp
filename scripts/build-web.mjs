#!/usr/bin/env node
/**
 * 웹 배포본 만들기 — 결과 폴더를 웹 서버의 해당 경로에 그대로 올리면 된다.
 *
 *   npm run build:web                              # /eduapp, 같은 도메인의 API
 *   npm run build:web -- --base /daily3min         # 다른 하위 경로
 *   npm run build:web -- --bridge /login           # 로그인 안내가 보낼 브릿지 주소(기본 /)
 *   npm run build:web -- --auth login              # 시험용: 브릿지 없이 아이디·비밀번호 로그인
 *
 * 기본은 브릿지 전용이다 — 앱에 로그인 화면이 없고 브릿지에 로그인한 사람만 들어간다.
 *
 * app.json 의 baseUrl 은 OTA 네이티브 해시에 들어가므로(scripts/release-ota.mjs) 파일을
 * 영구히 바꾸지 않는다. 다른 경로로 만들 때만 잠시 바꿨다가 반드시 되돌린다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readReleaseVersion, releaseEnvironment } from './lib/release-env.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const appJson = path.join(root, 'app.json');

export function parseArgs(argv, defaultBase) {
  const options = { base: defaultBase, api: 'same-origin', auth: 'bridge', bridge: '/', out: 'dist-web' };
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i].replace(/^--/, '');
    if (!argv[i].startsWith('--') || !(key in options) || !argv[i + 1]) throw new Error(`알 수 없는 옵션입니다: ${argv[i]} (사용: --base --bridge --auth --api --out)`);
    options[key] = argv[i + 1];
  }
  if (!/^(\/[A-Za-z0-9_-]+)+$/.test(options.base)) throw new Error('--base 는 /daily3min 처럼 / 로 시작하는 하위 경로여야 합니다.');
  if (options.api !== 'same-origin') {
    const url = new URL(options.api);
    if (!['https:', 'http:'].includes(url.protocol) || url.pathname !== '/' || url.search || url.username) throw new Error('--api 는 https://도메인 까지만 적습니다.');
    options.api = url.origin;
  }
  if (!['bridge', 'login'].includes(options.auth)) throw new Error('--auth 는 bridge 또는 login 입니다.');
  if (!/^\/(?!\/)/.test(options.bridge)) throw new Error('--bridge 는 /login 처럼 같은 도메인의 경로여야 합니다.');
  // 브릿지 쿠키는 같은 도메인으로만 실린다.
  if (options.auth === 'bridge' && options.api !== 'same-origin') throw new Error('브릿지 전용 빌드는 --api 를 쓸 수 없습니다(--auth login 과 함께만).');
  return options;
}

/** 내보낸 index.html 의 고정 경로를 실제 경로로 바꾼다(스크립트·favicon 은 Expo 가 이미 바꿨다). */
export const rebaseHtml = (html, from, to) => (from === to ? html : html.replaceAll(`="${from}/`, `="${to}/`));

function main() {
  const original = fs.readFileSync(appJson, 'utf8');
  const defaultBase = JSON.parse(original).expo.experiments.baseUrl;
  const { base, api, auth, bridge, out } = parseArgs(process.argv.slice(2), defaultBase);
  const outDir = path.resolve(root, out);
  const manifest = readReleaseVersion(root);
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  const env = releaseEnvironment(manifest, commit);
  if (api === 'same-origin') env.EXPO_PUBLIC_WEB_SAME_ORIGIN = 'true';
  else env.EXPO_PUBLIC_API_BASE_URL = api;
  env.EXPO_PUBLIC_WEB_AUTH = auth;
  env.EXPO_PUBLIC_WEB_BRIDGE_HOME = bridge;
  // SDK 52 는 CI 모드에서 --clear 를 무시한다. 이전 설정이 박힌 번들을 다시 쓰지 않게 한다.
  env.CI = '0';

  const restore = () => { if (base !== defaultBase) fs.writeFileSync(appJson, original); };
  const stop = () => { restore(); process.exit(1); };
  process.once('SIGINT', stop).once('SIGTERM', stop);
  try {
    if (base !== defaultBase) {
      const config = JSON.parse(original);
      config.expo.experiments.baseUrl = base;
      fs.writeFileSync(appJson, JSON.stringify(config, null, 2) + '\n');
    }
    execFileSync(process.execPath, [path.join(root, 'node_modules/expo/bin/cli'), 'export', '--platform', 'web', '--output-dir', outDir, '--clear'], { cwd: root, env, stdio: 'inherit' });
  } finally {
    restore();
  }

  const index = path.join(outDir, 'index.html');
  const html = rebaseHtml(fs.readFileSync(index, 'utf8'), defaultBase, base);
  fs.writeFileSync(index, html);
  for (const [, url] of html.matchAll(/(?:src|href)="(\/[^"]+)"/g)) {
    if (!url.startsWith(`${base}/`) || !fs.existsSync(path.join(outDir, url.slice(base.length)))) throw new Error(`index.html 이 없는 파일을 가리킵니다: ${url}`);
  }
  console.log(`\n웹 배포본: ${outDir}\n  입장 ${auth === 'bridge' ? `브릿지 전용 (안내 → ${bridge})` : '아이디·비밀번호 (시험용)'}\n  경로 ${base}/ · API ${api === 'same-origin' ? '같은 도메인' : api} · v${manifest.version} (build ${manifest.buildNumber})\n  서버 설정: docs/WEB_DEPLOY.md`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
