import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../src/theme/ThemeProvider';
import { ScreenHeader } from '../src/components/ui/ScreenHeader';
import { SegmentedControl } from '../src/components/ui/SegmentedControl';
import { ErrorState } from '../src/components/ui/ErrorState';
import { fontDisplay, fontBody, fontMono } from '../src/theme/tokens';
import { contentColumn } from '../src/theme/layout';
import { ROUTES } from '../src/constants/routes';
import { industryLabel } from '../src/constants/learnerFocus';
import { useLearningProgramAction, useLearningPrograms } from '../src/hooks/useLearningPrograms';
import { APPLY_TIMING, MODE_LABEL, TYPE_PRIORITY, formatSeconds, programErrorMessage, programUnsupported, progressPercent, type EnrollmentType } from '../src/domain/models/LearningProgram';
import { toast } from '../src/store/toastStore';

const TABS = ['기본학습', '업종별 학습', '코스학습'] as const;

/**
 * 수강신청 탭 › 수강신청 — 하루3분ON 학습운영 요구사항 v1.1 §4.
 *
 * 기본학습은 신청 없이 늘 작동하고, 업종 · 코스는 신청해야 우선 학습이 시작된다(업종 · 코스 복수 신청).
 * 우선순위는 코스(1) > 업종(2) > 기본(3)이고 학습자가 바꿀 수 없다. 신청해도 하루 학습량(약 3분)은 같다 —
 * 오늘의 신규 카드를 어디서 고를지만 바뀐다.
 */
