const mockPlatform = { OS: 'android' };
jest.mock('react-native', () => ({ Platform: mockPlatform }));
const mockUpdates = { isEnabled: true };
jest.mock('expo-updates', () => mockUpdates);
const mockFetchNative = jest.fn();
const mockReloadNative = jest.fn();
jest.mock('../NativeUpdateService', () => ({ fetchNativeUpdate: () => mockFetchNative(), reloadNativeUpdate: () => mockReloadNative() }));
const mockFetchRemote = jest.fn();
const mockApply = jest.fn();
jest.mock('../UpdateService', () => ({
  fetchRemoteVersion: () => mockFetchRemote(),
  isUpdateAvailable: (v: { buildNumber: number }) => v.buildNumber > 1,
  applyUpdate: (v: unknown) => mockApply(v),
}));
import { applyCheckedUpdate, checkAppUpdateNow } from '../manualUpdateCheck';

beforeEach(() => { mockPlatform.OS = 'android'; mockUpdates.isEnabled = true; jest.clearAllMocks(); });

it('네이티브: 새 OTA 를 받으면 ready, 없으면 latest', async () => {
  mockFetchNative.mockResolvedValueOnce({ buildNumber: 5 });
  await expect(checkAppUpdateNow()).resolves.toBe('ready');
  await applyCheckedUpdate();
  expect(mockReloadNative).toHaveBeenCalled();
  mockFetchNative.mockResolvedValueOnce(null);
  await expect(checkAppUpdateNow()).resolves.toBe('latest');
});

it('OTA 를 쓰지 않는 빌드는 unsupported', async () => {
  mockUpdates.isEnabled = false;
  await expect(checkAppUpdateNow()).resolves.toBe('unsupported');
  expect(mockFetchNative).not.toHaveBeenCalled();
});

it('웹: version.json 이 더 새로우면 ready, 적용 시 그 버전으로 새로고침', async () => {
  mockPlatform.OS = 'web';
  const remote = { buildNumber: 9 };
  mockFetchRemote.mockResolvedValueOnce(remote);
  await expect(checkAppUpdateNow()).resolves.toBe('ready');
  await applyCheckedUpdate();
  expect(mockApply).toHaveBeenCalledWith(remote);
  mockFetchRemote.mockResolvedValueOnce({ buildNumber: 1 });
  await expect(checkAppUpdateNow()).resolves.toBe('latest');
});
