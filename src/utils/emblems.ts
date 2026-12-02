import { percent } from './percent';

export interface EmblemDef {
  category: string;
  emoji: string;
  label: string;
}

export interface EmblemProgress {
  category: string;
  emoji: string;
  label: string;
  mastered: number;
  total: number;
  pct: number;
  level: number;
}

export const EMBLEM_DEFS: EmblemDef[] = [
  { category: '전기 위험', emoji: '⚡', label: '전기 안전' },
  { category: '공정 위험', emoji: '🎨', label: '공정 안전' },
  { category: '위험물', emoji: '🔥', label: '위험물 관리' },
  { category: '현장 점검', emoji: '📸', label: '현장 점검' },
  { category: '영어', emoji: '🔤', label: '영어' },
];

const LEVEL_THRESHOLDS = [0, 30, 60, 90];
const LEVEL_ICON = ['⬜', '🥉', '🥈', '🥇'];

/**
 * 학습 분야(점검 · 영어)의 엠블럼만 낸다 — 카드 목록이 그 분야의 카드만 오므로, 다른 분야의
 * 엠블럼은 늘 '카드 없음'으로 보인다. 분야를 주지 않으면 점검이다.
 */
export function calcEmblems(
  cardMap: Map<string, { total: number; mastered: number }>,
  track: '점검' | '영어' = '점검',
): EmblemProgress[] {
  return EMBLEM_DEFS.filter((def) => (def.category === '영어') === (track === '영어')).map((def) => {
    const stat = cardMap.get(def.category) ?? { total: 0, mastered: 0 };
    const pct = percent(stat.mastered, stat.total);
    let level = 0;
    for (let i = LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
      if (pct >= LEVEL_THRESHOLDS[i]) { level = i; break; }
    }
    return {
      category: def.category,
      emoji: def.emoji,
      label: def.label,
      mastered: stat.mastered,
      total: stat.total,
      pct,
      level,
    };
  });
}

export function getEmblemIcon(level: number): string {
  return LEVEL_ICON[level] ?? '⬜';
}

export function getAcquiredEmblems(emblems: EmblemProgress[]): EmblemProgress[] {
  return emblems.filter((e) => e.level > 0);
}
