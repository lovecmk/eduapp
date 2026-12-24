import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, View, Text, Pressable, ScrollView, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { EXPERIENCE_OPTIONS } from '../../constants/experience';
import { useSettingsStore } from '../../store/settingsStore';
import { useAuthStore } from '../../store/authStore';
import { basicsHint } from '../../domain/learnerProfile';
import { useTheme } from '../../theme/ThemeProvider';
import { fontBody, fontDisplay } from '../../theme/tokens';
import { hapticTap } from '../../utils/haptics';
import { Button } from '../ui/Button';
import { LearnerFocusFields } from './LearnerFocusFields';

/**
 * 최초 로그인 학습 프로필 — 하루3분ON 학습운영 요구사항 v1.1 §2.
 *
 *  ① 직무 · 업무 경력(필수) → ② 보완하고 싶은 취약 분야 · 학습 희망 업종(선택, 건너뛸 수 있다)
 *
 * 새 계정은 진영 선택 앞에서(faction-select), 진영은 있는데 직무 · 경력이 빈 옛 계정은
 * HOME 이 여는 learning-profile 화면에서 같은 흐름을 한 번 거친다. 값은 수강신청 › 맞춤 학습 정보와 같은
 * 계정 설정(동기화 · 오프라인 큐)으로 저장되고 언제든 거기에서 고칠 수 있다.
 */
export function LearningProfileFlow({ stepOffset = 0, totalSteps = 2, finishLabel, onDone }: {
  /** 이 흐름 앞에 다른 단계가 있으면 그 수(표시용). */
  stepOffset?: number;
  /** 전체 단계 수(표시용) — 진영 선택까지 있으면 3. */
  totalSteps?: number;
  /** 마지막(취약 분야 · 업종) 단계의 버튼 이름. */
  finishLabel: string;
  onDone: () => void;
}) {
  const [step, setStep] = useState<'basics' | 'focus'>('basics');
  // 둘째 단계(취약 분야 · 업종)에서 하드웨어 뒤로가기는 첫 단계로 돌아간다. 첫 단계(필수)는 화면이 막는다.
  // 단계가 바뀐 뒤에 등록하므로 화면의 막는 핸들러보다 먼저 불린다(BackHandler 는 나중 것이 먼저).
  useEffect(() => {
    if (step !== 'focus') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setStep('basics'); return true; });
    return () => sub.remove();
  }, [step]);
  if (step === 'basics') return <ProfileBasicsStep label={`시작하기 · ${stepOffset + 1} / ${totalSteps}`} onContinue={() => setStep('focus')} />;
  return <FocusStep label={`시작하기 · ${stepOffset + 2} / ${totalSteps}`} finishLabel={finishLabel} onBack={() => setStep('basics')} onDone={onDone} />;
}

