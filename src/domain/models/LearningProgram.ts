/**
 * 수강신청 — 하루3분ON 학습운영 요구사항 v1.1 §1 · §4(서버 domain/learning_program.go).
 *
 *   코스학습(1순위) > 업종별 학습(2순위) > 기본학습(3순위, 신청 없이 상시)
 *
 * 수강신청은 학습량을 늘리지 않는다 — 오늘의 신규 카드를 어디서 고를지만 바꾼다(하루 약 3분은 같다).
 * 같은 유형 안의 순서만 바꿀 수 있고, 유형 간 우선순위는 고정이다.
 */
import type { CourseCount, CourseOutlineItem } from '../courseDetail';

export type LearningMode = 'COURSE' | 'INDUSTRY' | 'BASIC';
export type EnrollmentType = 'COURSE' | 'INDUSTRY';
/** 수강 중 · 대기(진도 유지) · 완료 */
export type EnrollmentStatus = 'STUDYING' | 'WAITING' | 'COMPLETED';

export interface Enrollment {
  id: string;
  type: EnrollmentType;
  targetId: string;
  title: string;
  /** 우선순위 번호(1부터). 완료는 0. */
  priority: number;
  status: EnrollmentStatus;
  total: number;
  learned: number;
  enrolledAt: string;
  completedAt?: string;
}

export interface CourseOption {
  id: string;
  title: string;
  description: string;
  cardCount: number;
  learned: number;
  estimatedSeconds: number;
  enrolled: boolean;
  /** 한 줄 소개(옛 서버는 빈 문자열). */
  shortIntro: string;
  /** 권장대상. */
  targetAudience: string[];
  /** 난이도(기초 · 기초~중급 · 중급 · …). 모르면 빈 문자열. */
  courseLevel: string;
  learningGoals: string[];
  courseOutline: CourseOutlineItem[];
  /** 학습유형별 장수(기초지식형 · 원리이해형 · 실무지식형 · 미지정). */
  learningTypes: CourseCount[];
  /** 문제형식별 장수(객관식 · OX · 짝 맞추기 · 순서 맞추기 · 주관식). */
  formats: CourseCount[];
}

export interface IndustryOption {
  name: string;
  cardCount: number;
  learned: number;
  enrolled: boolean;
}

export interface ProgramOverview {
  mode: LearningMode;
  modeTitle: string;
  enrollments: Enrollment[];
  completed: Enrollment[];
  basic: { priority: number; status: 'STUDYING' | 'WAITING'; weakAreas: string[] };
  courses: CourseOption[];
  industries: IndustryOption[];
  /** 배포 비율 초기값(조정 가능) — 화면 안내용. */
  shares: { review: number; basicWeak: number; industry: number };
}

export const MODE_LABEL: Record<LearningMode, string> = { COURSE: '코스학습', INDUSTRY: '업종별 학습', BASIC: '기본학습' };
export const TYPE_PRIORITY: Record<LearningMode, number> = { COURSE: 1, INDUSTRY: 2, BASIC: 3 };
export const STATUS_LABEL: Record<EnrollmentStatus, string> = { STUDYING: '수강 중', WAITING: '대기 · 진도 유지', COMPLETED: '완료' };

/** 진행률(0~100). 대상이 없으면 0. */
export function progressPercent(e: { total: number; learned: number }): number {
  return e.total > 0 ? Math.min(100, Math.round((e.learned / e.total) * 100)) : 0;
}

/** 같은 유형 안에서 한 칸 올리거나 내린 id 순서. 움직일 수 없으면 null. */
export function moveWithinType(list: readonly Enrollment[], id: string, delta: -1 | 1): string[] | null {
  const target = list.find(e => e.id === id);
  if (!target) return null;
  const same = list.filter(e => e.type === target.type).sort((a, b) => a.priority - b.priority);
  const i = same.findIndex(e => e.id === id);
  const j = i + delta;
  if (j < 0 || j >= same.length) return null;
  const ids = same.map(e => e.id);
  [ids[i], ids[j]] = [ids[j], ids[i]];
  return ids;
}

/** 초를 '2분 30초' · '40초'로. */
export function formatSeconds(total: number): string {
  const s = Math.max(0, Math.round(total));
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m === 0) return `${r}초`;
  return r === 0 ? `${m}분` : `${m}분 ${r}초`;
}

/** 수강신청 API 오류를 화면 문구로 — 서버 문구가 비어 있어도 빈 토스트를 띄우지 않는다. */
export function programErrorMessage(e: unknown, fallback: string): string {
  const m = e && typeof e === 'object' && 'userMessage' in e ? String((e as { userMessage?: unknown }).userMessage ?? '') : e instanceof Error ? e.message : '';
  return m.trim() || fallback;
}

/** 이 서버가 수강신청을 아직 모른다(404 · 405 · 501) — 다시 시도해도 소용없다. */
export function programUnsupported(e: unknown): boolean {
  const status = e && typeof e === 'object' && 'status' in e ? (e as { status?: unknown }).status : undefined;
  return status === 404 || status === 405 || status === 501;
}

/** 신청 · 순서 변경 · 취소가 오늘 학습에 언제 반영되는지(요구사항 v1.1 §2). */
export const APPLY_TIMING = '오늘 학습을 시작하기 전이면 오늘부터, 이미 시작했다면 내일부터 반영돼요';

/**
 * 오늘 학습 예상 시간 — 서버가 편성하며 잰 estimated_seconds 를 그대로 쓴다.
 * 옛 서버처럼 값이 없을 때만 카드별 시간을 더한다(앱 매퍼는 학습시간 없는 카드를 40초로 채워 서버의 30초와 다르다).
 */
export function plannedSeconds(estimated: number | undefined, studySeconds: readonly (number | undefined)[]): number {
  if (estimated !== undefined && estimated > 0) return estimated;
  return studySeconds.reduce<number>((sum, s) => sum + cardSeconds(s), 0);
}

/** 서버 시각(RFC3339) → KST 'YYYY.MM.DD'. 읽을 수 없으면 빈 문자열. */
export function kstDate(iso: string | undefined): string {
  const t = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(t)) return '';
  const d = new Date(t + 9 * 3_600_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}.${pad(d.getUTCMonth() + 1)}.${pad(d.getUTCDate())}`;
}

/** 카드 한 장의 예산 시간 — 서버 service.cardSeconds 와 같다(20/30/40, 옛 60초 카드는 60, 값 없음은 30). */
export function cardSeconds(studySeconds: number | undefined): number {
  const s = studySeconds ?? 0;
  if (s <= 0) return 30;
  if (s <= 20) return 20;
  if (s <= 30) return 30;
  if (s <= 40) return 40;
  return 60;
}