export default function EnrollmentScreen() {
  const { theme, fontScale: fs } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const [tab, setTab] = useState(0);
  const programs = useLearningPrograms();
  const action = useLearningProgramAction();
  const data = programs.data;

  const enroll = (type: EnrollmentType, targetId: string, title: string) => {
    action.mutate({ kind: 'enroll', type, targetId }, {
      onSuccess: () => toast(`${title} 수강신청을 마쳤어요 · ${APPLY_TIMING}`, 'success', 3200),
      onError: (e) => toast(programErrorMessage(e, '수강신청하지 못했어요'), 'warn', 2600),
    });
  };

  const card = { backgroundColor: c.surface, borderRadius: 14, borderWidth: 1, borderColor: c.border, padding: 16, marginTop: 10 };
  const body = { color: c.textSecondary, fontSize: 13 * fs, lineHeight: 19 * fs, fontFamily: fontBody };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScreenHeader title="수강신청" />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48, ...contentColumn }}>
        {programs.isLoading ? <ActivityIndicator style={{ marginTop: 60 }} color={c.primary} /> : programUnsupported(programs.error) ? (
          <Text style={{ ...body, textAlign: 'center', marginTop: 60 }}>수강신청은 서버 업데이트 뒤에 열려요.{'\n'}지금은 기본학습으로 하루 3분 학습이 이어집니다.</Text>
        ) : programs.isError || !data ? (
          <ErrorState message="수강신청 정보를 불러오지 못했어요" onRetry={() => programs.refetch()} />
        ) : <>
          <View testID="enrollment-current" style={{ ...card, marginTop: 0, backgroundColor: c.primary + '12', borderColor: c.primary + '44' }}>
            <Text style={{ color: c.textSecondary, fontSize: 12 * fs, fontFamily: fontBody }}>지금 학습방식</Text>
            <Text style={{ color: c.textPrimary, fontSize: 17 * fs, fontFamily: fontDisplay, marginTop: 4 }}>
              {MODE_LABEL[data.mode]}{data.mode === 'INDUSTRY' && data.modeTitle ? ` · ${industryLabel(data.modeTitle)}` : data.mode === 'COURSE' && data.modeTitle ? ` · ${data.modeTitle}` : ''}
            </Text>
            <Text style={{ ...body, marginTop: 6 }}>우선순위: 코스학습(1) › 업종별 학습(2) › 기본학습(3). 신청해도 하루 학습량은 약 3분 그대로예요. {APPLY_TIMING}.</Text>
            <Pressable accessibilityRole="link" onPress={() => router.push(ROUTES.myCourses as never)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 10 }}>
              <Text style={{ color: c.primary, fontWeight: '700', fontSize: 13 * fs }}>나의 수강현황 보기 (신청 {data.enrollments.length}개)</Text>
              <Ionicons name="chevron-forward" size={14} color={c.primary} />
            </Pressable>
          </View>

          <View style={{ marginTop: 16 }}>
            <SegmentedControl options={[...TABS]} selectedIndex={tab} onChange={setTab} />
          </View>

          {tab === 0 && <View testID="enrollment-basic">
            <View style={card}>
              <Row label="3순위" title="기본학습" badge={data.basic.status === 'STUDYING' ? '수강 중' : '대기 · 자동 복귀'} />
              <Text style={{ ...body, marginTop: 8 }}>
                신청 없이 늘 작동해요. 내 학습 분야의 검수를 마친 카드에서 새 카드를 고르고, 취약 분야를 골랐다면 그 분야 카드를 약 {Math.round(data.shares.basicWeak * 100)}%, 그 밖의 카드를 약 {Math.round((1 - data.shares.basicWeak) * 100)}% 비율로 배포합니다(취약 분야는 위험관리 › 화재·폭발 중분류예요). 신청한 업종 · 코스를 모두 마치면 자동으로 돌아옵니다.
              </Text>
              <Text style={{ color: c.textPrimary, fontWeight: '700', marginTop: 12, fontSize: 13 * fs }}>내 취약 분야</Text>
              <Text style={{ ...body, marginTop: 4 }}>{data.basic.weakAreas.length ? data.basic.weakAreas.join(', ') : '아직 고르지 않았어요 — 고르지 않아도 학습할 수 있어요'}</Text>
              <Pressable accessibilityRole="button" onPress={() => router.push(ROUTES.learnerInfo)} style={{ alignSelf: 'flex-start', marginTop: 12, borderRadius: 999, borderWidth: 1, borderColor: c.primary, paddingHorizontal: 14, paddingVertical: 7 }}>
                <Text style={{ color: c.primary, fontWeight: '700', fontSize: 13 * fs }}>맞춤 학습 정보에서 바꾸기</Text>
              </Pressable>
            </View>
          </View>}

          {tab === 1 && <View testID="enrollment-industries">
            <Text style={{ ...body, marginTop: 12 }}>
              특별 업종(특)은 사회적 이슈 · 신종위험에 대응해 중점 학습할 업종이에요. 신청하면 그 업종 카드 {Math.round(data.shares.industry * 100)}%, 그 밖의 카드 {Math.round((1 - data.shares.industry) * 100)}% 비율로 배포하고, 업종 카드를 모두 학습하면 끝납니다.
            </Text>
            {data.industries.map((i) => {
              const done = i.cardCount > 0 && i.learned >= i.cardCount;
              const disabled = i.enrolled || i.cardCount === 0 || done || action.isPending;
              return <View key={i.name} style={card}>
                <Row label={`${TYPE_PRIORITY.INDUSTRY}순위`} title={`${industryLabel(i.name)} (특)`} badge={i.enrolled ? '신청함' : undefined} />
                <Progress learned={i.learned} total={i.cardCount} />
                <ActionButton
                  label={i.enrolled ? '수강 중' : i.cardCount === 0 ? '카드 준비 중' : done ? '모두 학습함' : '수강신청'}
                  disabled={disabled}
                  onPress={() => enroll('INDUSTRY', i.name, `${industryLabel(i.name)} 업종`)}
                />
              </View>;
            })}
          </View>}

          {tab === 2 && <View testID="enrollment-courses">
            <Text style={{ ...body, marginTop: 12 }}>특정 주제를 체계적으로 배우는 과정이에요. 신청하면 1순위로, 코스에 정해진 순서대로 학습하고 코스 카드를 모두 마치면 끝납니다.</Text>
            {data.courses.length === 0 ? <View style={{ ...card, alignItems: 'center', paddingVertical: 28 }}>
              <Ionicons name="library-outline" size={28} color={c.textSecondary} />
              <Text style={{ ...body, marginTop: 8, textAlign: 'center' }}>지금 신청할 수 있는 코스가 없어요.{'\n'}새 코스가 열리면 여기에 표시됩니다.</Text>
            </View> : data.courses.map((co) => {
              const done = co.cardCount > 0 && co.learned >= co.cardCount;
              const openDetail = () => router.push(ROUTES.course(co.id) as never);
              // 카드 전체를 한 단추로 감싸면 Android TalkBack 이 안쪽 '수강신청' 단추에 초점을 주지 못한다 —
              // 소개 영역 · 수강신청 · 상세 보기 링크를 따로 둔다.
              return <View key={co.id} style={card}>
                <Pressable testID={`enrollment-course-${co.id}`} accessibilityRole="button" accessibilityHint="코스 상세를 열어요"
                  onPress={openDetail} style={({ pressed }) => pressed && { opacity: 0.85 }}>
                  <Row label={`${TYPE_PRIORITY.COURSE}순위`} title={co.title} badge={co.enrolled ? '신청함' : undefined} />
                  {co.shortIntro || co.description ? <Text style={{ ...body, marginTop: 6 }} numberOfLines={2}>{co.shortIntro || co.description}</Text> : null}
                  <Text style={{ color: c.textSecondary, fontSize: 12 * fs, marginTop: 6, fontFamily: fontMono }}>{co.cardCount}장 · 전체 약 {formatSeconds(co.estimatedSeconds)}</Text>
                  <Progress learned={co.learned} total={co.cardCount} />
                </Pressable>
                <ActionButton
                  label={co.enrolled ? '수강 중' : done ? '모두 학습함' : '수강신청'}
                  disabled={co.enrolled || done || action.isPending}
                  onPress={() => enroll('COURSE', co.id, co.title)}
                />
                <Pressable accessibilityRole="link" accessibilityLabel={`${co.title} 코스 상세 보기`} onPress={openDetail} hitSlop={8}
                  style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 8, alignSelf: 'flex-start' }, pressed && { opacity: 0.7 }]}>
                  <Text style={{ color: c.primary, fontWeight: '700', fontSize: 13 * fs }}>코스 상세 보기</Text>
                  <Ionicons name="chevron-forward" size={14} color={c.primary} />
                </Pressable>
              </View>;
            })}
          </View>}
        </>}
      </ScrollView>
    </View>
  );
}

