import { basicsComplete, basicsHint, holdDailyWelcome, missingBasics, shouldPromptLearningProfile } from '../learnerProfile';

describe('학습 프로필 기본정보(직무 · 경력 필수)', () => {
  it('직무 · 경력 둘 다 있어야 완료다', () => {
    expect(basicsComplete({ job: '안전점검', experience: '3년 미만' })).toBe(true);
    expect(basicsComplete({ job: '  ', experience: '3년 미만' })).toBe(false);
    expect(basicsComplete({ job: '안전점검', experience: '' })).toBe(false);
  });
  it('회사 계정 직무가 있으면 직무 입력을 대신한다', () => {
    expect(missingBasics({ job: '', experience: '10년 이상', companyJob: '소방설비 관리' })).toEqual({ job: false, experience: false });
  });
  it('예전 자유 입력 경력도 인정한다', () => {
    expect(basicsComplete({ job: '점검', experience: '5년차' })).toBe(true);
  });
  it('빠진 항목을 알려 준다', () => {
    expect(basicsHint({ job: '', experience: '' })).toBe('직무와 경력을 입력해주세요');
    expect(basicsHint({ job: '', experience: '3년 미만' })).toBe('직무를 입력해주세요');
    expect(basicsHint({ job: '점검', experience: '' })).toBe('경력을 선택해주세요');
    expect(basicsHint({ job: '점검', experience: '3년 미만' })).toBe('');
  });
});


const base = { userId: 'u', faction: 'flame', settingsRestored: true, job: '', experience: '', alreadyPrompted: false };

describe('최초 학습 프로필 안내', () => {
  it('진영이 있고 설정 복원을 마친 계정에 직무 · 경력이 비었으면 연다', () => {
    expect(shouldPromptLearningProfile(base)).toBe(true);
    expect(shouldPromptLearningProfile({ ...base, job: '점검' })).toBe(true);
  });
  it('채웠거나 회사 계정 직무 + 경력이 있으면 열지 않는다', () => {
    expect(shouldPromptLearningProfile({ ...base, job: '점검', experience: '3년 미만' })).toBe(false);
    expect(shouldPromptLearningProfile({ ...base, companyJob: '설비 관리', experience: '10년 이상' })).toBe(false);
  });
  it('설정을 서버에서 다 읽기 전 · 진영 선택 전 · 이미 안내했으면 열지 않는다', () => {
    expect(shouldPromptLearningProfile({ ...base, settingsRestored: false })).toBe(false);
    expect(shouldPromptLearningProfile({ ...base, faction: null })).toBe(false);
    expect(shouldPromptLearningProfile({ ...base, alreadyPrompted: true })).toBe(false);
    expect(shouldPromptLearningProfile({ ...base, userId: undefined })).toBe(false);
  });
});

describe('오늘의 학습 팝업 미루기', () => {
  const done = { job: '점검', experience: '3년 미만' };
  it('설정 복원 중이거나 직무 · 경력이 비었으면 미룬다', () => {
    expect(holdDailyWelcome({ settingsRestored: false, settingsFailed: false, ...done })).toBe(true);
    expect(holdDailyWelcome({ settingsRestored: true, settingsFailed: false, job: '', experience: '' })).toBe(true);
  });
  it('채웠거나 설정 복원이 실패했으면 띄운다', () => {
    expect(holdDailyWelcome({ settingsRestored: true, settingsFailed: false, ...done })).toBe(false);
    expect(holdDailyWelcome({ settingsRestored: false, settingsFailed: true, job: '', experience: '' })).toBe(false);
  });
});
