/**
 * 플랫폼과 같은 도메인의 하위 경로에서 웹 앱이 안전하게 도는가.
 *
 *   npm run build:web && npm run test:web-host -- dist-web
 *   (--auth login 으로 만든 배포본이면 브릿지 전용 검사 대신 자체 로그인 검사를 한다)
 *
 * 한 서버가 플랫폼 페이지(/)·앱(/eduapp)·API 를 함께 제공하고, 토큰을 실제로 만료·회전시킨다.
 * 운영 서버에는 아무것도 보내지 않는다. Windows 는 Edge 를 쓰고, 다른 브라우저는 QA_CHROMIUM 에 경로를 준다.
 */
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';

const bundle = resolve(process.argv[2] ?? 'dist-web');
const out = resolve(tmpdir(), 'd3m-web-host'); mkdirSync(out, { recursive: true });
const base = /src="(\/.+?)\/_expo\//.exec(readFileSync(resolve(bundle, 'index.html'), 'utf8'))[1];
const API = '/inner/api/v1';
// docs/WEB_DEPLOY.md 에 적은 정책 그대로 — 여기서 통과해야 문서가 맞다.
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'";
const types = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
const users = Object.fromEntries(['u1', 'u2'].map(id => [id, { id, user_nm: '점검 ' + id, nickname: id, email_addr: id + '@example.test', membership_cd: 'BASIC', role_cd: 'USER', status_cd: 'A', created_at: '2026-10-01T00:00:00Z' }]));
const card = i => ({ id: 'c' + i, category_cd: 'FIELD', sub_category_nm: '전기', title_txt: '분전반 ' + i, image_url: `${API}/cards/images/p${i}`, format_nm: '기초용어형', card_type_cd: 'EXPLANATION', question_txt: '가장 먼저 확인할 위험은?', answer_txt: '충전부 노출', principle_txt: '감전 위험', conclusion_txt: '문을 닫습니다', improvement_txt: '잠금장치', note_txt: '참고', status_cd: 'NEW', difficulty_cd: 'EASY', study_seconds: 30, due_at: null });
const cards = [1, 2, 3, 4].map(card);
const photo = readFileSync(resolve('assets/img/4.jpg'));
let bridgeStatus = 0, sessionCalls = 0;
let serial = 0, refreshes = 0, rejectedRefreshes = 0, remoteBuild = 0;
const settingsWrites = [];
const access = new Map(), refresh = new Map(), versionPaths = new Set();
const issue = id => { const n = ++serial; access.set('a' + n, id); refresh.set('r' + n, id); return { access_token: 'a' + n, refresh_token: 'r' + n }; };
const month = new Date().toISOString().slice(0, 7);
const replies = user => ({
  '/auth/me': user, '/me/faction': { faction_cd: 'frost' }, '/settings': { job: '전기 안전관리', experience: '3년 미만' }, '/cards': cards,
  '/learning/today': { cards: cards.slice(0, 3).map(c => ({ ...c, kind: 'NEW', done: false })), target_count: 3, done_count: 0, difficulty_cd: 'EASY' },
  '/stats': { streak_days: 0, best_streak: 0, total_learned: 0, total_cards: 4, accuracy_rate: 0, due_today: 0, weekly: [], category_breakdown: [], rankings: [] },
  '/community/live': { online_now: 0, studied_today: 0, total_minutes_today: 0, daily_goal_minutes: 3, companions: [], activities: [], leaderboard: [], building: { floor_size: 20000, current: { month, label: '이번 달', problems: 0, floors: 0, winner: '' }, history: [] } },
  '/learning/quota': { limit: 3, used: 0, resets_at: new Date(Date.now() + 864e5).toISOString() }, '/rooftop': { month, floors: 0, my_bricks: 0, history: [] },
  '/feed': [], '/qna': [], '/notifications': [], '/users': [], '/support': [], '/weather/current': { condition: 'clear', observed_at: new Date().toISOString() },
});
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const json = (status, body) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
  if (path.endsWith('/version.json')) versionPaths.add(path);
  if (path.startsWith(API) && path !== base && !path.startsWith(base + '/')) {
    const route = path.slice(API.length);
    let raw = ''; for await (const chunk of req) raw += chunk;
    if (route === '/config' || route === '/health') return json(200, { status: 'ok', maintenance_yn: false });
    if (route === '/auth/bridge-session') {
      sessionCalls++;
      if (bridgeStatus) return json(bridgeStatus, { message: bridgeStatus === 403 ? '이용이 정지된 계정입니다.' : '' });
      // docs/WEB_DEPLOY.md 의 서버 규칙: POST + 전용 헤더 + 같은 Origin + 브릿지 세션 쿠키
      if (req.method !== 'POST' || req.headers['x-requested-with'] !== 'daily3min-web' || req.headers.origin !== origin) return json(403, {});
      const id = /(?:^|; )bridge_sid=(\w+)/.exec(req.headers.cookie ?? '')?.[1];
      if (!users[id]) return json(401, { message: '' });
      return json(200, { access_token: issue(id).access_token, user: users[id] });
    }
    if (route === '/auth/login') return json(200, { ...issue(JSON.parse(raw).username ?? JSON.parse(raw).user_id ?? JSON.parse(raw).id ?? 'u1'), user: users.u2 });
    if (route === '/auth/refresh') {
      const token = JSON.parse(raw).refresh_token, id = refresh.get(token);
      refreshes++;
      if (!id) { rejectedRefreshes++; return json(401, { message: 'reused' }); }
      refresh.delete(token); // 회전형 서버: 한 번 쓴 refresh 토큰은 버린다
      await new Promise(done => setTimeout(done, 250));
      return json(200, issue(id));
    }
    if (route === '/settings' && req.method === 'POST') settingsWrites.push(JSON.parse(raw));
    const id = access.get((req.headers.authorization ?? '').replace('Bearer ', ''));
    if (!id) return json(401, { message: 'expired' });
    if (route.startsWith('/cards/images/')) { res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store' }); return res.end(photo); }
    return json(200, replies(users[id])[route] ?? {});
  }
  if (path === '/') { res.writeHead(200, { 'Content-Type': types['.html'] }); return res.end('<title>플랫폼</title><h1>브릿지 플랫폼</h1>'); }
  if (path !== base && !path.startsWith(base + '/')) return res.writeHead(404).end();
  if (remoteBuild && path === base + '/version.json') return json(200, { version: '9.9.9', buildNumber: remoteBuild, commit: 'x', buildTime: new Date().toISOString() });
  let file = resolve(bundle, '.' + path.slice(base.length));
  if (!file.startsWith(bundle)) return res.writeHead(403).end();
  if (!existsSync(file) || statSync(file).isDirectory()) {
    if (path.includes('/_expo/') || path.includes('/assets/')) return res.writeHead(404).end();
    file = resolve(bundle, 'index.html');
  }
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Content-Security-Policy': CSP });
  res.end(readFileSync(file));
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const origin = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch(process.env.QA_CHROMIUM ? { executablePath: process.env.QA_CHROMIUM } : process.platform === 'win32' ? { channel: 'msedge' } : {});
const errors = [], checks = [];
const pass = name => { checks.push(name); console.log('✓ ' + name); };
/** 플랫폼에 이미 로그인한 브라우저 — 흔한 이름의 키를 플랫폼이 먼저 쓰고 있다. */
const signInBridge = (context, id) => id ? context.addCookies([{ name: 'bridge_sid', value: id, url: origin, httpOnly: true, sameSite: 'Lax' }]) : context.clearCookies();
async function visitor(id, viewport = { width: 1366, height: 800 }) {
  const context = await browser.newContext({ viewport, locale: 'ko-KR' });
  context.setDefaultTimeout(8000);
  const first = await context.newPage();
  await first.goto(origin + '/');
  await signInBridge(context, id);
  const tokens = id && !bridgeOnly ? issue(id) : null;
  await first.evaluate(([user, tokens]) => {
    for (const key of ['accessToken', 'refreshToken', 'notifications', 'collection']) localStorage.setItem(key, 'platform-' + key);
    if (!user) return;
    const put = (key, value) => localStorage.setItem('d3m:' + key, typeof value === 'string' ? value : JSON.stringify(value));
    if (tokens) { put('accessToken', tokens.access_token); put('refreshToken', tokens.refresh_token); put('cachedUser', user); put('session-owner-id', user.id); }
    put('faction', { state: { faction: 'frost' }, version: 0 });
    for (const id of ['u1', 'u2']) put(`daily-learning-welcome:v1:${id}`, { day: new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10), quoteIndex: 0 });
  }, [id ? users[id] : null, tokens]);
  await first.close();
  const open = async path => {
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', m => { if (/Content Security Policy|Refused to/.test(m.text())) errors.push(m.text()); });
    await page.goto(origin + base + path);
    return page;
  };
  return { context, open };
}
/** 이 배포본이 브릿지 전용인가 — 로그인하지 않은 채 열어 보면 안다. */
let bridgeOnly = false;
{
  const context = await browser.newContext(); const page = await context.newPage();
  await page.goto(origin + base + '/');
  await page.getByTestId('bridge-gate').or(page.getByRole('button', { name: '로그인', exact: true })).first().waitFor();
  bridgeOnly = await page.getByTestId('bridge-gate').count() > 0;
  await context.close();
}
const gate = page => page.getByTestId('bridge-gate').waitFor();
const platformIntact = page => page.evaluate(() => ['accessToken', 'refreshToken', 'notifications', 'collection'].every(k => localStorage.getItem(k) === 'platform-' + k));
const bar = page => page.getByTestId('app-tab-bar');
const loadedPhotos = page => page.waitForFunction(() => [...document.images].some(i => i.src.startsWith('blob:') && i.naturalWidth > 0));

