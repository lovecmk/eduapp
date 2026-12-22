import { chromium, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';

// Exercise production repositories through isolated HTTP transport, without demo mode.
const devOrigin = /^https?:\/\//.test(process.argv[2] ?? '') ? new URL(process.argv[2]).origin : null;
const bundle = resolve(devOrigin ? 'dist' : process.argv[2] ?? 'dist');
const out = resolve(tmpdir(), 'd3m-card-presentation');
mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.ttf': 'font/ttf', '.woff': 'font/woff' };
const server = createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname).replace(/^\/eduapp(?=\/|$)/, '');
  let file = resolve(bundle, '.' + path);
  if (!file.startsWith(bundle + '/') && !file.startsWith(bundle + '\\') && file !== bundle) { response.writeHead(403).end(); return; }
  if (!existsSync(file) || !extname(file) || statSync(file).isDirectory()) file = resolve(bundle, 'index.html');
  response.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream');
  response.end(readFileSync(file));
});
if (!devOrigin) await new Promise(done => server.listen(0, '127.0.0.1', done));
const origin = devOrigin ?? 'http://127.0.0.1:' + server.address().port;
const basePath = devOrigin ? '' : '/eduapp';
const browser = await chromium.launch(process.platform === 'win32' ? { channel: 'msedge' } : {});
const errors = [], checks = [], requests = [];
// 레이아웃 문제는 모아서 끝에 한 번에 실패시킨다 — 나머지 화면 점검도 끝까지 돌린다.
const layoutIssues = [];
const user = { id: 'qa-isolated-ui', user_nm: '점검 사용자', nickname: 'QA', email_addr: 'qa@example.test', membership_cd: 'BASIC', role_cd: 'USER', status_cd: 'A', created_at: '2026-10-01T00:00:00Z' };
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
await context.addInitScript(user => {
  if (!localStorage.getItem('d3m:app-settings')) localStorage.setItem('d3m:app-settings', JSON.stringify({ state: { job: '전기 안전관리', experience: '3년 미만', themeMode: 'light', fontScale: 'medium' }, version: 2 }));
  localStorage.setItem('d3m:accessToken', 'isolated-ui-access');
  localStorage.setItem('d3m:refreshToken', 'isolated-ui-refresh');
  localStorage.setItem('d3m:cachedUser', JSON.stringify(user));
  localStorage.setItem('d3m:session-owner-id', user.id);
  localStorage.setItem(`d3m:daily-learning-welcome:v1:${encodeURIComponent(user.id)}`, JSON.stringify({ day: new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10), quoteIndex: 0 }));
  localStorage.setItem('d3m:faction', JSON.stringify({ state: { faction: 'frost' }, version: 0 }));
}, user);
let mode = 'one';
let progress = { cards: {}, history: {}, attendance: {} };
let engagement = { liked_ids: [], bookmarked_ids: [] };
const difficultyVotes = { 'qa-card-3': 'normal' };
const card = { id: 'qa-card', category_cd: 'FIELD', sub_category_nm: '보험·요율', title_txt: '계약 점검', image_url: '1-1', answer_image_url: '1-2', format_nm: '기초용어형', card_type_cd: 'EXPLANATION', question_txt: '조건을 확인했습니까?', answer_txt: 'X', choices: ['O', 'X'], answer_index: 1, principle_txt: '독립된 해설', conclusion_txt: '독립된 해설', improvement_txt: '계약 조건을 확인하세요', note_txt: '예외 조항을 참고하세요', status_cd: 'NEW', difficulty_cd: 'EASY', study_seconds: 30, due_at: null };
Object.assign(card, { image_url: '', answer_image_url: '', situation_txt: '현장에서 긴 상황을 확인해요. '.repeat(12), conclusion_txt: '해설은 위험을 먼저 확인합니다.', principle_txt: '상세설명은 원인을 설명합니다.', process_txt: '발열 → 점화 → 확산', fire_triangle_txt: '가연물 · 산소 · 열' });
const deck = [card, { ...card, id: 'qa-card-2', title_txt: '두 번째 점검' }, { ...card, id: 'qa-card-3', title_txt: '세 번째 점검' }];
// 예전 두 버튼 화면(알고 있어요 · 다음에 한번 더)에서 한 번 학습한 카드 — 카드 목록에만 있고 오늘의 학습에는 없다.
const legacyCards = [{ ...card, id: 'qa-card-4', title_txt: '예전 알고 있어요' }, { ...card, id: 'qa-card-5', title_txt: '예전 다시 보기' }];
progress.cards['qa-card-4'] = { card_id: 'qa-card-4', box: 3, reps: 1, lapses: 0, last_grade: 'good', last_reviewed_at: '2026-12-01T01:00:00Z', due_at: null };
progress.cards['qa-card-5'] = { card_id: 'qa-card-5', box: 1, reps: 1, lapses: 0, last_grade: 'again', last_reviewed_at: '2026-12-10T01:00:00Z', due_at: '2026-12-20T01:00:00Z' };
await context.route('**/*', async route => {
  const url = new URL(route.request().url());
  if (!url.pathname.startsWith('/inner/api/v1/')) {
    assert.equal(url.origin, origin, 'Unexpected external request');
    return route.continue();
  }
  const path = url.pathname.slice('/inner/api/v1'.length);
  requests.push({ method: route.request().method(), path, body: route.request().postData() });
  let status = 200, body = {};
  if (path === '/auth/me') { status = mode === 'expired' ? 401 : 200; body = user; }
  else if (path === '/auth/refresh') { status = 401; body = { message: 'expired' }; }
  else if (path === '/cards') { status = mode === 'error' ? 503 : 200; body = mode === 'one' ? [...deck, ...legacyCards] : []; }
  else if (path === '/settings' && route.request().method() === 'GET') body = { job: '전기 안전관리', experience: '3년 미만' };
  else if (/^\/cards\/qa-card(?:-\d)?\/edit$/.test(path)) body = { ...deck.find(card => path.includes(card.id + '/edit')), status_cd: route.request().postDataJSON().status_cd };
  else if (path === '/learning/today') body = { cards: deck.map(card => ({ ...card, kind: 'NEW', done: false })), target_count: 3, done_count: 0, difficulty_cd: 'EASY' };
  else if (path === '/progress' && route.request().method() === 'GET') body = progress;
  else if (path === '/progress/grade') { const data = route.request().postDataJSON(); progress.cards[data.card_id] = { ...data, last_grade: data.grade }; }
  else if (path === '/engagement' && route.request().method() === 'GET') body = engagement;
  else if (path === '/engagement/like' || path === '/engagement/bookmark') { const data = route.request().postDataJSON(); const key = path.endsWith('/like') ? 'liked_ids' : 'bookmarked_ids'; const on = data.liked ?? data.bookmarked; engagement[key] = on ? [...new Set([...engagement[key], data.card_id])] : engagement[key].filter(id => id !== data.card_id); }
  else if (path === '/stats') body = { streak_days: 0, best_streak: 0, total_learned: 0, total_cards: 0, accuracy_rate: 0, due_today: 0, weekly: [], category_breakdown: [], rankings: [] };
  else if (path === '/community/live') body = { online_now: 0, studied_today: 0, total_minutes_today: 0, daily_goal_minutes: 3, companions: [], activities: [], leaderboard: [], building: { floor_size: 20000, current: { month: '2026-10', label: '10월', problems: 0, floors: 0, winner: '' }, history: [] } };
  else if (path === '/learning/quota') body = { limit: 3, used: 0, resets_at: '2026-10-15T00:00:00+09:00' };
  else if (path === '/rooftop') body = { month: '2026-10', floors: 0, my_bricks: 0, history: [] };
  else if (/\/(feed|qna|notifications|users|tips|support)$/.test(path) || path.endsWith('/tips')) body = [];
  else if (path === '/weather/current') body = { condition: 'clear', observed_at: '2026-10-14T00:00:00Z' };
  else if (path.endsWith('/difficulty')) {
    const cardId = path.split('/')[2];
    if (route.request().method() === 'POST') difficultyVotes[cardId] = route.request().postDataJSON().vote;
    body = { mine: difficultyVotes[cardId] ?? null, easy: 1, normal: 2, hard: 7 };
  }
  else if (path === '/health') body = { status: 'ok', version: 'isolated-test', store: 'test' };
  if (path === '/cards' && mode === 'loading') await new Promise(done => setTimeout(done, 700));
  await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
});
const page = await context.newPage();
page.on('pageerror', error => errors.push(error.message));
async function go(path, width = 390) {
  await page.setViewportSize({ width, height: 844 });
  await page.goto(origin + basePath + path);
  await page.waitForTimeout(1300);
  assert(!await page.getByText('Unmatched Route', { exact: true }).count(), 'Unmatched route ' + path);
  assert((await page.locator('body').innerText()).trim(), 'Empty screen ' + path);
  assert(!await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), 'Overflow ' + path);
  checks.push({ path, width, mode });
}
const front = page.getByTestId('learning-card-front');
const back = page.getByTestId('learning-card-back');
const viewer = page.getByTestId('image-viewer-surface');
const reviewTab = page.getByRole('tab').filter({ hasText: '복습' });
async function face(isBack) {
  await page.waitForTimeout(450);
  assert.equal(await (isBack ? back : front).evaluate(node => getComputedStyle(node).pointerEvents), 'auto');
  assert.equal(await (isBack ? back : front).evaluate(node => Number(getComputedStyle(node).opacity)), 1);
}
async function openImage(alt) {
  await page.getByRole('button', { name: alt + ' 크게 보기', exact: true }).click();
  await viewer.waitFor();
}
try {
  await go('/');
  assert(await page.getByText('이해한 카드', { exact: true }).count(), 'Home distinguishes mastered cards from completed daily goals');
  if (await page.getByText('나중에 할게요', { exact: true }).isVisible()) await page.getByText('나중에 할게요', { exact: true }).click();
  await page.getByRole('tab').filter({ hasText: '학습' }).click();
  await front.waitFor(); await face(false);
  const typography = await front.evaluate(el => {
    const texts = [...el.querySelectorAll('div')];
    const situation = texts.find(e => e.textContent.startsWith('현장에서 긴 상황') && !e.children.length);
    const question = texts.find(e => e.textContent === '조건을 확인했습니까?');
    return [situation, question].map(e => { const s = getComputedStyle(e); return { size: s.fontSize, line: s.lineHeight, weight: s.fontWeight }; });
  });
  assert.deepEqual(typography[0], typography[1], 'Situation and question typography');
  assert.equal(typography[0].size, '15px', 'Front body is between the previous 18–20px and reduced 13px');
  assert.equal(await front.getByText('상황설명', { exact: true }).count(), 1);
  assert.equal(await front.getByText('질문', { exact: true }).count(), 1);
  assert(!/Q\.|OX 퀴즈|준비되면|\d+\/\d+/.test(await front.innerText()), 'Removed front labels stay hidden');
  await page.getByLabel('카드 뒤집기', { exact: true }).click(); await face(true);
  const body = await back.innerText();
  const positions = ['해설은 위험', '상세설명은 원인', '발열', '가연물'].map(text => body.indexOf(text));
  assert(positions.every((p, i) => p >= 0 && (i === 0 || p > positions[i-1])), 'Back section order');
  for (const label of ['해설', '상세설명', '화재 3요소', '위험개선권고사항']) {
    assert.equal(await back.getByRole('heading', { name: label, exact: true }).count(), 1, label + ' section title');
  }
  for (const [title, content] of [['해설', '해설은 위험을 먼저 확인합니다.'], ['상세설명', '상세설명은 원인을 설명합니다.'], ['화재 3요소', '가연물 · 산소 · 열'], ['위험개선권고사항', '계약 조건을 확인하세요']]) {
    const section = back.getByRole('heading', { name: title, exact: true }).locator('../..');
    assert.equal(await section.getByText(content, { exact: true }).count(), 1, title + ' card wraps its body');
    assert.notEqual(await section.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)', title + ' card has a background');
  }
  const bodyColumns = await Promise.all(['해설은 위험을 먼저 확인합니다.', '상세설명은 원인을 설명합니다.', '가연물 · 산소 · 열', '계약 조건을 확인하세요'].map(text => back.getByText(text, { exact: true }).evaluate(el => ({ x: el.getBoundingClientRect().x, size: getComputedStyle(el).fontSize }))));
  assert(bodyColumns.every(item => item.x === bodyColumns[0].x && item.size === '13px'), 'Back bodies share a left edge and font size');
  await back.getByLabel('좋아요', { exact: true }).click();
  await face(true); // Clicking an action must not flip the card.
  await back.getByLabel('저장', { exact: true }).click();
  await back.getByLabel('신고', { exact: true }).click();
  await page.getByText('카드 신고 · 내용 수정 요청', { exact: true }).waitFor();
  await page.getByText('신고 보내기', { exact: true }).click();
  await page.getByText('신고가 접수되었어요', { exact: true }).waitFor();
  await page.getByText('확인', { exact: true }).click();
  // 2026-12-17: 뒷면 버튼 세 개가 채점이다(어려워요 → again · 보통이에요 → hard · 쉬워요 → easy). 별도 난이도 팝업은 없다.
  const ratingBar = page.getByTestId('card-rating-buttons');
  await ratingBar.waitFor();
  assert.deepEqual(await ratingBar.getByRole('button').evaluateAll(els => els.map(el => el.getAttribute('aria-label'))), ['어려워요', '보통이에요', '쉬워요'], 'Three rating buttons in order on the back face');
  for (const removed of ['다음에 한번더', '알고 있어요']) assert.equal(await page.getByText(removed, { exact: true }).count(), 0, `Removed self-check button ${removed}`);
  await ratingBar.getByRole('button', { name: '어려워요', exact: true }).click();
  await page.waitForTimeout(850);
  assert.equal(await page.getByText('이 문제, 얼마나 어려웠나요?', { exact: true }).count(), 0, 'No separate difficulty popup after rating');
  await face(false);
  await page.getByLabel('카드 뒤집기', { exact: true }).click(); await face(true);
  assert(await back.getByLabel('좋아요', { exact: true }).count(), 'Next card is not liked');
  assert(await back.getByLabel('저장', { exact: true }).count(), 'Next card is not saved');
  const firstChoiceAt = Date.now();
  await go('/content/qa-card');
  await page.getByTestId('first-review-choice').waitFor();
  assert(await page.getByLabel('어려워요 · 처음 선택', { exact: true }).count(), 'First decision restored');
  const initial = await page.getByTestId('first-review-choice').innerText();
  // 새 버튼에서 고른 첫 기록에는 예전 버튼 이름을 붙이지 않는다.
  if (firstChoiceAt >= Date.parse('2026-12-17T14:00:00+09:00')) {
    assert.equal(initial.trim(), '처음 고른 기록이에요. 변경할 수 없어요.', 'New-screen first decision note');
  }
  assert(await page.getByLabel('좋아요 취소').count(), 'Detail uses same like state');
  assert(await page.getByLabel('저장 취소').count(), 'Detail uses same bookmark state');
  // A newer server grade must not replace the initial choice displayed in review.
  progress.cards['qa-card'] = { ...progress.cards['qa-card'], last_grade: 'good', grade: 'good', reps: 2, last_reviewed_at: new Date(Date.now() + 1000).toISOString() };
  await page.reload(); await page.getByTestId('first-review-choice').waitFor();
  await page.waitForTimeout(500);
  const savedChoice = page.getByTestId('recorded-review-choice');
  const difficulty = page.getByTestId('review-difficulty');
  // 해설 아래 순서: 현장 팁 → '처음 고른 난이도' 한 줄(읽기 전용)
  const tipsY = (await page.getByLabel('이 카드에 남길 팁').boundingBox()).y;
  const choiceY = (await savedChoice.boundingBox()).y;
  assert(tipsY < choiceY, 'Tips, then the recorded first difficulty');
  assert.equal(await difficulty.getByTestId('recorded-review-choice').count(), 1, 'Choice belongs inside difficulty card');
  assert.equal(await savedChoice.getByText('처음 고른 난이도', { exact: true }).count(), 1, 'Single first-difficulty row title');
  assert.equal(await page.getByTestId('difficulty-options').count(), 0, 'No separate perceived-difficulty voting row');
  const recordOptions = savedChoice.getByLabel(/^(어려워요|보통이에요|쉬워요)( · 처음 선택)?$/);
  assert.equal(await recordOptions.count(), 3, 'One row with the three rating options');
  assert.equal(await savedChoice.getByLabel(/처음 선택$/).count(), 1, 'Only the first decision is highlighted');
  assert(await savedChoice.getByLabel('어려워요 · 처음 선택', { exact: true }).count(), 'Initial choice survives newer last grade (good would map to 쉬워요)');
  assert.equal(await savedChoice.getByLabel('쉬워요 · 처음 선택', { exact: true }).count(), 0, 'Latest grade is never highlighted');
  assert.equal(await savedChoice.getByRole('button').count(), 0, 'No rating buttons in review');
  assert.equal(await difficulty.getByRole('button').count(), 0, 'No voting buttons in review');
  const choiceSizes = await Promise.all(['어려워요 · 처음 선택', '보통이에요', '쉬워요'].map(label => savedChoice.getByLabel(label, { exact: true }).boundingBox()));
  assert(choiceSizes.every(box => box.height >= 40 && box.height <= 58), `Compact recorded choices: ${JSON.stringify(choiceSizes)}`);
  assert(choiceSizes.every(box => box.height === choiceSizes[0].height), 'All recorded choices have the same compact height');
  checks.push({ case: 'compact recorded choices', heights: choiceSizes.map(box => box.height) });
  assert(await difficulty.getByLabel('어려워요 70% · 내 선택', { exact: true }).count(), 'Own server difficulty vote restored in the crowd summary');
  const cardState = () => page.evaluate(() => JSON.parse(localStorage.getItem('d3m:srs-scheduler')).state.cards['qa-card']);
  const before = await cardState();
  assert.equal(before.lastGrade, 'good', 'Fixture contains a different latest grade');
  assert.equal(before.firstGrade, 'again', 'Initial grade preserved separately');
  const writes = () => requests.filter(r => r.method === 'POST' && (r.path === '/progress/grade' || r.path.endsWith('/difficulty'))).length;
  const beforeWrites = writes();
  await savedChoice.getByLabel('쉬워요', { exact: true }).click({ force: true });
  await savedChoice.getByLabel('보통이에요', { exact: true }).click({ force: true });
  await savedChoice.getByLabel('어려워요 · 처음 선택', { exact: true }).click({ force: true });
  await difficulty.getByLabel('쉬워요 10%', { exact: true }).click({ force: true });
  await page.waitForTimeout(300);
  assert(await difficulty.getByLabel('어려워요 70% · 내 선택', { exact: true }).count(), 'Click cannot change difficulty');
  assert(await savedChoice.getByLabel('어려워요 · 처음 선택', { exact: true }).count(), 'Disabled options retain initial choice');
  assert.deepEqual(await cardState(), before, 'Viewing records leaves schedule and history unchanged');
  assert.equal(writes(), beforeWrites, 'No grade or vote writes from review');
  assert.equal(await page.getByTestId('first-review-choice').innerText(), initial, 'Review does not overwrite first decision');
  await page.reload(); await page.getByTestId('first-review-choice').waitFor();
  assert.equal(await page.getByTestId('first-review-choice').innerText(), initial, 'First decision survives reload/server merge');
  assert.deepEqual(await cardState(), before, 'Read-only record survives reload without rescheduling');
  assert.equal(writes(), beforeWrites, 'Reload creates no grade or vote writes');
  await go('/content/qa-card-3');
  await expect(page.getByTestId('first-review-choice'), 'Unknown history is not invented').toContainText('확인할 수 없어요');
  assert(await page.getByLabel('보통이에요 20% · 내 선택', { exact: true }).count(), 'Other-device server difficulty restored');
  assert.equal(await page.getByTestId('recorded-review-choice').getByLabel(/처음 선택/).count(), 0, 'No invented initial decision');
  // 예전 두 버튼 화면에서 고른 첫 기록(서버 기록 1회): 지금 버튼으로 옮겨 강조하고 원래 버튼 이름을 함께 알려 준다.
  for (const [id, label, legacy] of [['qa-card-4', '쉬워요', '알고 있어요'], ['qa-card-5', '어려워요', '다음에 한번 더']]) {
    await go('/content/' + id);
    await page.getByTestId('first-review-choice').waitFor();
    const record = page.getByTestId('recorded-review-choice');
    assert.equal(await record.getByLabel(/처음 선택$/).count(), 1, id + ' highlights one first decision');
    assert(await record.getByLabel(`${label} · 처음 선택`, { exact: true }).count(), id + ' maps the legacy grade to ' + label);
    assert.equal((await page.getByTestId('first-review-choice').innerText()).trim(), `예전 화면에서 '${legacy}'를 고른 기록이에요(지금의 ${label}). 변경할 수 없어요.`, id + ' legacy note');
    assert.equal(await page.getByTestId('review-difficulty').getByRole('button').count(), 0, id + ' stays read-only');
  }
  await go('/content/qa-card-2');
  // An absent process retains its section and explicit empty-state text.
  deck[1].process_txt = '';
  await page.reload();
  await page.getByRole('heading', { name: '화재·폭발 진행 프로세스', exact: true }).waitFor();
  assert.equal(await page.getByText('해당 없음', { exact: true }).count(), 1, 'Empty process remains visible');
  await expect(page.getByTestId('first-review-choice'), 'Missing difficulty is read-only too').toContainText('확인할 수 없어요');
  assert.equal(await page.getByTestId('recorded-review-choice').getByLabel(/처음 선택/).count(), 0, 'Missing difficulty highlights nothing');
  assert.equal(await page.getByTestId('review-difficulty').getByRole('button').count(), 0, 'Missing difficulty cannot be voted in review');
  for (const theme of ['light', 'dark']) {
    for (const width of [320, 390]) {
      await page.evaluate(theme => localStorage.setItem('d3m:app-settings', JSON.stringify({ state: { job: '전기 안전관리', experience: '3년 미만', themeMode: theme, fontScale: 'xlarge' }, version: 2 })), theme);
      await go('/content/qa-card', width);
      await page.getByTestId('recorded-review-choice').scrollIntoViewIfNeeded();
      // 데이터가 늦게 도착하면 진입 애니메이션도 늦게 시작한다. 같은 위치에서 크기를 비교한다.
      await page.waitForTimeout(600);
      const record = page.getByTestId('recorded-review-choice');
      const recordFit = [];
      for (const label of ['어려워요 · 처음 선택', '보통이에요', '쉬워요']) {
        const option = record.getByLabel(label, { exact: true });
        const text = option.getByText(label.replace(' · 처음 선택', ''), { exact: true });
        const box = await option.boundingBox(), textBox = await text.boundingBox();
        // 세로(잘림)와 가로(테두리 밖으로 넘침)를 모두 본다. 0.5px 미만은 서브픽셀 반올림이다.
        const fits = textBox.y >= box.y - 0.5 && textBox.y + textBox.height <= box.y + box.height + 0.5 && textBox.x >= box.x - 0.5 && textBox.x + textBox.width <= box.x + box.width + 0.5;
        recordFit.push({ label, fits, box, textBox });
      }
      if (recordFit.some(item => !item.fits)) await page.screenshot({ path: resolve(out, `review-clipping-${theme}-${width}.png`), fullPage: true });
      if (recordFit.some(item => !item.fits)) layoutIssues.push(`Large text fits the compact record without clipping: ${JSON.stringify({ theme, width, recordFit: recordFit.filter(item => !item.fits) })}`);
      await page.screenshot({ path: resolve(out, `review-${theme}-${width}.png`), fullPage: true });
      checks.push({ case: 'review responsive/theme/xlarge', theme, width });
      await go('/cards', width); await front.waitFor(); await face(false);
      await page.getByLabel('카드 뒤집기', { exact: true }).click(); await face(true);
      await back.getByRole('button', { name: /^신고/ }).scrollIntoViewIfNeeded();
      await page.waitForTimeout(600);
      // 큰 글자 · 좁은 화면에서도 세 버튼 이름이 잘리거나 넘치지 않는다.
      const ratingFit = await page.getByTestId('card-rating-buttons').getByRole('button').evaluateAll(buttons => buttons.map(button => {
        const label = button.getAttribute('aria-label');
        const text = [...button.querySelectorAll('div,span')].find(el => el.textContent === label && !el.children.length);
        const b = button.getBoundingClientRect(), t = text.getBoundingClientRect();
        return { label, clipped: text.scrollWidth > text.clientWidth + 1 || t.left < b.left - 0.5 || t.right > b.right + 0.5, textWidth: text.scrollWidth, visibleWidth: text.clientWidth, buttonWidth: b.width };
      }));
      if (ratingFit.some(item => item.clipped)) await page.screenshot({ path: resolve(out, `rating-clipping-${theme}-${width}.png`) });
      if (ratingFit.some(item => item.clipped)) layoutIssues.push(`Rating button labels fit at large text: ${JSON.stringify({ theme, width, ratingFit })}`);
      await page.screenshot({ path: resolve(out, `back-${theme}-${width}.png`) });
      checks.push({ case: 'learning responsive/theme/xlarge', theme, width, ratingFit });
    }
  }
  assert(requests.some(r => r.path === '/engagement/like' && JSON.parse(r.body).card_id === 'qa-card'), 'Like API');
  assert(requests.some(r => r.path === '/engagement/bookmark' && JSON.parse(r.body).card_id === 'qa-card'), 'Bookmark API');
  assert(requests.some(r => r.path === '/reports' && JSON.parse(r.body).card_id === 'qa-card'), 'Report API');
  assert(requests.some(r => r.path === '/progress/grade' && JSON.parse(r.body).self_check === 'REVIEW'), 'Initial REVIEW API');
  assert(!requests.some(r => r.path === '/progress/grade' && JSON.parse(r.body).self_check === 'KNOWN'), 'Review never regrades the card');
  assert(requests.some(r => r.method === 'POST' && r.path === '/cards/qa-card/difficulty' && JSON.parse(r.body).vote === 'hard'), '어려워요 records the hard difficulty vote');
  assert.equal(errors.length, 0, errors.join('\n'));
  writeFileSync(resolve(out, 'result.json'), JSON.stringify({ checks, errors, requests, layoutIssues }, null, 2));
  assert.equal(layoutIssues.length, 0, layoutIssues.join('\n'));
  console.log(JSON.stringify({ checks: checks.length, errors, out }));
} finally { await browser.close(); if (!devOrigin) await new Promise(done => server.close(done)); }
