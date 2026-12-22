import { Stack } from 'expo-router';
import { bridgeAuth } from '../../src/data/network/bridgeAuth';
import { BridgeGate } from '../../src/components/auth/BridgeGate';

export default function AuthLayout() {
  // 웹 배포본에는 자체 로그인·가입이 없다. 주소를 직접 쳐도 브릿지 안내만 나온다.
  if (bridgeAuth.enabled) return <BridgeGate />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
