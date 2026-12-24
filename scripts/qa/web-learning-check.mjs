/**
 * 브라우저에서 학습이 끝까지 되는가 — 카드 유형 · 입력 방법 · 화면 크기 · 끊김 · 만료.
 *
 *   npm run build:web && npm run test:web-learning -- dist-web
 *
 * 브릿지 전용 배포본을 격리 서버에 올려 실제로 카드를 푼다. 서버가 받은 채점을 세어
 * 빠지거나 두 번 들어간 기록이 없는지 본다. 운영 서버에는 아무것도 보내지 않는다.
 * 일부만: QA_ONLY=keyboard,offline
 */
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';

const bundle = resolve(process.argv[2] ?? 'dist-web');
const out = resolve(tmpdir(), 'd3m-web-learning'); mkdirSync(out, { recursive: true });
const base = /src="(\/.+?)\/_expo\//.exec(readFileSync(resolve(bundle, 'index.html'), 'utf8'))[1];
const API = '/inner/api/v1';
const types = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
const photo = readFileSync(resolve('assets/img/4.jpg'));
const long = '분전반의 충전부가 노출되면 감전과 단락 위험이 커집니다. '.repeat(24) + '해설의마지막문장입니다.';
const common = { category_cd: 'FIELD', sub_category_nm: '전기', format_nm: '기초용어형', answer_txt: '정답', principle_txt: long, conclusion_txt: '문을 닫고 잠급니다.', improvement_txt: '잠금장치를 설치합니다.', note_txt: '참고 사항', difficulty_cd: 'EASY', study_seconds: 30, due_at: null };
const cards = [
  { ...common, id: 'explain', title_txt: '분전반 점검', card_type_cd: 'EXPLANATION', image_url: `${API}/cards/images/p1`, situation_txt: '현장에서 분전반 문이 열려 있습니다. '.repeat(6), question_txt: '사진에서 먼저 확인할 위험은?' },
  { ...common, id: 'ox', title_txt: '소화기', card_type_cd: 'OX', format_nm: 'OX형', question_txt: '소화기는 매월 점검한다?', choices: ['O', 'X'], answer_index: 0, answer_txt: 'O' },
  { ...common, id: 'choice', title_txt: '원칙', card_type_cd: 'CHOICE', format_nm: '현장판단형', situation_txt: '분전반에서 타는 냄새가 납니다.', image_url: `${API}/cards/images/p2`, question_txt: '가장 먼저 할 일은?', choices: ['전원을 차단한다', '물을 뿌린다', '문을 연다'], answer_index: 0, answer_txt: '전원을 차단한다' },
  { ...common, id: 'order', title_txt: '순서', card_type_cd: 'ORDER', format_nm: '순서맞추기형', question_txt: '점검 순서대로 고르세요', choices: ['점검 결과 입력', '입력 내용 확인', '보고서 저장'] },
  { ...common, id: 'match', title_txt: '연결', card_type_cd: 'MATCH', format_nm: '짝맞추기형', question_txt: '알맞은 짝을 고르세요', choices: ['가연물 | 타는 물질', '산소 | 태우는 기체', '점화원 | 불을 붙이는 에너지'] },
];
const ids = cards.map(card => card.id);
const states = new Map(), access = new Map();
let serial = 0;
/** 사용자마다 따로 — 시나리오를 나란히 돌려도 서로 섞이지 않는다. */
function stateOf(id) {
  if (!states.has(id)) states.set(id, { grades: [], keys: new Set(), srs: {}, history: {}, build: 0, imageStatus: 200, gradeStatus: 200, deck: ids });
  return states.get(id);
}
const userOf = id => ({ id, user_nm: id.startsWith('swipe') ? '원진섭' : '점검 ' + id, nickname: id, email_addr: id + '@example.test', membership_cd: 'BASIC', role_cd: 'USER', status_cd: 'A', created_at: '2026-10-01T00:00:00Z' });
const kst = () => { const at = new Date(Date.now() + 9 * 3600000); return `${at.getUTCFullYear()}-${at.getUTCMonth()}-${at.getUTCDate()}`; };
const month = new Date().toISOString().slice(0, 7);
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const json = (status, body) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };
  const cookieId = /(?:^|; )bridge_sid=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1];
  if (path.startsWith(API)) {
    const route = path.slice(API.length);
    let raw = ''; for await (const chunk of req) raw += chunk;
    if (route === '/config' || route === '/health') return json(200, { status: 'ok', maintenance_yn: false });
    if (route === '/auth/bridge-session') {
      if (!cookieId || stateOf(cookieId).signedOut) return json(401, {});
      const token = 'a' + ++serial; access.set(token, cookieId);
      return json(200, { access_token: token, user: userOf(cookieId) });
    }
    const id = access.get((req.headers.authorization ?? '').replace('Bearer ', ''));
    if (!id) return json(401, {});
    const state = stateOf(id), done = card => (state.history[kst()] ?? []).includes(card.id);
    const shown = state.deck.map(cardId => cards.find(card => card.id === cardId)).map(card => ({ ...card, status_cd: state.srs[card.id] ? (state.srs[card.id].last_grade === 'easy' ? 'MASTERED' : 'LEARNING') : 'NEW' }));
    if (route.startsWith('/cards/images/')) { if (state.imageStatus !== 200) return json(state.imageStatus, {}); res.writeHead(200, { 'Content-Type': 'image/jpeg' }); return res.end(photo); }
    if (route === '/progress/grade') {
      if (state.endOnGrade) { state.signedOut = true; for (const [token, owner] of access) if (owner === id) access.delete(token); return json(401, {}); }
      if (state.gradeStatus !== 200) return json(state.gradeStatus, {});
      const body = JSON.parse(raw), key = req.headers['idempotency-key'];
      if (!state.keys.has(key)) {
        state.keys.add(key); state.grades.push(body);
        state.srs[body.card_id] = { box: body.box, ease: body.ease, due_at: body.due_at, reps: body.reps, lapses: body.lapses, last_grade: body.grade, last_reviewed_at: body.last_reviewed_at, last_quiz: body.quiz_result };
        state.history[kst()] = [...new Set([...(state.history[kst()] ?? []), body.card_id])];
      }
      return json(200, {});
    }
    const bodies = {
      '/auth/me': userOf(id), '/me/faction': { faction_cd: 'frost' }, '/settings': { job: '전기 안전관리', experience: '3년 미만' }, '/cards': shown,
      '/progress': { cards: state.srs, history: state.history, attendance: {}, daily_goals: {} },
      '/learning/today': { day: kst(), cards: shown.map(card => ({ ...card, kind: 'NEW', done: done(card) })), target_count: shown.length, done_count: shown.filter(done).length, difficulty_cd: 'EASY' },
      '/learning/quota': { limit: 9, used: shown.filter(done).length, resets_at: new Date(Date.now() + 864e5).toISOString() },
      '/stats': { streak_days: 0, best_streak: 0, total_learned: 0, total_cards: 5, accuracy_rate: 0, due_today: 0, weekly: [], category_breakdown: [], rankings: [] },
      '/community/live': { online_now: 0, studied_today: 0, total_minutes_today: 0, daily_goal_minutes: 3, companions: [], activities: [], leaderboard: [], building: { floor_size: 20000, current: { month, label: '이번 달', problems: 0, floors: 0, winner: '' }, history: [] } },
      '/rooftop': { month, floors: 0, my_bricks: 0, history: [] }, '/feed': [], '/qna': [], '/notifications': [], '/users': [], '/support': [], '/weather/current': { condition: 'clear', observed_at: new Date().toISOString() },
    };
    return json(200, bodies[route] ?? (route.endsWith('/tips') ? [] : {}));
  }
  if (path === '/') { res.writeHead(200, { 'Content-Type': types['.html'] }); return res.end('<title>브릿지</title><h1>브릿지 플랫폼</h1>'); }
  if (path === base + '/version.json') return json(200, { version: '9.9.9', buildNumber: cookieId ? stateOf(cookieId).build : 0, commit: 'x', buildTime: new Date().toISOString() });
  if (!path.startsWith(base)) return res.writeHead(404).end();
  let file = resolve(bundle, '.' + path.slice(base.length));
  if (!file.startsWith(bundle) || !existsSync(file) || statSync(file).isDirectory()) file = resolve(bundle, 'index.html');
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' }); res.end(readFileSync(file));
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const origin = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch(process.env.QA_CHROMIUM ? { executablePath: process.env.QA_CHROMIUM } : process.platform === 'win32' ? { channel: 'msedge' } : {});

