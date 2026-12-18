// 나의 학습 리포트(라우트는 그대로 /(tabs)/stats) — 화면 이름과 두 탭.

/** MY 줄 메뉴 · 화면 머리글 · 안내 링크가 함께 쓰는 사용자용 화면 이름. */
export const STUDY_REPORT_TITLE = '나의 학습 리포트';

/** 두 탭 — 학습통계(학습실적 · 학습분야 · 학습코스) / 학습분석(취약분야). */
export const REPORT_TABS = ['학습통계', '학습분석'] as const;

/** 딥링크 파라미터 값. 다른 화면이 `{ pathname: ROUTES.stats, params: { tab: 'analysis' } }` 로 학습분석 탭을 연다. */
export type ReportTabParam = 'stats' | 'analysis';

/** `tab` 파라미터를 탭 순번으로 바꾼다 — 'analysis' 만 학습분석(1), 그 밖의 값·없음은 학습통계(0). */
export function reportTabIndex(tab: string | string[] | undefined): number {
  const v = Array.isArray(tab) ? tab[0] : tab;
  return v === 'analysis' ? 1 : 0;
}
