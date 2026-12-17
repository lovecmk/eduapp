/**
 * 수강신청 › 코스 상세 — 화면 계산(순수 함수).
 *
 * 서버(GET /inner/api/v1/learning/programs)의 코스 소개 필드(short_intro · target_audience · course_level ·
 * learning_goals · course_outline · learning_types · formats)는 학습코스 엑셀에서 온다. 옛 서버는 이 필드를
 * 보내지 않으므로 모두 비어 있어도 화면이 깨지지 않아야 한다 — 빈 블록은 숨긴다.
 */
import { STUDY_SESSION_SECONDS } from '../constants/difficulty';

export interface CourseOutlineItem { title: string; detail: string }
export interface CourseCount { name: string; count: number }

/** 문제형식 표준 순서 — 없는 형식도 0장으로 보여 준다. */
export const STANDARD_FORMATS = ['객관식', 'OX', '짝 맞추기', '순서 맞추기', '주관식'] as const;
/** 학습유형 표준 순서 — 그 밖의 이름은 뒤에 붙인다. */
export const STANDARD_LEARNING_TYPES = ['기초지식형', '원리이해형', '실무지식형', '미지정'] as const;

/** 문제형식 · 학습유형 색(차트 범주색 — 테마 밖의 고정색). */
export const FORMAT_COLORS: Record<string, string> = {
  객관식: '#3882E6', OX: '#0CA58E', '짝 맞추기': '#F5A529', '순서 맞추기': '#9672DD', 주관식: '#A9B6B6',
};
export const LEARNING_TYPE_COLORS: Record<string, string> = {
  기초지식형: '#3882E6', 원리이해형: '#0CA58E', 실무지식형: '#896BE0', 미지정: '#A9B6B6',
};
export const FALLBACK_CHART_COLOR = '#A9B6B6';

/** 복습 비율을 모를 때 새 카드에 쓰는 몫(하루 시간의 70%). */
export const DEFAULT_NEW_SHARE = 0.7;

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const nonNegInt = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

/** 문자열 배열 — 배열이 아니면 [], 문자열이 아니거나 빈 항목은 버린다. */
export function textList(v: unknown): string[] {
  return Array.isArray(v) ? v.map(str).filter(Boolean) : [];
}

/** 내용구성 — title 이 없으면 detail 을 제목으로 올리고, 둘 다 없으면 버린다. */
export function outlineList(v: unknown): CourseOutlineItem[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((o): CourseOutlineItem[] => {
    if (!o || typeof o !== 'object') return [];
    const title = str((o as { title?: unknown }).title);
    const detail = str((o as { detail?: unknown }).detail);
    if (!title && !detail) return [];
    return title ? [{ title, detail }] : [{ title: detail, detail: '' }];
  });
}

/** 이름 · 장수 목록 — 이름 없는 항목은 버리고 같은 이름은 합친다(순서는 처음 나온 순). */
export function countList(v: unknown): CourseCount[] {
  if (!Array.isArray(v)) return [];
  const out: CourseCount[] = [];
  for (const o of v) {
    if (!o || typeof o !== 'object') continue;
    const name = str((o as { name?: unknown }).name);
    if (!name) continue;
    const count = nonNegInt((o as { count?: unknown }).count);
    const prev = out.find(x => x.name === name);
    if (prev) prev.count += count; else out.push({ name, count });
  }
  return out;
}

/** 한 줄 소개 — short_intro 가 없으면 설명의 첫 문장. */
export function courseIntro(shortIntro: string, description: string): string {
  const s = shortIntro.trim();
  if (s) return s;
  const d = description.trim();
  if (!d) return '';
  const firstLine = d.split(/\r?\n/)[0].trim();
  const m = firstLine.match(/^.*?[.!?。](?=\s|$)/);
  return (m ? m[0] : firstLine).trim();
}

/** 총 학습시간 표기 — 1분 미만은 초, 그 이상은 반올림한 분. */
export function courseDurationLabel(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}초`;
  return `${Math.round(s / 60)}분`;
}

/** 새 카드에 쓰는 몫 = 1 − 복습 비율. 비율이 이상하면 기본 70%. */
export function newCardShare(reviewShare: number | undefined): number {
  if (typeof reviewShare !== 'number' || !Number.isFinite(reviewShare) || reviewShare < 0 || reviewShare >= 1) return DEFAULT_NEW_SHARE;
  return 1 - reviewShare;
}

/** 예상 기간(일) = ⌈총 학습시간 ÷ (하루 시간 × 새 카드 몫)⌉. 학습시간이 없으면 0. */
export function estimatedDays(totalSeconds: number, dailySeconds = STUDY_SESSION_SECONDS, newShare = DEFAULT_NEW_SHARE): number {
  const daily = dailySeconds > 0 ? dailySeconds : STUDY_SESSION_SECONDS;
  const share = newShare > 0 && newShare <= 1 ? newShare : DEFAULT_NEW_SHARE;
  if (!(totalSeconds > 0)) return 0;
  return Math.ceil(totalSeconds / (daily * share) - 1e-9);
}

/** 비율(%) — 정수 반올림, 전체가 0이면 0. */
export function percentOf(count: number, total: number): number {
  return total > 0 ? Math.round((count / total) * 100) : 0;
}

/** 문제형식을 표준 5가지 순서로(없으면 0장), 표준 밖 형식은 뒤에 붙인다. */
export function orderedFormats(formats: readonly CourseCount[]): CourseCount[] {
  const std = STANDARD_FORMATS.map(name => ({ name, count: formats.find(f => f.name === name)?.count ?? 0 }));
  const extra = formats.filter(f => !(STANDARD_FORMATS as readonly string[]).includes(f.name) && f.count > 0);
  return [...std, ...extra];
}

/** 학습유형을 표준 순서로(있는 것만), 표준 밖 유형은 뒤에 붙인다. 0장은 숨긴다. */
export function orderedLearningTypes(types: readonly CourseCount[]): CourseCount[] {
  const rank = (n: string) => {
    const i = (STANDARD_LEARNING_TYPES as readonly string[]).indexOf(n);
    return i < 0 ? STANDARD_LEARNING_TYPES.length : i;
  };
  return types.filter(t => t.count > 0).map((t, i) => ({ t, i }))
    .sort((a, b) => rank(a.t.name) - rank(b.t.name) || a.i - b.i).map(x => x.t);
}

export const sumCounts = (list: readonly CourseCount[]) => list.reduce((s, x) => s + x.count, 0);

/** 분 단위 하루 시간 표기 — 180초 → '3분', 90초 → '1분 30초'. */
export function dailyLabel(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m === 0) return `${r}초`;
  return r ? `${m}분 ${r}초` : `${m}분`;
}

/** 학습 계획 안내 문구. */
export function planSummary(p: { cardCount: number; totalSeconds: number; dailySeconds: number; newShare: number }): { title: string; body: string } {
  const days = estimatedDays(p.totalSeconds, p.dailySeconds, p.newShare);
  const daily = dailyLabel(p.dailySeconds);
  const newPct = Math.round(p.newShare * 100);
  return {
    title: `하루 ${daily}씩, 약 ${days}일`,
    body: `새 카드 ${p.cardCount}장의 학습시간은 총 ${courseDurationLabel(p.totalSeconds)}입니다. 하루 ${daily} 중 ${newPct}%를 새 카드에, ${100 - newPct}%를 복습에 쓰는 경우의 예상 기간입니다.`,
  };
}
