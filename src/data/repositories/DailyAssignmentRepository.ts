import type { IDailyAssignmentRepository } from '../../domain/repositories/IDailyAssignmentRepository';
import type { DailyAssignment, DailyCard } from '../../domain/models/DailyAssignment';
import type { CardDifficulty } from '../../domain/models/LearningCard';
import type { CardDTO } from '../dto/CardDTO';
import { CardMapper } from '../mappers/CardMapper';
import { apiClient } from '../network/ApiClient';
import { dateKey } from '../../utils/dateKey';
import { setPersonalReviewPolicy, type PersonalReviewPolicy } from '../network/personalReviewPolicy';
import { ApiError } from '../network/errors';
import { assertSessionEpoch, getSessionEpoch } from '../network/sessionEpoch';
import { DAILY_NEW_CARDS, DAILY_REVIEW_CARDS } from '../../constants/learning';
import type { LearningDay } from '../../utils/workday';
import type { LearningMode } from '../../domain/models/LearningProgram';
const MODES: readonly LearningMode[] = ['COURSE', 'INDUSTRY', 'BASIC'];
export interface TodayPlanDTO {
  learning_day?: LearningDay;
  personalized?: boolean;
  review_policy?: PersonalReviewPolicy;
  day?: string;
	resets_at?: string;
  difficulty_cd?: string;
  target_count?: number;
  done_count?: number;
  /** 오늘 신규 카드를 고른 학습방식과 그 이름(코스명 · 업종명 · 기본학습). */
  mode?: string;
  mode_title?: string;
  /** 오늘 카드의 예상 학습시간 합계(초, 목표 180초). */
  estimated_seconds?: number;
  cards?: (CardDTO & { kind?: string; done?: boolean; recommend_reason?: string; recommend_score?: number })[];
}

const DIFFICULTY: Record<string, CardDifficulty> = {
  EASY: 'easy',
  MEDIUM: 'medium',
  HARD: 'hard',
};

/**
 * 실서버 오늘의 학습.
 *  · get() → GET /inner/api/v1/learning/today
 *
 * 편성은 서버가 정한다. 앱이 직접 고르면 기기마다 다른 목록이 나오고, 앱을
 * 지우면 진도가 초기화되며, 관리자가 출제 정책을 바꿔도 아무 일이 일어나지 않는다.
 */
export class DailyAssignmentRepository implements IDailyAssignmentRepository {
  constructor(private readonly onValidated?: (dto: TodayPlanDTO) => Promise<void>) {}
  async get(): Promise<DailyAssignment> {
    const epoch = getSessionEpoch();
    const dto = await apiClient.get<TodayPlanDTO>('/inner/api/v1/learning/today');
    assertSessionEpoch(epoch);
    const result = this.parse(dto);
    if (this.onValidated) {
      try { await this.onValidated(dto); } catch { /* Cache is optional. */ }
      assertSessionEpoch(epoch);
    }
    return result;
  }

  parse(dto: TodayPlanDTO): DailyAssignment {
    if (!dto || !Array.isArray(dto.cards)) throw new ApiError(502, '오늘의 학습 응답 형식이 올바르지 않습니다', 'server');
    const count = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
    if (dto.target_count != null && !count(dto.target_count) || dto.done_count != null && (!count(dto.done_count) || dto.done_count > dto.cards.length)) throw new ApiError(502, '오늘의 학습 목표 응답이 올바르지 않습니다', 'server');
    if (dto.personalized === true) {
      const invalid = () => new ApiError(502, '개인화 학습 배포 계약이 올바르지 않습니다', 'server');
      if (dto.cards.length > DAILY_NEW_CARDS + DAILY_REVIEW_CARDS || dto.cards.some(c => !c || !['NEW', 'REVIEW'].includes(c.kind ?? '') || typeof c.done !== 'boolean' || typeof c.recommend_reason !== 'string' || !c.recommend_reason || c.recommend_score != null && (typeof c.recommend_score !== 'number' || !Number.isFinite(c.recommend_score)))) throw invalid();
      if (dto.cards.filter(c => c.kind === 'NEW').length > DAILY_NEW_CARDS || dto.cards.filter(c => c.kind === 'REVIEW').length > DAILY_REVIEW_CARDS || dto.target_count !== dto.cards.length || dto.done_count !== dto.cards.filter(c => c.done).length) throw invalid();
      const policy = dto.review_policy;
      if (!policy || ![policy.first_days, policy.repeat_days].every(value => Number.isInteger(value) && value >= 1 && value <= 365)) throw invalid();
      if (dto.day != null || dto.resets_at != null) {
        const parts = typeof dto.day === 'string' ? /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(dto.day) : null;
        if (!parts || typeof dto.resets_at !== 'string') throw invalid();
        const [year, month, day] = parts.slice(1).map(Number);
        const at = new Date(Date.UTC(year, month, day));
        if (at.getUTCFullYear() !== year || at.getUTCMonth() !== month || at.getUTCDate() !== day || Date.parse(dto.resets_at) !== Date.UTC(year, month, day + 1) - 9 * 3600000) throw invalid();
      }
    }
    const cards: DailyCard[] = dto.cards.map((c) => ({
      card: CardMapper.toDomain(c),
      // 모르는 값은 '새로 배우는 것'으로 본다 — 복습이라고 잘못 말하면
      // 사용자는 배운 적 없는 문제를 "또 나왔다"고 여긴다.
      kind: c.kind === 'REVIEW' ? 'review' : 'new',
      done: c.done === true,
      recommendReason: c.recommend_reason,
      recommendScore: c.recommend_score,
    }));
    if (new Set(cards.map(c => c.card.id)).size !== cards.length) throw new ApiError(502, '오늘의 학습에 중복 카드가 있습니다', 'server');
    // Older servers and cached decks may still put reviews first. Keep each group's order.
    cards.sort((a, b) => Number(a.kind === 'review') - Number(b.kind === 'review'));
    // Install policy only after the entire deck has passed validation.
    // 개인화 엔진 대상자가 수강신청 편성을 받는 날에도 서버는 실제 복습 주기를 함께 보낸다(personalized 는 false).
    // 값이 없거나 범위를 벗어나면 기본(첫 복습 5일 · 다시 3일)으로 돌아간다 — setPersonalReviewPolicy 가 검사한다.
    setPersonalReviewPolicy(dto.review_policy ?? null);
    return {
      learningDay: dto.learning_day,
      day: dto.day ?? dateKey(new Date()),
      difficulty: DIFFICULTY[(dto.difficulty_cd ?? '').toUpperCase()] ?? 'easy',
      // 목표를 못 받았으면 실제 배정 수를 목표로 삼는다 — 0 을 그대로 쓰면
      // 화면이 "0/0" 을 그리며 오늘 할 일이 없는 것처럼 보인다.
      targetCount: dto.target_count && dto.target_count > 0 ? dto.target_count : cards.length,
      cards,
      doneCount: dto.done_count ?? cards.filter((c) => c.done).length,
      mode: MODES.includes(dto.mode as LearningMode) ? dto.mode as LearningMode : undefined,
      modeTitle: typeof dto.mode_title === 'string' && dto.mode_title ? dto.mode_title : undefined,
      estimatedSeconds: count(dto.estimated_seconds) ? dto.estimated_seconds : undefined,
    };
  }
}
