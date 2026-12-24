import { apiClient } from '../network/ApiClient';
import { ApiError } from '../network/errors';
import type {
  CourseOption, Enrollment, EnrollmentStatus, EnrollmentType, IndustryOption, LearningMode, ProgramOverview,
} from '../../domain/models/LearningProgram';
import { countList, outlineList, textList } from '../../domain/courseDetail';

interface EnrollmentDTO {
  id?: string; type_cd?: string; target_id?: string; title?: string; priority?: number; status_cd?: string;
  total?: number; learned?: number; enrolled_at?: string; completed_at?: string;
}
interface CourseDTO {
  id?: string; title?: string; description?: string; card_count?: number; learned_count?: number; estimated_seconds?: number; enrolled?: boolean;
  // 코스 소개(새 서버) — 옛 서버는 보내지 않는다.
  short_intro?: unknown; target_audience?: unknown; course_level?: unknown; learning_goals?: unknown;
  course_outline?: unknown; learning_types?: unknown; formats?: unknown;
}
interface IndustryDTO { name?: string; card_count?: number; learned_count?: number; enrolled?: boolean }
export interface ProgramOverviewDTO {
  mode?: string; mode_title?: string;
  enrollments?: EnrollmentDTO[]; completed?: EnrollmentDTO[];
  basic?: { priority?: number; status_cd?: string; weak_areas?: string[] };
  courses?: CourseDTO[]; industries?: IndustryDTO[];
  shares?: { review?: number; basic_weak?: number; industry?: number };
}

const MODES: LearningMode[] = ['COURSE', 'INDUSTRY', 'BASIC'];
const TYPES: EnrollmentType[] = ['COURSE', 'INDUSTRY'];
const STATUSES: EnrollmentStatus[] = ['STUDYING', 'WAITING', 'COMPLETED'];
const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
const text = (v: unknown) => (typeof v === 'string' ? v : '');
const share = (v: unknown, fallback: number) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : fallback);

function enrollment(d: EnrollmentDTO): Enrollment | null {
  const type = d.type_cd as EnrollmentType;
  const status = d.status_cd as EnrollmentStatus;
  if (!d.id || !TYPES.includes(type) || !STATUSES.includes(status)) return null;
  const total = count(d.total);
  return {
    id: d.id, type, targetId: text(d.target_id), title: text(d.title) || text(d.target_id), priority: count(d.priority), status,
    total, learned: Math.min(total, count(d.learned)), enrolledAt: text(d.enrolled_at), completedAt: d.completed_at || undefined,
  };
}

/** 서버 응답을 화면 모델로 — 모르는 값은 버리고, 형식이 깨졌으면 오류로 알린다(빈 화면으로 숨기지 않는다). */
export function parseProgramOverview(dto: ProgramOverviewDTO): ProgramOverview {
  if (!dto || typeof dto !== 'object' || !Array.isArray(dto.enrollments) || !Array.isArray(dto.industries)) {
    throw new ApiError(502, '수강신청 응답 형식이 올바르지 않습니다', 'server');
  }
  const mode = MODES.includes(dto.mode as LearningMode) ? (dto.mode as LearningMode) : 'BASIC';
  const enrollments = dto.enrollments.map(enrollment).filter((e): e is Enrollment => !!e).sort((a, b) => a.priority - b.priority);
  const courses: CourseOption[] = (Array.isArray(dto.courses) ? dto.courses : []).filter(c => c && c.id).map(c => ({
    id: c.id!, title: text(c.title), description: text(c.description), cardCount: count(c.card_count), learned: count(c.learned_count),
    estimatedSeconds: count(c.estimated_seconds), enrolled: c.enrolled === true,
    shortIntro: text(c.short_intro).trim(), targetAudience: textList(c.target_audience), courseLevel: text(c.course_level).trim(),
    learningGoals: textList(c.learning_goals), courseOutline: outlineList(c.course_outline),
    learningTypes: countList(c.learning_types), formats: countList(c.formats),
  }));
  const industries: IndustryOption[] = dto.industries.filter(i => i && i.name).map(i => ({
    name: i.name!, cardCount: count(i.card_count), learned: count(i.learned_count), enrolled: i.enrolled === true,
  }));
  return {
    mode,
    modeTitle: text(dto.mode_title) || (mode === 'BASIC' ? '기본학습' : ''),
    enrollments,
    completed: (dto.completed ?? []).map(enrollment).filter((e): e is Enrollment => !!e),
    basic: {
      priority: count(dto.basic?.priority) || enrollments.length + 1,
      status: dto.basic?.status_cd === 'STUDYING' ? 'STUDYING' : 'WAITING',
      weakAreas: Array.isArray(dto.basic?.weak_areas) ? dto.basic!.weak_areas!.filter(v => typeof v === 'string') : [],
    },
    courses,
    industries,
    shares: { review: share(dto.shares?.review, 0.3), basicWeak: share(dto.shares?.basic_weak, 0.6), industry: share(dto.shares?.industry, 0.8) },
  };
}

/**
 * 수강신청(실서버) — 수강신청 탭 › 수강신청 · 나의 수강현황.
 *  · GET  /inner/api/v1/learning/programs
 *  · POST /inner/api/v1/learning/enrollments            { type_cd, target_id }
 *  · POST /inner/api/v1/learning/enrollments/order      { type_cd, ids }
 *  · POST /inner/api/v1/learning/enrollments/:id/cancel
 * 쓰기는 모두 바뀐 전체 현황을 돌려준다. 오프라인 큐에 태우지 않는다 — 신청 결과(우선순위)를 바로 보여 줘야 한다.
 */
export class LearningProgramRepository {
  async overview(): Promise<ProgramOverview> {
    return parseProgramOverview(await apiClient.get<ProgramOverviewDTO>('/inner/api/v1/learning/programs'));
  }
  async enroll(type: EnrollmentType, targetId: string): Promise<ProgramOverview> {
    return parseProgramOverview(await apiClient.post<ProgramOverviewDTO>('/inner/api/v1/learning/enrollments', { type_cd: type, target_id: targetId }));
  }
  async reorder(type: EnrollmentType, ids: string[]): Promise<ProgramOverview> {
    return parseProgramOverview(await apiClient.post<ProgramOverviewDTO>('/inner/api/v1/learning/enrollments/order', { type_cd: type, ids }));
  }
  async cancel(id: string): Promise<ProgramOverview> {
    return parseProgramOverview(await apiClient.post<ProgramOverviewDTO>(`/inner/api/v1/learning/enrollments/${encodeURIComponent(id)}/cancel`, {}));
  }
}

export const learningProgramRepository = new LearningProgramRepository();