const contexts = new Map(); // 실패했을 때 그 시나리오의 화면을 남긴다
async function open(id, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, locale: 'ko-KR', ...options });
  context.setDefaultTimeout(6000);
  await context.addCookies([{ name: 'bridge_sid', value: id, url: origin, httpOnly: true, sameSite: 'Lax' }]);
  await context.addInitScript(({ id, settings }) => {
    const put = (key, value) => { if (localStorage.getItem('d3m:' + key) === null) localStorage.setItem('d3m:' + key, JSON.stringify(value)); };
    put('faction', { state: { faction: 'frost' }, version: 0 });
    put('app-settings', { state: { themeMode: 'light', fontScale: 'medium', job: '전기 안전관리', experience: '3년 미만', ...settings }, version: 2 });
    put(`daily-learning-welcome:v1:${id}`, { day: new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10), quoteIndex: 0 });
  }, { id, settings: options.settings });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push(m.text().slice(0, 300)); });
  if (options.keep !== false) contexts.set(id, page);
  return { id, context, page, errors, state: stateOf(id), ...tools(page) };
}
function tools(page) {
  const front = page.getByTestId('learning-card-front'), back = page.getByTestId('learning-card-back');
  const flip = page.getByRole('button', { name: '카드 뒤집기', exact: true });
  const rating = name => page.getByTestId('card-rating-buttons').getByRole('button', { name, exact: true });
  const study = async () => { await page.goto(origin + base + '/cards'); await front.waitFor(); await page.waitForTimeout(500); };
  const current = async () => { const text = await front.innerText(); return cards.find(card => text.includes(card.question_txt))?.id; };
  /** 앞면 문제를 정답으로 푼다. act 는 누르는 방법(마우스 · 터치 · 키보드). */
  const solve = async (id, act = target => target.click()) => {
    const press = (name, exact = true) => act(front.getByRole('button', { name, exact }));
    if (id === 'ox') await press('O');
    if (id === 'choice') await press(/전원을 차단한다/, false);
    if (id === 'order') { for (const text of cards[3].choices) await press(text); await press('정답 확인'); }
    if (id === 'match') { for (const line of cards[4].choices) { const [left, right] = line.split(' | '); await press(new RegExp('^' + left), false); await press(right); } await press('정답 확인'); }
    if (id !== 'explain') await front.getByText(/정답이에요/).waitFor();
  };
  /** 아래에 가려진 내용이 있으면 '더 있어요'가 보이고, 없으면 보이지 않아야 한다. */
  const hinted = async label => {
    const seen = await front.evaluate(card => {
      const body = card.querySelector('[data-testid$=-scroll]');
      const hint = [...card.querySelectorAll('div')].find(node => !node.childElementCount && node.textContent.startsWith('더 있어요'));
      let opacity = hint ? 1 : 0; for (let node = hint; node && node !== card; node = node.parentElement) opacity *= +getComputedStyle(node).opacity;
      return { hidden: body.scrollHeight - body.clientHeight - body.scrollTop, opacity };
    });
    if (seen.hidden > 30) assert(seen.opacity > 0.5, `${label}: 아래에 ${seen.hidden}px 가려졌는데 안내가 없음`);
    if (seen.hidden < 2) assert(seen.opacity < 0.5, `${label}: 더 볼 것이 없는데 안내가 있음`);
  };
  const settle = () => page.waitForTimeout(480);
  const one = async (name = '쉬워요') => {
    const id = await current(); await solve(id); await settle(); await flip.click(); await settle();
    await rating(name).click(); await page.waitForTimeout(650); return id;
  };
  const finished = () => page.getByText('학습 완료!', { exact: true });
  return { hinted, front, back, flip, rating, study, current, solve, settle, one, finished };
}
const until = async (check, message, ms = 8000) => { const end = Date.now() + ms; while (!check()) { assert(Date.now() < end, message()); await new Promise(done => setTimeout(done, 50)); } };
const exactly = (state, expected = ids) => until(() => state.grades.length >= expected.length, () => `서버가 받은 채점 ${state.grades.map(g => g.card_id)} / 기대 ${expected}`)
  .then(() => assert.deepEqual(state.grades.map(g => g.card_id).sort(), [...expected].sort(), '채점이 빠지거나 겹침'));