function ProfileBasicsStep({ label, onContinue }: { label: string; onContinue: () => void }) {
  const { theme, fontScale: fs } = useTheme();
  const c = theme.colors;
  const companyJob = useAuthStore(s => s.user?.jobTitle)?.trim() ?? '';
  const savedJob = useSettingsStore(s => s.job);
  const savedExperience = useSettingsStore(s => s.experience);
  const [job, setJob] = useState(savedJob);
  const [picked, setPicked] = useState(savedExperience);
  const touchedJob = useRef(false);
  const touchedExperience = useRef(false);
  // 늦게 도착한 설정 복원이 처음 값을 채울 수는 있지만, 사용자가 고르고 있는 값을 덮지는 않는다.
  useEffect(() => { if (!touchedJob.current) setJob(savedJob); }, [savedJob]);
  useEffect(() => { if (!touchedExperience.current) setPicked(savedExperience); }, [savedExperience]);
  const hint = basicsHint({ job, experience: picked, companyJob });
  const legacy = !!picked && !EXPERIENCE_OPTIONS.some(option => option.value === picked);
  const confirm = () => {
    if (hint) return;
    const store = useSettingsStore.getState();
    const nextJob = (companyJob || job).trim();
    if (store.job !== nextJob || store.experience !== picked) {
      store.setLearnerProfile(nextJob, picked);
      store.markAccountSettingsChanged(Date.now());
    }
    hapticTap();
    onContinue();
  };
  return <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, padding: 24, maxWidth: 480, width: '100%', alignSelf: 'center' }}>
      <View style={{ alignItems: 'center', marginTop: 12, marginBottom: 24 }}>
        <Text style={{ fontSize: 34 }}>💼</Text>
        <Text style={{ color: c.primary, fontSize: 12 * fs, fontFamily: fontBody, marginTop: 10 }}>{label}</Text>
        <Text style={{ color: c.textPrimary, fontSize: 22 * fs, fontFamily: fontDisplay, marginTop: 8 }}>직무와 경력을 알려주세요</Text>
        <Text style={{ color: c.textSecondary, fontSize: 13 * fs, lineHeight: 20 * fs, fontFamily: fontBody, textAlign: 'center', marginTop: 8 }}>
          직무에 맞는 지식과 알맞은 난이도의 학습을 준비하는 데 써요.{'\n'}두 항목 모두 필요해요.
        </Text>
      </View>
      <Text style={{ color: c.textPrimary, fontSize: 15 * fs, fontFamily: fontDisplay }}>직무 <Text style={{ color: c.primary, fontSize: 12 * fs }}>필수</Text></Text>
      {companyJob
        ? <Text style={{ color: c.textSecondary, fontSize: 13 * fs, fontFamily: fontBody, marginTop: 8, marginBottom: 18 }}>{companyJob} · 회사 계정 정보를 사용해요</Text>
        : <TextInput accessibilityLabel="직무 (필수)" value={job} maxLength={120} placeholder="예: 안전점검, 소방설비 관리" placeholderTextColor={c.textSecondary}
          onChangeText={value => { touchedJob.current = true; setJob(value); }}
          style={{ color: c.textPrimary, borderColor: c.border, borderWidth: 1, borderRadius: 12, padding: 14, marginTop: 8, marginBottom: 18, fontSize: 15 * fs }} />}
      <Text style={{ color: c.textPrimary, fontSize: 15 * fs, fontFamily: fontDisplay, marginBottom: 8 }}>업무 경력 <Text style={{ color: c.primary, fontSize: 12 * fs }}>필수</Text></Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="업무 경력">
        {EXPERIENCE_OPTIONS.map(option => {
          const selected = picked === option.value;
          return <Pressable key={option.value} accessibilityRole="radio" accessibilityLabel={option.title}
            accessibilityState={{ checked: selected }} aria-checked={selected} onPress={() => { touchedExperience.current = true; setPicked(option.value); hapticTap(); }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 20, borderWidth: selected ? 2 : 1,
              borderColor: selected ? c.primary : c.border, backgroundColor: selected ? c.primary + '12' : c.surface, marginBottom: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: selected ? c.primary : c.textPrimary, fontSize: 16 * fs, fontFamily: fontDisplay }}>{option.title}</Text>
              <Text style={{ color: c.textSecondary, fontSize: 12.5 * fs, lineHeight: 18 * fs, fontFamily: fontBody, marginTop: 5 }}>{option.description}</Text>
            </View>
            <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: selected ? 0 : 1.5,
              borderColor: c.border, backgroundColor: selected ? c.primary : 'transparent' }}>
              {selected && <Ionicons name="checkmark" size={15} color="#fff" />}
            </View>
          </Pressable>;
        })}
      </View>
      {legacy && <Text style={{ color: c.textSecondary, fontSize: 13 * fs, fontFamily: fontBody, marginBottom: 12 }}>기존 선택: {picked} · 그대로 계속하거나 새 구간을 선택할 수 있어요.</Text>}
      <View style={{ marginTop: 'auto', paddingTop: 16 }}>
        <Button label="다음 · 맞춤 학습" onPress={confirm} disabled={!!hint} />
        <Text accessibilityLiveRegion="polite" style={{ color: c.textSecondary, fontSize: 12 * fs, lineHeight: 18 * fs, fontFamily: fontBody, textAlign: 'center', marginTop: 12 }}>{hint || '수강신청 탭의 맞춤 학습 정보에서 언제든 수정할 수 있어요.'}</Text>
      </View>
    </ScrollView>
  </SafeAreaView>;
}

function FocusStep({ label, finishLabel, onBack, onDone }: { label: string; finishLabel: string; onBack: () => void; onDone: () => void }) {
  const { theme, fontScale: fs } = useTheme();
  const c = theme.colors;
  const picked = useSettingsStore(s => s.weakAreas.length + s.industries.length > 0);
  return <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, padding: 24, maxWidth: 480, width: '100%', alignSelf: 'center' }}>
      <View style={{ alignItems: 'center', marginTop: 12, marginBottom: 4 }}>
        <Text style={{ fontSize: 34 }}>🎯</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="직무와 경력 다시 선택" onPress={onBack} style={{ padding: 8 }}>
          <Text style={{ color: c.primary, fontSize: 12 * fs, fontFamily: fontBody }}>{label} · 직무 · 경력 다시 선택</Text>
        </Pressable>
        <Text style={{ color: c.textPrimary, fontSize: 22 * fs, fontFamily: fontDisplay, marginTop: 4 }}>무엇을 먼저 보완할까요?</Text>
        <Text style={{ color: c.textSecondary, fontSize: 13 * fs, lineHeight: 20 * fs, fontFamily: fontBody, textAlign: 'center', marginTop: 8 }}>
          고르지 않아도 학습할 수 있어요. 고르면 기본학습의 새 카드에 먼저 반영돼요.
        </Text>
      </View>
      <LearnerFocusFields onboarding />
      <View style={{ marginTop: 'auto', paddingTop: 8 }}>
        <Button label={picked ? finishLabel : `건너뛰고 ${finishLabel}`} onPress={() => { hapticTap(); onDone(); }} />
        <Text style={{ color: c.textSecondary, fontSize: 12 * fs, lineHeight: 18 * fs, fontFamily: fontBody, textAlign: 'center', marginTop: 12 }}>업종 · 코스를 중점 학습하려면 수강신청 탭에서 신청하세요.</Text>
      </View>
    </ScrollView>
  </SafeAreaView>;
}
