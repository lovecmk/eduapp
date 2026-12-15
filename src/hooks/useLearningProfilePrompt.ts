import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { ROUTES } from '../constants/routes';
import { shouldPromptLearningProfile } from '../domain/learnerProfile';
import { useAuthStore } from '../store/authStore';
import { useFactionStore } from '../store/factionStore';
import { useSettingsStore } from '../store/settingsStore';
import { isRestored, useAccountRestoreStore } from '../store/accountRestoreStore';

/** 이번 실행에서 이미 안내한 계정 — 탭을 오가며 홈이 다시 그려져도 한 번만 연다. */
const prompted = new Set<string>();

/**
 * 최초 로그인 학습 프로필(요구사항 v1.1 §2 '직무 / 업무 연차 · 필수') — 진영은 있는데 직무 · 경력이 빈 계정에
 * 시작하기 화면을 한 번 연다. v1.1 이전에 가입했거나 다른 경로로 들어온 계정이 대상이다.
 */
export function useLearningProfilePrompt(): void {
  const router = useRouter();
  const user = useAuthStore(s => s.user);
  const faction = useFactionStore(s => s.faction);
  const settingsEntry = useAccountRestoreStore(s => s.entries.settings);
  const job = useSettingsStore(s => s.job);
  const experience = useSettingsStore(s => s.experience);
  const settingsRestored = isRestored(settingsEntry, user?.id);
  useEffect(() => {
    const userId = user?.id;
    if (!shouldPromptLearningProfile({ userId, companyJob: user?.jobTitle, faction, settingsRestored, job, experience, alreadyPrompted: !!userId && prompted.has(userId) })) return;
    prompted.add(userId!);
    router.push(ROUTES.learningProfile as never);
  }, [user?.id, user?.jobTitle, faction, settingsRestored, job, experience, router]);
}
