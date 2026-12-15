import React, { useEffect } from 'react';
import { BackHandler } from 'react-native';
import { LearningProfileFlow } from '../src/components/settings/LearningProfileFlow';
import { useGoBack } from '../src/hooks/useGoBack';

/**
 * 최초 학습 프로필 — 진영은 이미 있는데 직무 · 경력이 빈 계정(v1.1 이전에 가입한 계정 등)이 한 번 거친다.
 * 홈이 계정 설정 복원을 마친 뒤에만 연다(useLearningProfilePrompt). 새 계정은 진영 선택 화면 앞 단계에서 같은 흐름을 거친다.
 * 직무 · 경력은 요구사항상 필수라 하드웨어 뒤로가기로 건너뛰지 않는다 — 다음 단계(취약 분야 · 업종)는 건너뛸 수 있다.
 */
export default function LearningProfileScreen() {
  const goBack = useGoBack();
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, []);
  return <LearningProfileFlow totalSteps={2} finishLabel="학습 시작하기" onDone={goBack} />;
}
