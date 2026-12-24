import React, { useRef, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../src/theme/ThemeProvider';
import { ScreenHeader } from '../src/components/ui/ScreenHeader';
import { ErrorState } from '../src/components/ui/ErrorState';
import { CenterModal } from '../src/components/ui/CenterModal';
import { fontDisplay, fontBody, fontMono } from '../src/theme/tokens';
import { contentColumn } from '../src/theme/layout';
import { ROUTES } from '../src/constants/routes';
import { industryLabel } from '../src/constants/learnerFocus';
import { useLearningProgramAction, useLearningPrograms } from '../src/hooks/useLearningPrograms';
import { APPLY_TIMING, MODE_LABEL, STATUS_LABEL, kstDate, moveWithinType, programErrorMessage, programUnsupported, progressPercent, type Enrollment } from '../src/domain/models/LearningProgram';
import { toast } from '../src/store/toastStore';

const titleOf = (e: Enrollment) => (e.type === 'INDUSTRY' ? `${industryLabel(e.title)} (특) 업종` : e.title);

/**
 * 수강신청 탭 › 나의 수강현황 — 우선순위 · 상태 · 진도, 같은 유형 안의 순서 변경과 취소(요구사항 v1.1 §4).
 * 취소해도 학습이력과 복습 대상은 남는다(서버가 카드 id 로 진도를 잇는다).
 */
export default function MyCoursesScreen() {
  const { theme, fontScale: fs } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const programs = useLearningPrograms();
  const action = useLearningProgramAction();
  const [cancelTarget, setCancelTarget] = useState<Enrollment | null>(null);
  const data = programs.data;
  const busy = action.isPending;
  // 확인 버튼을 빠르게 두 번 누르면 취소 요청이 두 번 나간다 — 닫히기 전 두 번째 탭을 막는다.
  const cancelling = useRef(false);

  const fail = (e: unknown) => toast(programErrorMessage(e, '바꾸지 못했어요'), 'warn', 2600);
  const move = (e: Enrollment, delta: -1 | 1) => {
    if (!data) return;
    const ids = moveWithinType(data.enrollments, e.id, delta);
    if (ids) action.mutate({ kind: 'reorder', type: e.type, ids }, { onError: fail });
  };
  const confirmCancel = () => {
    const target = cancelTarget;
    if (!target || busy || cancelling.current) return;
    cancelling.current = true;
    setCancelTarget(null);
    action.mutate({ kind: 'cancel', id: target.id }, {
      onSuccess: () => toast(`${titleOf(target)} 수강을 취소했어요 · ${APPLY_TIMING}`, 'success', 3200),
      onError: fail,
      onSettled: () => { cancelling.current = false; },
    });
  };

  const card = { backgroundColor: c.surface, borderRadius: 14, borderWidth: 1, borderColor: c.border, padding: 14, marginTop: 10 };
  const small = { color: c.textSecondary, fontSize: 12 * fs, fontFamily: fontBody };

  const row = (e: Enrollment, sameType: Enrollment[]) => {
    const i = sameType.findIndex(x => x.id === e.id);
    const pct = progressPercent(e);
    const studying = e.status === 'STUDYING';
    return (
      <View key={e.id} testID={`enrollment-${e.id}`} style={{ ...card, borderColor: studying ? c.primary + '66' : c.border }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ color: c.primary, fontFamily: fontMono, fontWeight: '800', fontSize: 13 * fs, minWidth: 20 }}>{e.priority}</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.textPrimary, fontSize: 15 * fs, fontFamily: fontDisplay }} numberOfLines={2}>{titleOf(e)}</Text>
            <Text style={small}>{MODE_LABEL[e.type]} · {STATUS_LABEL[e.status]}</Text>
          </View>
          <IconButton icon="chevron-up" label="위로" disabled={busy || i <= 0} onPress={() => move(e, -1)} />
          <IconButton icon="chevron-down" label="아래로" disabled={busy || i < 0 || i >= sameType.length - 1} onPress={() => move(e, 1)} />
        </View>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: c.surfaceAlt, overflow: 'hidden', marginTop: 10 }}>
          <View style={{ width: `${pct}%`, height: 6, backgroundColor: studying ? c.primary : c.textSecondary }} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
          <Text style={{ ...small, fontFamily: fontMono }}>{e.learned}/{e.total}장 · {pct}%</Text>
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => setCancelTarget(e)} hitSlop={6}>
            <Text style={{ color: c.error, fontSize: 12.5 * fs, fontWeight: '700' }}>수강 취소</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScreenHeader title="나의 수강현황" />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48, ...contentColumn }}>
        {programs.isLoading ? <ActivityIndicator style={{ marginTop: 60 }} color={c.primary} /> : programUnsupported(programs.error) ? (
          <Text style={{ ...small, fontSize: 13 * fs, textAlign: 'center', marginTop: 60 }}>수강현황은 서버 업데이트 뒤에 열려요.</Text>
        ) : programs.isError || !data ? (
          <ErrorState message="수강현황을 불러오지 못했어요" onRetry={() => programs.refetch()} />
        ) : <>
          <Text style={{ ...small, fontSize: 13 * fs, lineHeight: 19 * fs }}>
            위에 있는 학습부터 진행해요. 코스는 업종보다 먼저이고, 같은 유형 안에서만 순서를 바꿀 수 있어요. 순서를 바꾸거나 취소하면 {APPLY_TIMING}.
          </Text>
          {data.enrollments.map(e => row(e, data.enrollments.filter(x => x.type === e.type)))}
          <View testID="enrollment-basic-row" style={{ ...card, borderColor: data.basic.status === 'STUDYING' ? c.primary + '66' : c.border }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ color: c.primary, fontFamily: fontMono, fontWeight: '800', fontSize: 13 * fs, minWidth: 20 }}>{data.basic.priority}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.textPrimary, fontSize: 15 * fs, fontFamily: fontDisplay }}>기본학습</Text>
                <Text style={small}>{data.basic.status === 'STUDYING' ? '수강 중' : '대기 · 신청한 학습을 마치면 자동 복귀'} · 신청 없이 상시</Text>
              </View>
            </View>
          </View>
          <Pressable accessibilityRole="button" onPress={() => router.push(ROUTES.enrollment as never)}
            style={{ marginTop: 16, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, borderWidth: 1, borderColor: c.primary, paddingHorizontal: 16, paddingVertical: 8 }}>
            <Ionicons name="add" size={16} color={c.primary} />
            <Text style={{ color: c.primary, fontWeight: '800', fontSize: 13 * fs }}>수강신청하기</Text>
          </Pressable>
          {data.completed.length > 0 && <>
            <Text style={{ color: c.textPrimary, fontSize: 14 * fs, fontFamily: fontDisplay, marginTop: 24 }}>완료한 학습</Text>
            {data.completed.map(e => (
              <View key={e.id} style={card}>
                <Text style={{ color: c.textPrimary, fontSize: 14 * fs, fontFamily: fontDisplay }}>{titleOf(e)}</Text>
                <Text style={small}>{MODE_LABEL[e.type]} · {e.learned}/{e.total}장 완료{kstDate(e.completedAt) ? ` · ${kstDate(e.completedAt)}` : ''}</Text>
              </View>
            ))}
          </>}
        </>}
      </ScrollView>
      <CenterModal visible={cancelTarget !== null} onClose={() => setCancelTarget(null)} title="수강을 취소할까요?" icon="alert-circle-outline">
        <Text style={{ color: c.textSecondary, fontSize: 13.5 * fs, lineHeight: 20 * fs, fontFamily: fontBody }}>
          {cancelTarget ? titleOf(cancelTarget) : ''} 수강을 취소해요. 지금까지의 학습이력과 복습할 카드는 그대로 남아요.
        </Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
          <Pressable accessibilityRole="button" onPress={() => setCancelTarget(null)} style={{ flex: 1, alignItems: 'center', paddingVertical: 11, borderRadius: 12, backgroundColor: c.surfaceAlt }}>
            <Text style={{ color: c.textPrimary, fontWeight: '700' }}>계속 수강</Text>
          </Pressable>
          <Pressable accessibilityRole="button" testID="confirm-cancel-enrollment" disabled={busy} onPress={confirmCancel} style={{ flex: 1, alignItems: 'center', paddingVertical: 11, borderRadius: 12, backgroundColor: c.error }}>
            <Text style={{ color: '#fff', fontWeight: '800' }}>수강 취소</Text>
          </Pressable>
        </View>
      </CenterModal>
    </View>
  );
}

function IconButton({ icon, label, disabled, onPress }: { icon: 'chevron-up' | 'chevron-down'; label: string; disabled: boolean; onPress: () => void }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} hitSlop={4}
      style={{ width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceAlt, opacity: disabled ? 0.35 : 1 }}>
      <Ionicons name={icon} size={18} color={c.textPrimary} />
    </Pressable>
  );
}
