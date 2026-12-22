import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '../../theme/ThemeProvider';
import { fontBody, fontDisplay } from '../../theme/tokens';
import { useAuthStore } from '../../store/authStore';
import { openBridge } from '../../data/network/bridgeAuth';
import type { ApiError } from '../../data/network/errors';
import { APP_NAME } from '../../constants/brand';
import { ROUTES } from '../../constants/routes';
import { AppLogo } from '../ui/AppLogo';
import { Button } from '../ui/Button';

/** 방금 들어갔다가 다시 튕겼으면 저절로 재시도하지 않는다 — 화면이 계속 오가지 않게. */
const REENTRY_GUARD_MS = 30_000;
let enteredAt = 0;

/** 들어가지 못한 이유를 사용자가 할 일로 바꾼다. */
export function gateMessage(error: ApiError | null): { title: string; body: string } {
  if (error?.kind === 'forbidden') {
    return { title: '이용할 수 없는 계정이에요', body: error.message || '브릿지 관리자에게 문의해 주세요.' };
  }
  if (error && (error.status === 404 || error.status === 501)) {
    return { title: '웹 서비스를 준비하고 있어요', body: '지금은 모바일 앱에서 이용해 주세요.' };
  }
  if (error && error.kind !== 'unauthorized') {
    return { title: '브릿지에 연결하지 못했어요', body: '잠시 뒤 다시 확인해 주세요.' };
  }
  return { title: '브릿지에서 이용할 수 있어요', body: '브릿지에 로그인하면 따로 로그인하지 않아도 바로 시작돼요.' };
}

/** 웹 전용 입구 — 아이디·비밀번호를 받지 않는다. 브릿지에 로그인한 사람만 통과한다. */
export function BridgeGate() {
  const { theme, fontScale: fs } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const restore = useAuthStore((s) => s.restore);
  const error = useAuthStore((s) => s.restoreError);
  const [checking, setChecking] = useState(false);

  const enter = useCallback(async () => {
    setChecking(true);
    try { await restore(); } finally { setChecking(false); }
  }, [restore]);

  useEffect(() => {
    if (!user) return;
    enteredAt = Date.now();
    router.replace(ROUTES.home as never);
  }, [user, router]);

  useEffect(() => {
    // 부팅 때 이미 물어봤으면(error 있음) 다시 묻지 않는다. 쓰는 도중 끝난 경우만 한 번 잇는다.
    if (!useAuthStore.getState().restoreError && Date.now() - enteredAt > REENTRY_GUARD_MS) void enter();
    // 다른 탭에서 브릿지에 로그인하고 돌아오면 저절로 들어간다.
    const onVisible = () => { if (document.visibilityState === 'visible') void enter(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [enter]);

  const { title, body } = gateMessage(error);
  return (
    <View testID="bridge-gate" style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center', padding: 28 }}>
      <View style={{ width: '100%', maxWidth: 400, alignItems: 'center' }}>
        <AppLogo size={64} />
        <Text style={{ color: c.textSecondary, fontSize: 13 * fs, marginTop: 12, fontFamily: fontBody }}>{APP_NAME}</Text>
        <Text accessibilityRole="header" style={{ color: c.textPrimary, fontSize: 20 * fs, lineHeight: 28 * fs, marginTop: 20, textAlign: 'center', fontFamily: fontDisplay }}>{title}</Text>
        <Text style={{ color: c.textSecondary, fontSize: 14 * fs, lineHeight: 22 * fs, marginTop: 8, marginBottom: 28, textAlign: 'center', fontFamily: fontBody }}>{body}</Text>
        <Button label="브릿지로 이동" onPress={openBridge} style={{ width: '100%' }} />
        <Button label="다시 확인" variant="outline" loading={checking} onPress={() => { void enter(); }} style={{ width: '100%', marginTop: 10 }} />
      </View>
    </View>
  );
}
