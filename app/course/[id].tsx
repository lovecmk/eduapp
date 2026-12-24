import React, { useRef, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/theme/ThemeProvider';
import { ScreenHeader } from '../../src/components/ui/ScreenHeader';
import { ErrorState } from '../../src/components/ui/ErrorState';
import { CenterModal } from '../../src/components/ui/CenterModal';
import { fontBody, fontBold, fontMedium } from '../../src/theme/tokens';
import { contentColumn } from '../../src/theme/layout';
import { STUDY_SESSION_SECONDS } from '../../src/constants/difficulty';
import { useLearningProgramAction, useLearningPrograms } from '../../src/hooks/useLearningPrograms';
import { APPLY_TIMING, programErrorMessage, programUnsupported, type CourseOption } from '../../src/domain/models/LearningProgram';
import {
  FALLBACK_CHART_COLOR, FORMAT_COLORS, LEARNING_TYPE_COLORS, courseDurationLabel, courseIntro, estimatedDays, newCardShare,
  orderedFormats, orderedLearningTypes, percentOf, planSummary, sumCounts,
} from '../../src/domain/courseDetail';
import { toast } from '../../src/store/toastStore';

/**
 * 수강신청 탭 › 수강신청 › 코스학습 › 코스 상세 — 코스 소개 · 학습유형 · 문제형식 · 예상 기간을 보고 신청하거나 취소한다.
 * 코스 정보는 수강신청 현황(GET /learning/programs)을 그대로 쓴다. 옛 서버가 소개 필드를 보내지 않으면 빈 블록은 숨긴다.
 */
export default function CourseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { theme, fontScale: fs } = useTheme();
  const c = theme.colors;
  const programs = useLearningPrograms();
  const action = useLearningProgramAction();
  const [open, setOpen] = useState(true);
  const [confirmCancel, setConfirmCancel] = useState(false);
  // 확인 버튼을 빠르게 두 번 누르면 요청이 두 번 나간다 — 끝나기 전 두 번째 탭을 막는다.
  const sending = useRef(false);
  const data = programs.data;
  const course = data?.courses.find(co => co.id === id);
  const enrollment = course ? data?.enrollments.find(e => e.type === 'COURSE' && e.targetId === course.id) : undefined;
  const busy = action.isPending;

  const body = { color: c.textSecondary, fontSize: 13 * fs, lineHeight: 19 * fs, fontFamily: fontBody };

  const enroll = (co: CourseOption) => {
    if (busy || sending.current) return;
    sending.current = true;
    action.mutate({ kind: 'enroll', type: 'COURSE', targetId: co.id }, {
      onSuccess: () => toast(`${co.title} 수강신청을 마쳤어요 · ${APPLY_TIMING}`, 'success', 3200),
      onError: (e) => toast(programErrorMessage(e, '수강신청하지 못했어요'), 'warn', 2600),
      onSettled: () => { sending.current = false; },
    });
  };
  const cancel = () => {
    if (!course || !enrollment || busy || sending.current) return;
    sending.current = true;
    setConfirmCancel(false);
    action.mutate({ kind: 'cancel', id: enrollment.id }, {
      onSuccess: () => toast(`${course.title} 수강을 취소했어요 · ${APPLY_TIMING}`, 'success', 3200),
      onError: (e) => toast(programErrorMessage(e, '취소하지 못했어요'), 'warn', 2600),
      onSettled: () => { sending.current = false; },
    });
  };

  if (programs.isLoading || programUnsupported(programs.error) || programs.isError || !data || !course) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <ScreenHeader title="수강신청" />
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48, ...contentColumn }}>
          {programs.isLoading ? <ActivityIndicator style={{ marginTop: 60 }} color={c.primary} />
            : programUnsupported(programs.error) ? <Text style={{ ...body, textAlign: 'center', marginTop: 60 }}>수강신청은 서버 업데이트 뒤에 열려요.</Text>
            : programs.isError || !data ? <ErrorState message="코스 정보를 불러오지 못했어요" onRetry={() => programs.refetch()} />
            : <Text testID="course-detail-missing" style={{ ...body, textAlign: 'center', marginTop: 60 }}>이 코스는 지금 신청할 수 없어요.{'\n'}수강신청 목록에서 다시 골라 주세요.</Text>}
        </ScrollView>
      </View>
    );
  }

  const dailySeconds = STUDY_SESSION_SECONDS;
  const share = newCardShare(data.shares.review);
  const days = estimatedDays(course.estimatedSeconds, dailySeconds, share);
  const plan = planSummary({ cardCount: course.cardCount, totalSeconds: course.estimatedSeconds, dailySeconds, newShare: share });
  const intro = courseIntro(course.shortIntro, course.description);
  const types = orderedLearningTypes(course.learningTypes);
  const typeTotal = sumCounts(types);
  const formats = orderedFormats(course.formats);
  const formatTotal = sumCounts(formats);
  const formatKinds = formats.filter(f => f.count > 0).length;
  const done = course.cardCount > 0 && course.learned >= course.cardCount;
  const enrolled = course.enrolled;
  const footerLabel = enrolled ? (enrollment ? '신청 완료 · 다시 누르면 취소' : '신청 완료') : done ? '모두 학습함' : '수강신청';
  const footerDisabled = busy || (enrolled ? !enrollment : done);

  const sectionTitle = (title: string, right?: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
      <Text accessibilityRole="header" style={{ color: c.textPrimary, fontSize: 17 * fs, fontFamily: fontBold }}>{title}</Text>
      {right ? <Text style={{ color: c.textSecondary, fontSize: 13 * fs, fontFamily: fontMedium }}>{right}</Text> : null}
    </View>
  );
  const blocks: { key: string; node: React.ReactNode }[] = [];
  if (course.description) blocks.push({ key: 'intro', node: <>
    {sectionTitle('코스 소개')}
    <Text style={{ color: c.textPrimary, fontSize: 14.5 * fs, lineHeight: 25 * fs, fontFamily: fontBody }}>{course.description}</Text>
  </> });
  if (course.targetAudience.length) blocks.push({ key: 'audience', node: <>
    {sectionTitle('권장대상')}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
      {course.targetAudience.map((t, i) => <View key={`${i}-${t}`} style={{ backgroundColor: c.primary + '14', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 }}>
        <Text style={{ color: c.primary, fontSize: 13 * fs, fontFamily: fontMedium }}>{t}</Text>
      </View>)}
    </View>
  </> });
  if (course.learningGoals.length) blocks.push({ key: 'goals', node: <>
    {sectionTitle('학습목표')}
    {course.learningGoals.map((g, i) => <View key={`${i}-${g}`} style={{ flexDirection: 'row', gap: 10, marginTop: i ? 9 : 0 }}>
      <View style={{ width: 19, height: 19, borderRadius: 10, backgroundColor: c.primary + '1F', alignItems: 'center', justifyContent: 'center', marginTop: 2 * fs }}>
        <Ionicons name="checkmark" size={13} color={c.primary} />
      </View>
      <Text style={{ flex: 1, color: c.textPrimary, fontSize: 14.5 * fs, lineHeight: 22 * fs, fontFamily: fontBody }}>{g}</Text>
    </View>)}
  </> });
  if (course.courseOutline.length) blocks.push({ key: 'outline', node: <>
    {sectionTitle('내용구성')}
    {course.courseOutline.map((o, i) => <View key={`${i}-${o.title}`} style={{ flexDirection: 'row', gap: 14, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
      <View style={{ width: 30, height: 29, borderRadius: 9, backgroundColor: c.primary + '14', alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: c.primary, fontSize: 12.5 * fs, fontFamily: fontBold }}>{String(i + 1).padStart(2, '0')}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.textPrimary, fontSize: 14.5 * fs, fontFamily: fontBold }}>{o.title}</Text>
        {o.detail ? <Text style={{ ...body, fontSize: 13.5 * fs, marginTop: 2 }}>{o.detail}</Text> : null}
      </View>
    </View>)}
  </> });
  if (typeTotal > 0) blocks.push({ key: 'types', node: <>
    {sectionTitle('학습유형', `총 ${typeTotal}장`)}
    {types.map(t => {
      const pct = percentOf(t.count, typeTotal);
      return <View key={t.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 9, marginVertical: 6 }}
        accessible accessibilityLabel={`${t.name} ${t.count}장 ${pct}%`}>
        <Text style={{ width: 76 * fs, color: c.textPrimary, fontSize: 14 * fs, fontFamily: fontBody }} numberOfLines={1}>{t.name}</Text>
        <View style={{ flex: 1, height: 10, borderRadius: 7, backgroundColor: c.surfaceAlt, overflow: 'hidden' }}>
          <View style={{ width: `${pct}%`, height: 10, borderRadius: 7, backgroundColor: LEARNING_TYPE_COLORS[t.name] ?? FALLBACK_CHART_COLOR }} />
        </View>
        <Text style={{ width: 40 * fs, textAlign: 'right', color: c.textPrimary, fontSize: 14 * fs, fontFamily: fontBold }}>{t.count}장</Text>
        <Text style={{ width: 36 * fs, textAlign: 'right', color: c.textSecondary, fontSize: 13 * fs, fontFamily: fontBody }}>{pct}%</Text>
      </View>;
    })}
  </> });
  if (formatTotal > 0) blocks.push({ key: 'formats', node: <>
    {sectionTitle('문제형식', `${formatKinds}가지 형식`)}
    <View style={{ flexDirection: 'row', gap: 4, height: 14, borderRadius: 8, overflow: 'hidden', marginVertical: 8 }} importantForAccessibility="no-hide-descendants">
      {formats.filter(f => f.count > 0).map(f => <View key={f.name} style={{ flex: f.count, borderRadius: 3, backgroundColor: FORMAT_COLORS[f.name] ?? FALLBACK_CHART_COLOR }} />)}
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10, columnGap: 24, marginTop: 6 }}>
      {formats.map(f => <View key={f.name} style={{ width: '45%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 7 }}>
        <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: FORMAT_COLORS[f.name] ?? FALLBACK_CHART_COLOR }} />
        <Text style={{ flex: 1, color: c.textPrimary, fontSize: 14 * fs, fontFamily: fontBody }} numberOfLines={1}>{f.name}</Text>
        <Text style={{ color: c.textPrimary, fontSize: 14 * fs, fontFamily: fontBold }}>{f.count}장</Text>
      </View>)}
    </View>
  </> });
  if (course.estimatedSeconds > 0) blocks.push({ key: 'plan', node: (
    <View testID="course-detail-plan" style={{ padding: 16, borderRadius: 14, backgroundColor: c.primary + '12' }}>
      <Text style={{ color: c.textPrimary, fontSize: 15 * fs, fontFamily: fontBold }}>{plan.title}</Text>
      <Text style={{ ...body, fontSize: 13.5 * fs, lineHeight: 20 * fs, marginTop: 5 }}>{plan.body}</Text>
    </View>
  ) });

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScreenHeader title="수강신청" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32, ...contentColumn }}>
        <View testID="course-detail-hero" style={{ backgroundColor: c.primary, borderTopLeftRadius: 19, borderTopRightRadius: 19, paddingHorizontal: 20, paddingVertical: 22 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ color: c.textOnPrimary, opacity: 0.85, fontSize: 13 * fs, fontFamily: fontMedium }}>코스학습</Text>
            {course.courseLevel ? <View style={{ backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 30, paddingHorizontal: 11, paddingVertical: 4 }}>
              <Text style={{ color: c.textOnPrimary, fontSize: 12.5 * fs, fontFamily: fontMedium }}>난이도  {course.courseLevel}</Text>
            </View> : null}
          </View>
          <Text accessibilityRole="header" style={{ color: c.textOnPrimary, fontSize: 23 * fs, lineHeight: 31 * fs, fontFamily: fontBold, marginTop: 14 }}>{course.title}</Text>
          {intro ? <Text style={{ color: c.textOnPrimary, opacity: 0.92, fontSize: 14.5 * fs, lineHeight: 22 * fs, fontFamily: fontBody, marginTop: 8 }}>{intro}</Text> : null}
        </View>

        <View testID="course-detail-stats" style={{ flexDirection: 'row', borderWidth: 1, borderTopWidth: 0, borderColor: c.border, backgroundColor: c.surfaceAlt, paddingVertical: 15 }}>
          {[
            { label: '학습카드', value: `${course.cardCount}장` },
            { label: '총 학습시간', value: courseDurationLabel(course.estimatedSeconds) },
            { label: '예상 기간', value: days > 0 ? `약 ${days}일` : '-' },
          ].map((s, i) => <View key={s.label} style={{ flex: 1, alignItems: 'center', borderLeftWidth: i ? 1 : 0, borderLeftColor: c.border }}>
            <Text style={{ color: c.textSecondary, fontSize: 12.5 * fs, fontFamily: fontBody }}>{s.label}</Text>
            <Text style={{ color: c.textPrimary, fontSize: 18 * fs, fontFamily: fontBold, marginTop: 2 }}>{s.value}</Text>
          </View>)}
        </View>

        {blocks.length > 0 ? <>
          <Pressable testID="course-detail-toggle" accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(v => !v)}
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 13, borderWidth: 1, borderTopWidth: 0, borderColor: c.border, borderBottomLeftRadius: 18, borderBottomRightRadius: 18 }}>
            <Text style={{ color: c.primary, fontSize: 14.5 * fs, fontFamily: fontBold }}>{open ? '상세설명 접기' : '상세설명 펼치기'}</Text>
            <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={c.primary} />
          </Pressable>
          {open ? <View testID="course-detail-blocks">
            {blocks.map((b, i) => <View key={b.key} style={{ paddingVertical: 22, paddingHorizontal: 2, borderBottomWidth: i < blocks.length - 1 && blocks[i + 1].key !== 'plan' ? 1 : 0, borderBottomColor: c.border }}>
              {b.node}
            </View>)}
          </View> : null}
        </> : <View style={{ height: 1, borderBottomWidth: 1, borderColor: c.border, borderBottomLeftRadius: 18, borderBottomRightRadius: 18 }} />}
      </ScrollView>

      <View style={{ paddingHorizontal: 19, paddingTop: 12, paddingBottom: 14, backgroundColor: c.surface, borderTopWidth: 1, borderTopColor: c.border }}>
        <View style={contentColumn}>
          <Pressable testID="course-detail-enroll" accessibilityRole="button" accessibilityState={{ disabled: footerDisabled, selected: enrolled }} disabled={footerDisabled}
            onPress={() => (enrolled ? setConfirmCancel(true) : enroll(course))}
            style={{ alignItems: 'center', paddingVertical: 13, borderRadius: 14,
              backgroundColor: enrolled ? c.primary + '1A' : footerDisabled ? c.surfaceAlt : c.primary, opacity: busy ? 0.6 : 1 }}>
            {busy ? <ActivityIndicator color={enrolled ? c.primary : c.textOnPrimary} />
              : <Text style={{ color: enrolled ? c.primary : footerDisabled ? c.textSecondary : c.textOnPrimary, fontSize: 15 * fs, fontFamily: fontBold }}>{footerLabel}</Text>}
          </Pressable>
          <Text style={{ textAlign: 'center', color: c.textSecondary, fontSize: 12 * fs, fontFamily: fontBody, marginTop: 7 }}>{APPLY_TIMING}</Text>
        </View>
      </View>

      <CenterModal visible={confirmCancel} onClose={() => setConfirmCancel(false)} title="수강을 취소할까요?" icon="alert-circle-outline">
        <Text style={{ color: c.textSecondary, fontSize: 13.5 * fs, lineHeight: 20 * fs, fontFamily: fontBody }}>
          {course.title} 수강을 취소해요. 지금까지의 학습이력과 복습할 카드는 그대로 남아요.
        </Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
          <Pressable accessibilityRole="button" onPress={() => setConfirmCancel(false)} style={{ flex: 1, alignItems: 'center', paddingVertical: 11, borderRadius: 12, backgroundColor: c.surfaceAlt }}>
            <Text style={{ color: c.textPrimary, fontWeight: '700' }}>계속 수강</Text>
          </Pressable>
          <Pressable accessibilityRole="button" testID="course-detail-confirm-cancel" disabled={busy} onPress={cancel} style={{ flex: 1, alignItems: 'center', paddingVertical: 11, borderRadius: 12, backgroundColor: c.error }}>
            <Text style={{ color: '#fff', fontWeight: '800' }}>수강 취소</Text>
          </Pressable>
        </View>
      </CenterModal>
    </View>
  );
}
