import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { learningProgramRepository } from '../data/repositories/LearningProgramRepository';
import type { EnrollmentType, ProgramOverview } from '../domain/models/LearningProgram';
import { DAILY_ASSIGNMENT_KEY } from './useDailyAssignment';
import { DAILY_QUOTA_KEY } from './useDailyQuota';
import { getSessionEpoch, assertSessionEpoch } from '../data/network/sessionEpoch';

export const LEARNING_PROGRAMS_KEY = 'learning-programs';

/** 수강신청 현황(학습방식 · 우선순위 · 신청 가능한 업종 · 코스). */
export function useLearningPrograms() {
  return useQuery({
    queryKey: [LEARNING_PROGRAMS_KEY],
    queryFn: async () => {
      const epoch = getSessionEpoch();
      const out = await learningProgramRepository.overview();
      assertSessionEpoch(epoch);
      return out;
    },
    staleTime: 30_000,
  });
}

type ProgramAction =
  | { kind: 'enroll'; type: EnrollmentType; targetId: string }
  | { kind: 'reorder'; type: EnrollmentType; ids: string[] }
  | { kind: 'cancel'; id: string };

/**
 * 신청 · 순서 변경 · 취소. 서버가 돌려준 전체 현황으로 바로 바꾸고, 오늘의 학습도 다시 받는다 —
 * 오늘 아직 시작하지 않았으면 서버가 새 우선순위로 계획을 다시 짰을 수 있다.
 */
export function useLearningProgramAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (action: ProgramAction): Promise<ProgramOverview> => {
      if (action.kind === 'enroll') return learningProgramRepository.enroll(action.type, action.targetId);
      if (action.kind === 'reorder') return learningProgramRepository.reorder(action.type, action.ids);
      return learningProgramRepository.cancel(action.id);
    },
    onSuccess: (overview) => {
      qc.setQueryData([LEARNING_PROGRAMS_KEY], overview);
      void qc.invalidateQueries({ queryKey: [DAILY_ASSIGNMENT_KEY] });
      void qc.invalidateQueries({ queryKey: [DAILY_QUOTA_KEY] });
    },
    // 다른 기기에서 바꿨으면(이미 수강 중 · 목록이 바뀜) 화면의 현황이 낡았다 — 다시 받아 같은 오류를 되풀이하지 않게 한다.
    onError: () => { void qc.invalidateQueries({ queryKey: [LEARNING_PROGRAMS_KEY] }); },
  });
}