const inside = async (page, locator, label) => {
  const box = await locator.boundingBox(), view = page.viewportSize();
  assert(box && box.y >= 0 && box.y + box.height <= view.height + 1 && box.x >= 0 && box.x + box.width <= view.width + 1, `${label} 이 화면 밖: ${JSON.stringify(box)} / ${JSON.stringify(view)}`);
};

const scenarios = {
  async mouse() { // 유형 5가지를 마우스와 휠로 끝까지
    const s = await open('mouse'); await s.study();
    for (const _ of ids) {
      const id = await s.current(); await s.solve(id); await s.settle();
      await s.front.getByText(cards.find(card => card.id === id).question_txt).click(); await s.settle();
      const last = s.back.getByText(/해설의마지막문장입니다/);
      const box = await s.back.boundingBox(); await s.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      for (let i = 0; i < 12; i++) await s.page.mouse.wheel(0, 300);
      await s.page.waitForTimeout(350);
      const end = await last.boundingBox(); assert(end.y < box.y + box.height, id + ': 해설 끝까지 내려가지 않음');
      if (id === 'choice') await s.page.screenshot({ path: resolve(out, 'back-desktop.png') });
      await s.rating('쉬워요').click(); await s.page.waitForTimeout(650);
    }
    await s.finished().waitFor(); await exactly(s.state);
    assert.deepEqual(s.state.grades.map(g => g.quiz_result), ['', 'CORRECT', 'CORRECT', 'CORRECT', 'CORRECT']);
    return s;
  },
  async keyboard() { // Tab · Enter 만으로 — 마우스 없이도 학습이 막히지 않는가
    const s = await open('keyboard'); await s.study();
    const reach = async target => {
      const handle = await target.elementHandle();
      for (let i = 0; i < 60; i++) { if (await handle.evaluate(node => node === document.activeElement)) return; await s.page.keyboard.press('Tab'); }
      assert.fail('Tab 으로 닿지 않음: ' + await handle.evaluate(node => node.getAttribute('aria-label') ?? node.textContent));
    };
    const act = async target => { await reach(target); await s.page.keyboard.press('Enter'); await s.page.waitForTimeout(60); };
    for (const _ of ids) {
      await s.solve(await s.current(), act); await s.settle(); await act(s.flip); await s.settle();
      await act(s.rating('보통이에요')); await s.page.waitForTimeout(700);
    }
    await s.finished().waitFor(); await exactly(s.state); return s;
  },
  async sizes() { // 낮은 노트북 · 가로 휴대폰 · 작은 휴대폰 · 큰 글씨
    const errors = [];
    for (const [width, height, fontScale] of [[1280, 560, 'medium'], [844, 390, 'medium'], [667, 375, 'xlarge'], [320, 568, 'xlarge'], [1920, 1080, 'medium']]) {
      const s = await open(`size-${width}-${fontScale}`, { viewport: { width, height }, settings: { fontScale } }); await s.study();
      const label = `${width}x${height} ${fontScale}`;
      for (const _ of ids) {
        const id = await s.current();
        await inside(s.page, s.flip, `${label} ${id} 뒤집기`);
        const card = await s.front.boundingBox();
        assert(card.height >= 150, `${label}: 카드 높이 ${Math.round(card.height)}px — 문제를 읽을 수 없음`);
        await s.solve(id); await s.settle(); await s.flip.click(); await s.settle();
        for (const name of ['어려워요', '보통이에요', '쉬워요']) await inside(s.page, s.rating(name), `${label} ${name}`);
        if (id === 'choice') await s.page.screenshot({ path: resolve(out, `size-${width}x${height}.png`) });
        await s.rating('어려워요').click(); await s.page.waitForTimeout(650);
      }
      await s.finished().waitFor(); await exactly(s.state); errors.push(...s.errors); await s.context.close();
    }
    return { errors };
  },
  async phones() { // 휴대폰 브라우저 — 주소창을 뺀 실제 높이에서 다섯 유형을 터치로
    const errors = [];
    const phones = [[360, 560, 'medium', 'light'], [360, 640, 'xlarge', 'dark'], [375, 553, 'large', 'light'], [390, 664, 'medium', 'dark'], [430, 745, 'xlarge', 'light']];
    await Promise.all(phones.map(async ([width, height, fontScale, themeMode]) => {
      const label = `${width}x${height}-${fontScale}`;
      const s = await open('phone-' + label, { viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, settings: { fontScale, themeMode } }); await s.study();
      for (const _ of ids) {
        const id = await s.current(); await inside(s.page, s.flip, `${label} ${id} 뒤집기`); await s.page.waitForTimeout(300); await s.hinted(`${label} ${id}`);
        assert(!await s.page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), label + ': 옆으로 밀림');
        if (id === 'choice') await s.page.screenshot({ path: resolve(out, `phone-${label}-front.png`) });
        await s.solve(id, target => target.tap()); await s.page.waitForTimeout(700); // 채점 결과로 스크롤되는 동안
        const result = s.front.getByText(/정답이에요/); if (id !== 'explain') await inside(s.page, result, `${label} ${id} 채점 결과`);
        await s.flip.tap(); await s.settle();
        for (const name of ['어려워요', '보통이에요', '쉬워요']) await inside(s.page, s.rating(name), `${label} ${name}`);
        if (id === 'choice') await s.page.screenshot({ path: resolve(out, `phone-${label}-back.png`) });
        if (id === 'explain') { // 사진 확대 → 닫기 → 카드는 그대로
          await s.flip.isHidden(); await s.back.click({ position: { x: 5, y: 60 } }); await s.settle();
          await s.front.getByRole('button', { name: /크게 보기/ }).tap(); const viewer = s.page.getByTestId('image-viewer-surface'); await viewer.waitFor();
          await s.page.waitForTimeout(400); await s.page.getByRole('button', { name: '확대 보기 닫기' }).tap(); await viewer.waitFor({ state: 'detached' });
          assert(await s.flip.isVisible(), label + ': 확대를 닫으니 카드가 뒤집힘'); await s.flip.tap(); await s.settle();
        }
        await s.rating('보통이에요').tap(); await s.page.waitForTimeout(700);
      }
      await s.finished().waitFor(); await inside(s.page, s.page.getByRole('button', { name: /복습|홈/ }).first(), label + ' 완료 화면 버튼');
      await exactly(s.state); errors.push(...s.errors); await s.context.close();
    }));
    return { errors };
  },
  async slowPhone() { // 느린 휴대폰 — 답을 고르자마자 카드를 톡 쳐도 뒤집힌다
    const errors = [];
    for (const wait of [250, 450, 700]) {
      const s = await open('slow-phone-' + wait, { viewport: { width: 390, height: 600 }, hasTouch: true, isMobile: true });
      await (await s.context.newCDPSession(s.page)).send('Emulation.setCPUThrottlingRate', { rate: 4 });
      s.state.deck = ['choice']; await s.study();
      const answer = s.front.getByRole('button', { name: /전원을 차단한다/ }); await answer.scrollIntoViewIfNeeded(); await s.page.waitForTimeout(600);
      await answer.tap(); await s.page.waitForTimeout(wait);
      const box = await s.front.boundingBox(); await s.page.touchscreen.tap(box.x + box.width / 2, box.y + 30);
      await s.rating('쉬워요').waitFor({ timeout: 2500 }).catch(() => assert.fail(`답을 고르고 ${wait}ms 뒤의 탭이 무시됨`));
      await s.settle(); await s.rating('쉬워요').tap(); await s.finished().waitFor(); await exactly(s.state, ['choice']); errors.push(...s.errors); await s.context.close();
    }
    return { errors };
  },
  async typing() { // 휴대폰 자판이 화면 절반을 가려도 쓰는 칸과 보내기 버튼이 보인다
    const s = await open('typing', { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });
    await s.page.goto(origin + base + '/content/ox');
    const tip = s.page.getByRole('textbox', { name: '이 카드에 남길 팁' }); await tip.tap(); await s.page.waitForTimeout(300);
    await s.page.setViewportSize({ width: 390, height: 370 }); await s.page.waitForTimeout(500);
    await inside(s.page, tip, '팁 입력칸'); await tip.fill('현장에서는 전원부터 차단하세요'); await inside(s.page, s.page.getByRole('button', { name: '꿀팁 등록' }), '팁 등록 버튼');
    await s.page.setViewportSize({ width: 390, height: 664 }); await s.page.goto(origin + base + '/community');
    await s.page.getByRole('button', { name: /질문하기/ }).tap(); const field = s.page.getByRole('textbox').first(); await field.tap();
    await s.page.setViewportSize({ width: 390, height: 370 }); await s.page.waitForTimeout(500);
    await inside(s.page, field, '질문 입력칸'); await inside(s.page, s.page.getByRole('button', { name: '닫기' }).last(), '질문 창 닫기'); await inside(s.page, s.page.getByText('질문하기').last(), '질문 창 제목');
    await s.page.getByRole('button', { name: '질문 올리기' }).scrollIntoViewIfNeeded(); await inside(s.page, s.page.getByRole('button', { name: '질문 올리기' }), '질문 올리기 버튼'); await s.page.screenshot({ path: resolve(out, 'typing-question.png') });
    return s;
  },
  async review() { // 분야별 복습 — 앞뒤로 넘겨 보고, 채점은 한 번씩만
    const s = await open('review', { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true }); await s.study();
    for (const _ of ids) await s.one('어려워요');
    await s.finished().waitFor(); await exactly(s.state); s.state.grades.length = 0;
    await s.page.goto(origin + base + '/cards?category=' + encodeURIComponent('현장 점검')); await s.front.waitFor(); await s.settle();
    const next = s.page.getByRole('button', { name: '다음 복습 카드' }), previous = s.page.getByRole('button', { name: '이전 복습 카드' });
    const first = await s.current(); await next.tap(); await s.settle(); await next.tap(); await s.settle(); assert.notEqual(await s.current(), first);
    await previous.tap(); await s.settle(); await previous.tap(); await s.settle(); assert.equal(await s.current(), first);
    for (const _ of ids) await s.one('쉬워요');
    await s.page.getByText('복습 완료!', { exact: true }).waitFor(); await exactly(s.state); return s;
  },
  async touch() { // 휴대폰 브라우저 — 끌면 스크롤, 톡 치면 뒤집기
    const s = await open('touch', { viewport: { width: 412, height: 780 }, hasTouch: true, isMobile: true }); await s.study();
    const cdp = await s.context.newCDPSession(s.page);
    const drag = async (x, from, to) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: from }] });
      for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: from + (to - from) * i / 10 }] }); await s.page.waitForTimeout(16); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    for (const _ of ids) {
      const id = await s.current(); await s.solve(id, target => target.tap()); await s.settle();
      await s.front.getByText(cards.find(card => card.id === id).question_txt).tap(); await s.settle();
      assert(await s.rating('쉬워요').isVisible(), id + ': 톡 쳐도 뒤집히지 않음');
      const box = await s.back.boundingBox();
      await drag(box.x + box.width / 2, box.y + box.height - 60, box.y + 60); await s.page.waitForTimeout(500);
      assert(await s.rating('쉬워요').isVisible(), id + ': 해설을 끌었더니 뒤집힘');
      await s.rating('쉬워요').tap(); await s.page.waitForTimeout(650);
    }
    await s.finished().waitFor(); await exactly(s.state); return s;
  },
  async swipe() { // 스와이프 트랙 — 손가락으로도 마우스로도 끌어 넘기기
    const phone = await open('swipe-touch', { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true }); await phone.study();
    const cdp = await phone.context.newCDPSession(phone.page);
    for (const _ of ids) {
      await phone.solve(await phone.current(), target => target.tap()); await phone.page.waitForTimeout(700);
      const box = await phone.front.boundingBox(), y = box.y + box.height / 2;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 320, y }] });
      for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 320 - i * 18, y: y + i / 4 }] }); await phone.page.waitForTimeout(12); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await phone.page.waitForTimeout(850);
    }
    await phone.finished().waitFor(); await exactly(phone.state); assert(phone.state.grades.every(g => g.grade === 'again')); assert.deepEqual(phone.errors, []); await phone.context.close();
    const s = await open('swipe'); await s.study();
    for (const _ of ids) {
      await s.solve(await s.current()); await s.settle();
      const box = await s.front.boundingBox(), y = box.y + box.height - 40;
      await s.page.mouse.move(box.x + 200, y); await s.page.mouse.down(); await s.page.mouse.move(box.x + 420, y + 4, { steps: 12 }); await s.page.mouse.up();
      await s.page.waitForTimeout(800);
    }
    await s.finished().waitFor(); await exactly(s.state); assert(s.state.grades.every(g => g.grade === 'easy')); return s;
  },
  async refresh() { // 새로고침 · 뒤로 · 앞으로 — 이어서 풀고 두 번 세지 않는다
    const s = await open('refresh'); await s.page.goto(origin + base + '/'); await s.page.getByRole('tab', { name: '학습' }).click(); await s.front.waitFor(); await s.settle();
    const first = [await s.one(), await s.one()]; await exactly(s.state, first);
    await s.page.reload(); await s.front.waitFor(); await s.settle();
    assert(!first.includes(await s.current()), '새로고침하니 푼 카드가 다시 나옴');
    first.push(await s.one());
    await s.page.goBack(); await s.page.waitForTimeout(700); await s.page.goForward(); await s.page.waitForTimeout(900);
    if (!await s.front.isVisible()) await s.page.getByRole('tab', { name: '학습' }).click();
    await s.front.waitFor(); await s.settle();
    assert(!first.includes(await s.current()), '뒤로 갔다 오니 푼 카드가 다시 나옴');
    await s.one(); await s.one(); await s.finished().waitFor(); await exactly(s.state); return s;
  },
  async offline() { // 끊긴 채 끝까지 풀고, 돌아오면 한 번씩만 전송
    const s = await open('offline'); await s.study(); await s.one();
    await exactly(s.state, ['explain']); await s.context.setOffline(true);
    for (let i = 0; i < 4; i++) await s.one('보통이에요');
    await s.finished().waitFor(); assert.equal(s.state.grades.length, 1);
    await s.context.setOffline(false); await exactly(s.state); return s;
  },
  async serverError() { // 채점 저장만 실패(503)해도 학습은 계속되고 나중에 저장된다
    const s = await open('server-error'); s.state.gradeStatus = 503; await s.study();
    for (const _ of ids) await s.one();
    await s.finished().waitFor(); s.state.gradeStatus = 200;
    await s.page.reload(); await exactly(s.state); return s;
  },
  async expiry() { // 학습 도중 토큰 만료 → 끊김 없이 / 브릿지 만료 → 다시 로그인하면 기록이 남는다
    const s = await open('expiry'); await s.study(); await s.one();
    for (const [token, id] of access) if (id === s.id) access.delete(token);
    await s.one(); await exactly(s.state, ['explain', 'ox']);
    for (const [token, id] of access) if (id === s.id) access.delete(token);
    await s.context.clearCookies(); await s.one(); await s.page.getByTestId('bridge-gate').waitFor();
    await s.context.addCookies([{ name: 'bridge_sid', value: s.id, url: origin }]);
    await s.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await s.page.getByRole('tab', { name: '학습' }).click(); await s.front.waitFor(); await s.settle();
    // 넘어가는 애니메이션 도중 끝났으면 그 카드부터 다시 푼다. 어느 쪽이든 빠지거나 겹치지 않아야 한다.
    while (!await s.finished().isVisible()) await s.one();
    await s.finished().waitFor(); await exactly(s.state); return s;
  },
  async expiryOnSave() { // 채점을 보내는 바로 그 순간 브릿지 로그인이 끝난다
    const s = await open('expiry-save'); await s.study(); await s.one(); await exactly(s.state, ['explain']);
    s.state.endOnGrade = true; await s.one(); await s.page.getByTestId('bridge-gate').waitFor(); assert.equal(s.state.grades.length, 1);
    s.state.endOnGrade = false; s.state.signedOut = false;
    await s.page.getByRole('button', { name: '다시 확인' }).click(); await exactly(s.state, ['explain', 'ox']);
    await s.page.getByRole('tab', { name: '학습' }).click(); await s.front.waitFor(); await s.settle(); assert.equal(await s.current(), 'choice');
    for (let i = 0; i < 3; i++) await s.one();
    await s.finished().waitFor(); await exactly(s.state); return s;
  },
  async update() { // 새 버전 안내가 풀던 카드를 덮지 않는다
    const s = await open('update'); s.state.build = 999999; await s.study(); await s.page.waitForTimeout(5000);
    assert.equal(await s.page.getByText('새로운 버전이 나왔어요').count(), 0, '학습 중에 업데이트 창이 뜸');
    for (const _ of ids) await s.one();
    await s.finished().waitFor(); await s.page.getByRole('tab', { name: '홈' }).click(); await s.page.getByText('새로운 버전이 나왔어요').waitFor();
    await exactly(s.state); return s;
  },
  async photo() { // 사진이 안 와도 문제는 풀 수 있다
    const s = await open('photo'); s.state.imageStatus = 500; await s.study();
    await s.front.getByText('이미지를 불러올 수 없어요').waitFor();
    for (const _ of ids) await s.one();
    await s.finished().waitFor(); await exactly(s.state); return s;
  },
  async hurry() { // 연타 — 한 카드는 한 번만 채점된다
    const s = await open('hurry'); await s.study();
    for (const _ of ids) {
      await s.solve(await s.current()); await s.settle(); await s.flip.click(); await s.settle();
      const box = await s.rating('쉬워요').boundingBox();
      for (let i = 0; i < 4; i++) await s.page.mouse.click(box.x + 20, box.y + 20);
      await s.page.waitForTimeout(700);
    }
    await s.finished().waitFor(); await exactly(s.state); return s;
  },
  async select() { // 글자를 끌어 선택해도 카드가 뒤집히지 않는다
    const s = await open('select'); await s.study();
    const box = await s.front.getByText(cards[0].question_txt).boundingBox();
    await s.page.mouse.move(box.x + 4, box.y + 10); await s.page.mouse.down(); await s.page.mouse.move(box.x + 160, box.y + 10, { steps: 8 }); await s.page.mouse.up(); await s.settle();
    const selected = await s.page.evaluate(() => getSelection().toString());
    assert(!selected || await s.flip.isVisible(), `"${selected}" 선택이 뒤집기로 읽힘`);
    await s.page.mouse.click(box.x + 40, box.y + 10); await s.settle();
    if (!await s.rating('쉬워요').isVisible()) { await s.page.mouse.click(box.x + 40, box.y + 10); await s.settle(); }
    assert(await s.rating('쉬워요').isVisible(), '선택한 뒤 눌러도 뒤집히지 않음'); return s;
  },
  async tabs() { // 두 탭 — 한쪽에서 푼 카드를 다른 쪽이 이어받고, 끊겨 있어도 서로의 기록을 지우지 않는다
    const s = await open('tabs'); await s.study();
    const page = await s.context.newPage(), t = tools(page); await t.study();
    await s.page.bringToFront(); const first = [await s.one(), await s.one()]; await exactly(s.state, first);
    await page.bringToFront(); await page.reload(); await t.front.waitFor(); await t.settle();
    assert(!first.includes(await t.current()), '다른 탭에서 푼 카드가 다시 나옴');
    await s.context.setOffline(true);
    const a = [await t.one(), await t.one()]; await s.page.bringToFront(); // 첫 탭은 그중 앞의 카드만 푼다
    const b = await s.one();
    await page.close(); await s.context.setOffline(false); await s.page.reload(); await s.page.waitForTimeout(1500);
    await until(() => new Set(s.state.grades.map(g => g.card_id)).size >= 4, () => `끊긴 동안 푼 기록이 사라짐: ${s.state.grades.map(g => g.card_id)} (탭2 ${a}, 탭1 ${b})`);
    return s;
  },
  async leaveTab() { // 풀던 카드를 두고 다른 메뉴로 가면 카드가 비쳐 남지 않고, 돌아오면 그 카드 그대로다
    const s = await open('leave-tab', { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true }); await s.study();
    const seen = () => s.front.evaluate(node => { let opacity = 1; for (let at = node; at; at = at.parentElement) { const css = getComputedStyle(at); opacity *= css.display === 'none' ? 0 : +css.opacity; } return opacity; });
    const id = await s.current();
    for (const name of ['홈', '복습', '커뮤니티', '수강신청']) {
      await s.page.getByRole('tab', { name, exact: true }).tap(); await s.page.waitForTimeout(700);
      await s.page.screenshot({ path: resolve(out, `leave-tab-${name}.png`) });
      assert.equal(await seen(), 0, name + ' 화면 뒤에 학습 카드가 남음');
      await s.page.getByRole('tab', { name: '학습', exact: true }).tap(); await s.page.waitForTimeout(500);
      assert.equal(await seen(), 1, name + ' 에서 돌아오니 카드가 안 보임'); assert.equal(await s.current(), id);
    }
    return s;
  },
  async motion() { // '동작 줄이기'를 켠 사람 · 어두운 화면
    const s = await open('motion', { reducedMotion: 'reduce', colorScheme: 'dark', settings: { themeMode: 'dark' } }); await s.study();
    for (const _ of ids) await s.one();
    await s.finished().waitFor(); await exactly(s.state); return s;
  },
};

const only = process.env.QA_ONLY?.split(',');
const queue = Object.entries(scenarios).filter(([name]) => !only || only.includes(name)), failures = [];
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let next; (next = queue.shift());) {
    const [name, run] = next;
    try {
      const s = await run(); assert.deepEqual(s.errors, [], '화면 오류');
      console.log('✓ ' + name); await s.context?.close();
    } catch (error) {
      failures.push(name); console.log(`✗ ${name}: ${String(error.message).split('\n').slice(0, 6).join(' | ').slice(0, 600)}`);
      const slug = name.replace(/[A-Z]/g, c => '-' + c.toLowerCase());
      const last = [...contexts].reverse().find(([id]) => slug.startsWith(id) || id.startsWith(slug.replace('sizes', 'size')));
      await last?.[1].screenshot({ path: resolve(out, `failure-${name}.png`) }).catch(() => {});
    }
  }
}));
await browser.close(); server.close();
console.log(JSON.stringify({ failures, out }));
process.exitCode = failures.length ? 1 : 0;
