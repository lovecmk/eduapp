// 함께 짓는 안전한 "특수건물"의 층 규칙 — 서버 domain/building.go 와 같은 계산.
//
// 서버가 floor_rule:"escalating" 을 보내면 N층에 floorSize×N 문제가 든다
// (floorSize 10 → 1층 10 · 2층 20 · 3층 30 …, 누적 5층 150 · 10층 550 · 50층 12,750).
// 규칙이 없으면(옛 서버) floorSize 는 고정 층 크기다 — 배포 순서와 무관하게 화면이 맞는다.

export type FloorRule = 'escalating' | 'flat';

const safeSize = (size: number) => (Number.isFinite(size) && size > 0 ? size : 1);

/** floors 층을 다 짓는 데 필요한 누적 문제 수. */
export function floorStart(floors: number, rule: FloorRule, size: number): number {
  const n = Math.max(0, Math.floor(floors));
  const s = safeSize(size);
  return rule === 'escalating' ? (s * n * (n + 1)) / 2 : s * n;
}

/** 누적 문제 수로 완성한 층수. */
export function floorsFor(problems: number, rule: FloorRule, size: number): number {
  const p = Math.max(0, Math.floor(problems));
  if (rule !== 'escalating') return Math.floor(p / safeSize(size));
  let floors = 0;
  while (floorStart(floors + 1, rule, size) <= p) floors += 1;
  return floors;
}

export interface FloorProgress {
  floors: number;
  /** 지금 짓는 층에 쌓은 문제 수 */
  within: number;
  /** 지금 짓는 층에 필요한 문제 수 */
  cost: number;
  /** 다음 층까지 남은 문제 수 */
  remaining: number;
  /** 0~100 */
  pct: number;
}

/** 다음 층까지의 진행 — 진행바와 '다음 층까지 N문제' 문구가 같은 값을 쓴다. */
export function floorProgress(problems: number, rule: FloorRule, size: number): FloorProgress {
  const floors = floorsFor(problems, rule, size);
  const start = floorStart(floors, rule, size);
  const cost = floorStart(floors + 1, rule, size) - start;
  const within = Math.max(0, Math.floor(problems) - start);
  return { floors, within, cost, remaining: Math.max(0, cost - within), pct: Math.min(100, Math.round((within / cost) * 100)) };
}

/** 화면 하단 안내 한 줄. */
export function floorRuleText(rule: FloorRule, size: number): string {
  return rule === 'escalating'
    ? `1층 ${size.toLocaleString()}문제부터 층마다 ${size.toLocaleString()}문제씩 더 필요해요`
    : `한 층 = ${size.toLocaleString()}문제`;
}
