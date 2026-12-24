import React from 'react';
import { View, ScrollView } from 'react-native';
import { useTheme } from '../src/theme/ThemeProvider';
import { useSettingsStore } from '../src/store/settingsStore';
import { ScreenHeader } from '../src/components/ui/ScreenHeader';
import { LearnerProfileFields } from '../src/components/settings/LearnerProfileFields';
import { LearnerFocusFields } from '../src/components/settings/LearnerFocusFields';
import { useCompanyJobSync } from '../src/hooks/useCompanyJobSync';
import { contentColumn } from '../src/theme/layout';

/**
 * 수강신청 › 맞춤 학습 정보 — 직무 · 경력 · 관심분야 · 취약 분야 · 희망 업종을 고친다.
 * 내 프로필(사진 · 소개)에 있던 학습용 항목을 수강신청 쪽으로 옮긴 화면이다. 값은 계정 설정으로 동기화된다.
 */
export default function LearnerInfoScreen() {
  const { theme } = useTheme();
  const companyJob = useCompanyJobSync();
  const { job, experience, interests, setLearnerProfile, toggleInterest } = useSettingsStore();
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <ScreenHeader title="맞춤 학습 정보" />
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 4, paddingBottom: 48, ...contentColumn }} showsVerticalScrollIndicator={false}>
        <LearnerProfileFields job={job} experience={experience} interests={interests} companyJob={companyJob}
          onJob={value => setLearnerProfile(value, experience)}
          onExperience={value => setLearnerProfile(companyJob || job, value)}
          onInterest={toggleInterest} />
        <LearnerFocusFields />
      </ScrollView>
    </View>
  );
}
