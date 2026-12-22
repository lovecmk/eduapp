import { gateMessage } from '../BridgeGate';
import { bridgeAuth } from '../../../data/network/bridgeAuth';
import { ApiError } from '../../../data/network/errors';

jest.mock('expo-router', () => ({ useRouter: () => ({ replace: jest.fn() }) }));

it('모바일 앱(기본)에서는 브릿지 전용 입장이 꺼져 있다', () => {
  expect(bridgeAuth.enabled).toBe(false);
});

it('못 들어간 이유마다 다른 안내를 준다', () => {
  expect(gateMessage(null).title).toBe('브릿지에서 이용할 수 있어요');
  expect(gateMessage(new ApiError(401, '', 'unauthorized')).title).toBe('브릿지에서 이용할 수 있어요');
  expect(gateMessage(new ApiError(403, '정지된 계정', 'forbidden')).body).toBe('정지된 계정');
  expect(gateMessage(new ApiError(404, '')).title).toBe('웹 서비스를 준비하고 있어요');
  expect(gateMessage(new ApiError(0, '', 'offline')).title).toBe('브릿지에 연결하지 못했어요');
});
