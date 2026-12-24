import { useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import { useSettingsStore } from '../store/settingsStore';

/**
 * 회사 계정의 직무를 맞춤 학습 정보의 직무로 맞춘다 — 회사 계정에 직무가 있으면 직접 입력하지 않는다.
 * 맞춤 학습 정보를 보여 주거나 고치는 화면(수강신청 탭 · 맞춤 학습 정보)이 부른다.
 */
export function useCompanyJobSync(): string | undefined {
  const companyJob = useAuthStore((s) => s.user?.jobTitle);
  const job = useSettingsStore((s) => s.job);
  const experience = useSettingsStore((s) => s.experience);
  const setLearnerProfile = useSettingsStore((s) => s.setLearnerProfile);
  useEffect(() => {
    if (companyJob && job !== companyJob) setLearnerProfile(companyJob, experience);
  }, [companyJob, job, experience, setLearnerProfile]);
  return companyJob;
}