try {
  const { context, open } = await visitor('u1');
  const page = await open('/content/c1');
  await bar(page).waitFor(); await loadedPhotos(page);
  pass('깊은 주소로 바로 열기 · 보호된 사진 표시 · CSP 통과');
  const column = await page.getByText('앞면 · 질문').boundingBox();
  assert(column.x > 350, '본문이 전체 폭으로 늘어남');
  await page.waitForTimeout(900); // 등장 효과가 끝난 화면을 남긴다
  await page.screenshot({ path: resolve(out, 'detail-desktop.png') });
  pass('데스크톱에서 카드 상세를 가운데 폭으로 표시');

  await page.getByRole('button', { name: /크게 보기/ }).first().click();
  const scaleOf = () => page.getByTestId('image-viewer-image').evaluate(e => new DOMMatrix(getComputedStyle(e).transform).a);
  await page.mouse.move(683, 400); await page.mouse.wheel(0, -300); await page.waitForTimeout(150);
  assert(await scaleOf() > 1.1, '휠 확대가 동작하지 않음');
  await page.waitForTimeout(400); // react-native-web 은 열림 효과가 끝나야 Esc 를 받는다
  await page.keyboard.press('Escape');
  await page.getByTestId('image-viewer-surface').waitFor({ state: 'detached' });
  pass('사진 휠 확대 · Esc 로 닫기');

  await page.waitForTimeout(3500);
  assert.deepEqual([...versionPaths], [base + '/version.json']);
  pass('깊은 화면에서도 올바른 version.json 으로 새 배포 확인');

  const second = await open('/contents');
  await bar(second).waitFor(); await loadedPhotos(second);
  // 15분이 지난 순간을 되풀이한다 — 탭 사이 경합은 한 번으로 드러나지 않는다.
  const rounds = Number(process.env.QA_REFRESH_ROUNDS ?? 5);
  for (let round = 1; round <= rounds; round++) {
    await page.waitForTimeout(300);
    const [a, b] = [refreshes, rejectedRefreshes];
    access.clear();
    await Promise.all([page, second].map(p => p.reload()));
    await Promise.all([page, second].map(async p => { await bar(p).waitFor(); await loadedPhotos(p); }));
    assert.equal(rejectedRefreshes, b, `${round}번째: 두 탭이 같은 refresh 토큰을 써서 거절당함`);
    if (!bridgeOnly) assert.equal(refreshes - a, 1, `${round}번째: 갱신 ${refreshes - a}회`);
  }
  pass('두 탭이 동시에 만료돼도 갱신은 한 번 · 로그인 유지');

  access.clear(); // 화면은 그대로 두고 만료 — 다음에 여는 사진이 스스로 갱신해야 한다
  await second.getByText('가장 먼저 확인할 위험은?').first().click();
  await second.waitForURL(/\/content\//); await loadedPhotos(second);
  assert.equal(await second.getByText('이미지를 불러올 수 없어요').count(), 0);
  pass('토큰 만료 뒤 여는 사진도 갱신해 표시');

  if (bridgeOnly) {
    assert.equal(refreshes, 0); assert.equal(await page.evaluate(() => localStorage.getItem('d3m:refreshToken')), null);
    await page.evaluate(() => localStorage.setItem('d3m:bookmarks', JSON.stringify({ state: { ids: ['c1'] }, version: 1 })));
    // 브릿지 계정이 바뀐 뒤 열려 있던 화면의 토큰이 만료된다 → 앞사람으로 이어 쓰지 않고 새 사람으로 다시 연다.
    await signInBridge(context, 'u2'); access.clear();
    await second.goto(origin + base + '/contents'); await bar(second).waitFor();
    await page.waitForFunction(() => localStorage.getItem('d3m:session-owner-id') === 'u2');
    await page.waitForTimeout(500); await bar(page).waitFor();
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('d3m:cachedUser')).id), 'u2');
    assert(!(await page.evaluate(() => localStorage.getItem('d3m:bookmarks') ?? '')).includes('c1'), '앞사람 기록이 남음');
    pass('브릿지 계정이 바뀌면 앞사람 기록을 비우고 새 사람으로 시작');

    // 쓰는 도중 브릿지에서 로그아웃 → 토큰이 만료되는 순간 끝난다
    await signInBridge(context, null); access.clear();
    await second.getByText('가장 먼저 확인할 위험은?').first().click({ timeout: 1000 }).catch(() => {}); // 배경 요청이 먼저 끝낼 수도 있다
    await gate(second);
    pass('브릿지에서 로그아웃하면 열려 있던 화면도 끝남');

    // 다른 탭에서 브릿지에 로그인하고 돌아온다
    await signInBridge(context, 'u1');
    await second.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await bar(second).waitFor();
    // 다른 탭도 따라 들어온다. 입장 도중 쿠키를 지우면 그 탭이 (맞게) 모든 탭을 끝내므로 기다린다.
    await page.waitForTimeout(1000); await bar(page).waitFor();
    pass('브릿지에 로그인하고 돌아오면 저절로 입장');

    // 브릿지 로그아웃 버튼이 앱 토큰을 지우면 만료를 기다리지 않고 바로 끝난다(문서의 한 줄)
    await signInBridge(context, null);
    const platform = await context.newPage(); await platform.goto(origin + '/');
    await second.waitForFunction(() => localStorage.getItem('d3m:accessToken'));
    await platform.evaluate(() => localStorage.removeItem('d3m:accessToken'));
    await gate(second); await platform.close();
    pass('브릿지 로그아웃 연동 한 줄로 즉시 종료');
    await signInBridge(context, 'u1'); await second.reload(); await bar(second).waitFor();
    assert(await platformIntact(second));
  } else {
  // 다른 탭에서 다른 사람으로 로그인
  await page.evaluate(([user, tokens]) => {
    localStorage.setItem('d3m:accessToken', tokens.access_token); localStorage.setItem('d3m:refreshToken', tokens.refresh_token);
    localStorage.setItem('d3m:cachedUser', JSON.stringify(user)); localStorage.setItem('d3m:session-owner-id', user.id);
  }, [users.u2, issue('u2')]);
  await second.waitForEvent('load');
  await bar(second).waitFor();
  pass('다른 탭에서 계정이 바뀌면 이 탭도 다시 시작');
  }

  await second.goto(origin + base + '/settings');
  await bar(second).waitFor();
  assert.equal(await second.getByText('생체인증 잠금', { exact: true }).count(), 0);
  const writesBeforeReset = settingsWrites.length;
  await second.getByText(/초기화/).last().click();
  await second.getByRole('button', { name: /초기화/ }).last().click();
  if (bridgeOnly) {
    // 브릿지에는 로그인돼 있으니 초기화 뒤 곧바로 다시 열린다(기록은 서버에 있다).
    await second.waitForURL(url => !url.pathname.endsWith('/settings')); await bar(second).waitFor();
    // 계정 설정(직무 · 경력)은 서버 것을 다시 불러온다 — 빈 값으로 덮어쓰거나 프로필을 다시 묻지 않는다.
    await second.waitForTimeout(3500); await bar(second).waitFor();
    assert(!new URL(second.url()).pathname.endsWith('/learning-profile'), '초기화 뒤 프로필을 다시 묻는다');
    assert(settingsWrites.slice(writesBeforeReset).every(w => w.job && w.experience), '초기화가 서버의 계정 설정을 지움');
  } else {
    await second.getByRole('button', { name: '로그인', exact: true }).waitFor();
    assert.equal(await second.evaluate(() => localStorage.getItem('d3m:accessToken')), null);
    await page.getByRole('button', { name: '로그인', exact: true }).waitFor();
  }
  assert(await platformIntact(second), '플랫폼 저장소가 지워짐');
  pass('데이터 초기화가 플랫폼 로그인 정보를 건드리지 않음');
  await context.close();

  if (bridgeOnly) {
    const outsider = await visitor(null);
    for (const path of ['/', '/settings', '/content/c1', '/login', '/signup']) {
      const p = await outsider.open(path); await gate(p);
      assert.equal(await p.locator('input').count(), 0, path + ' 에 입력칸이 있음');
      assert.equal(await bar(p).count(), 0);
      if (path !== '/') { await p.close(); continue; }
      await p.getByText('브릿지에서 이용할 수 있어요').waitFor();
      await p.waitForTimeout(500); await p.screenshot({ path: resolve(out, 'gate-desktop.png') });
      const calls = sessionCalls; await p.waitForTimeout(1500);
      assert.equal(sessionCalls, calls, '입구가 서버에 되풀이해 묻는다');
      for (const [status, text] of [[403, '이용이 정지된 계정입니다.'], [404, '웹 서비스를 준비하고 있어요'], [503, '브릿지에 연결하지 못했어요']]) {
        bridgeStatus = status; await p.getByRole('button', { name: '다시 확인' }).click(); await p.getByText(text).waitFor();
      }
      bridgeStatus = 0;
      await p.getByRole('button', { name: '브릿지로 이동' }).click(); await p.getByText('브릿지 플랫폼').waitFor();
      await p.close();
    }
    pass('브릿지에 로그인하지 않으면 어떤 주소로도 못 들어가고, 이유를 안내');
    await outsider.context.close();
  }

  // 새 배포 적용이 플랫폼의 캐시·서비스워커 저장소를 지우지 않는가
  const mobile = await visitor('u1', { width: 390, height: 844 });
  remoteBuild = 999999;
  const phone = await mobile.open('/content/c2');
  await phone.evaluate(() => caches.open('platform-cache').then(c => c.put('/x', new Response('1'))));
  await phone.getByRole('button', { name: /업데이트/ }).first().click();
  await phone.waitForURL(/[?&]v=999999/);
  assert.deepEqual(await phone.evaluate(() => caches.keys()), ['platform-cache']);
  assert(new URL(phone.url()).pathname === base + '/content/c2');
  pass('새 버전 적용 시 보던 화면 유지 · 플랫폼 캐시 보존');
  await loadedPhotos(phone); await phone.waitForTimeout(900);
  await phone.screenshot({ path: resolve(out, 'detail-mobile.png') });
  const manifest = await phone.evaluate(async () => { const url = document.querySelector('link[rel=manifest]').href; const m = await (await fetch(url)).json(); return Promise.all(m.icons.map(async i => (await fetch(new URL(i.src, url))).headers.get('content-type'))); });
  assert(manifest.every(type => type === 'image/png'));
  pass('홈 화면 설치용 매니페스트와 아이콘');
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ checks: checks.length, base, out }));
} catch (error) {
  for (const context of browser.contexts()) for (const [i, p] of context.pages().entries()) { await p.screenshot({ path: resolve(out, `failure-${i}.png`) }).catch(() => {}); console.error(p.url()); }
  console.error(errors.slice(0, 5));
  throw error;
} finally {
  await browser.close(); server.close();
}
