import React from 'react';
import { ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { MenuRow, MenuSectionLabel } from '../../src/components/ui/MenuRow';
import { LearnerSummaryCard } from '../../src/components/settings/LearnerSummaryCard';
import { useCompanyJobSync } from '../../src/hooks/useCompanyJobSync';
import { ROUTES } from '../../src/constants/routes';
import { contentColumn } from '../../src/theme/layout';

/**
 * 하단 '수강신청' 탭 — 무엇을 배울지 정하는 곳(하루3분ON 학습운영 요구사항 v1.1 §4).
 * 수강신청 · 수강현황 · 학습이력과, 배포할 카드를 고르는 기준인 맞춤 학습 정보만 둔다.
 * 내 프로필 · 성취 · 활동은 우측 상단 MY(app/mypage.tsx)에 있다.
 */
export default function EnrollTabScreen() {
  const router = useRouter();
  useCompanyJobSync();
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingTop: 8, paddingBottom: 48, ...contentColumn }}>
      <MenuSectionLabel>학습</MenuSectionLabel>
      <MenuRow icon="school-outline" title="수강신청" desc="업종별 · 코스학습을 신청해요(기본학습은 늘 진행)" onPress={() => router.push(ROUTES.enrollment)} />
      <MenuRow icon="list-outline" title="나의 수강현황" desc="우선순위 · 진도를 보고 순서를 바꾸거나 취소해요" onPress={() => router.push(ROUTES.myCourses)} />
      <MenuRow icon="time-outline" title="학습이력" desc="처음 학습한 날 · 복습 횟수를 카드별로 봐요" onPress={() => router.push(ROUTES.learningHistory)} />

      <MenuSectionLabel>맞춤 학습</MenuSectionLabel>
      <LearnerSummaryCard onEdit={() => router.push(ROUTES.learnerInfo)} />
    </ScrollView>
  );
}
