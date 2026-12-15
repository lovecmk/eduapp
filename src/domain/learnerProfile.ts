/**
 * 학습 프로필 기본정보 — 하루3분ON 학습운영 요구사항 v1.1 §2 '01 직무 / 업무 연차 · 필수'.
 *
 * 회사 계정에 직무(jobTitle)가 있으면 그것을 직무로 쓴다(직접 입력하지 않는다).
 * 경력은 예전 자유 입력 값도 그대로 인정한다 — 다시 고르라고 막지 않는다.
 */
export interface ProfileBasics {
  job: string;
  experience: string;
  /** 회사 계정이 알려 준 직무. 있으면 직무 입력을 대신한다. */
  companyJob?: string;
}

export function missingBasics(p: ProfileBasics): { job: boolean; experience: boolean } {
  return {
    job: !(p.companyJob?.trim() || p.job.trim()),
    experience: !p.experience.trim(),
  };
}

export function basicsComplete(p: ProfileBasics): boolean {
  const m = missingBasics(p);
  return !m.job && !m.experience;
}

/** 빠진 항목을 한 문장으로 — 가입 화면 · 시작하기 단계의 안내. 다 채웠으면 빈 문자열. */
export function basicsHint(p: ProfileBasics): string {
  const m = missingBasics(p);
  if (m.job && m.experience) return '직무와 경력을 입력해주세요';
  if (m.job) return '직무를 입력해주세요';
  if (m.experience) return '경력을 선택해주세요';
  return '';
}

/** 홈이 최초 학습 프로필 화면을 열지 — useLearningProfilePrompt 가 쓴다. */
export function shouldPromptLearningProfile(input: {
  userId?: string;
  companyJob?: string;
  faction: string | null;
  settingsRestored: boolean;
  job: string;
  experience: string;
  alreadyPrompted: boolean;
}): boolean {
  // 진영이 없으면 진영 선택 화면이 같은 학습 프로필 단계를 먼저 거친다.
  // 계정 설정을 서버에서 다 읽기 전에는 빈 값이 '미입력'인지 '아직 안 옴'인지 알 수 없다 — 묻지 않는다.
  if (!input.userId || input.faction === null || !input.settingsRestored || input.alreadyPrompted) return false;
  return !basicsComplete({ job: input.job, experience: input.experience, companyJob: input.companyJob });
}
