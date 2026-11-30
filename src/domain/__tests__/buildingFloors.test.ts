import { floorProgress, floorStart, floorsFor, floorRuleText } from '../buildingFloors';

describe('특수건물 층 규칙(서버 domain/building.go 와 같은 값)', () => {
  it('점증: N층에 10×N문제', () => {
    const cases: [number, number][] = [[0, 0], [9, 0], [10, 1], [29, 1], [30, 2], [150, 5], [550, 10], [2100, 20], [6300, 35], [12750, 50], [12749, 49]];
    for (const [problems, floors] of cases) expect(floorsFor(problems, 'escalating', 10)).toBe(floors);
    expect(floorStart(50, 'escalating', 10)).toBe(12750);
  });
  it('다음 층까지의 진행', () => {
    expect(floorProgress(35, 'escalating', 10)).toEqual({ floors: 2, within: 5, cost: 30, remaining: 25, pct: 17 });
    expect(floorProgress(0, 'escalating', 10)).toEqual({ floors: 0, within: 0, cost: 10, remaining: 10, pct: 0 });
  });
  it('옛 서버(고정 층 크기)도 그대로 계산한다', () => {
    expect(floorsFor(45000, 'flat', 20000)).toBe(2);
    expect(floorProgress(45000, 'flat', 20000)).toMatchObject({ within: 5000, cost: 20000, pct: 25 });
    expect(floorRuleText('flat', 20000)).toBe('한 층 = 20,000문제');
    expect(floorRuleText('escalating', 10)).toContain('층마다 10문제씩');
  });
});
