import test from 'node:test';
import assert from 'node:assert/strict';
import { parseArgs, rebaseHtml } from '../build-web.mjs';

test('기본값은 브릿지 전용 · app.json 경로 · 같은 도메인의 API', () => {
  assert.deepEqual(parseArgs([], '/eduapp'), { base: '/eduapp', api: 'same-origin', auth: 'bridge', bridge: '/', out: 'dist-web' });
  assert.equal(parseArgs(['--auth', 'login', '--api', 'https://bridge.kfpa.or.kr/'], '/eduapp').api, 'https://bridge.kfpa.or.kr');
});
test('잘못된 경로·주소·옵션은 빌드 전에 거부한다', () => {
  for (const args of [['--base', 'eduapp'], ['--base', '/'], ['--base', '/a/../b'], ['--api', 'https://x.kr/inner/api/v1'], ['--bse', '/a'], ['--base'], ['--auth', 'none'], ['--bridge', '//evil.example'], ['--api', 'https://x.kr']]) assert.throws(() => parseArgs(args, '/eduapp'));
});
test('경로를 바꿀 때 이미 바뀐 주소와 본문은 건드리지 않는다', () => {
  assert.equal(rebaseHtml('<link href="/eduapp/a"><script src="/learn/b"></script>/eduapp/', '/eduapp', '/learn'), '<link href="/learn/a"><script src="/learn/b"></script>/eduapp/');
});