function Row({ label, title, badge }: { label: string; title: string; badge?: string }) {
  const { theme, fontScale: fs } = useTheme();
  const c = theme.colors;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ backgroundColor: c.surfaceAlt, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>
        <Text style={{ color: c.textSecondary, fontSize: 11 * fs, fontWeight: '800' }}>{label}</Text>
      </View>
      <Text style={{ flex: 1, color: c.textPrimary, fontSize: 15 * fs, fontFamily: fontDisplay }} numberOfLines={2}>{title}</Text>
      {badge ? <View style={{ backgroundColor: c.primary + '1A', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
        <Text style={{ color: c.primary, fontSize: 11 * fs, fontWeight: '800' }}>{badge}</Text>
      </View> : null}
    </View>
  );
}

function Progress({ learned, total }: { learned: number; total: number }) {
  const { theme, fontScale: fs } = useTheme();
  const c = theme.colors;
  const pct = progressPercent({ learned, total });
  return (
    <View style={{ marginTop: 10 }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: Math.max(total, 1), now: learned }}>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: c.surfaceAlt, overflow: 'hidden' }}>
        <View style={{ width: `${pct}%`, height: 6, backgroundColor: c.primary }} />
      </View>
      <Text style={{ color: c.textSecondary, fontSize: 12 * fs, marginTop: 4, fontFamily: fontMono }}>{learned}/{total}장 학습 · {pct}%</Text>
    </View>
  );
}

function ActionButton({ label, disabled, onPress }: { label: string; disabled: boolean; onPress: () => void }) {
  const { theme, fontScale: fs } = useTheme();
  const c = theme.colors;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={{ alignSelf: 'flex-end', marginTop: 10, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: disabled ? c.surfaceAlt : c.primary }}>
      <Text style={{ color: disabled ? c.textSecondary : c.textOnPrimary, fontWeight: '800', fontSize: 13 * fs }}>{label}</Text>
    </Pressable>
  );
}
