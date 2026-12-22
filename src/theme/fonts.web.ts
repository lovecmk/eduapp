import { FontDisplay } from 'expo-font';

/**
 * 웹 글꼴 — 원본은 다섯 개에 8.4MB 라 첫 화면이 몇 초씩 늦는다. 공식 부분 글꼴(woff2)은
 * 합쳐서 약 1.1MB 다. `SWAP` 은 받는 동안 글자를 숨기지 않고 시스템 글꼴로 먼저 보여 준다.
 */
const swap = (uri: number) => ({ uri, display: FontDisplay.SWAP });

export const APP_FONTS = {
  'Jua-Regular': swap(require('../../assets/fonts/web/jua-latin-400-normal.woff2')),
  'Pretendard-Regular': swap(require('../../assets/fonts/web/Pretendard-Regular.subset.woff2')),
  'Pretendard-Medium': swap(require('../../assets/fonts/web/Pretendard-Medium.subset.woff2')),
  'Pretendard-SemiBold': swap(require('../../assets/fonts/web/Pretendard-SemiBold.subset.woff2')),
  'Pretendard-Bold': swap(require('../../assets/fonts/web/Pretendard-Bold.subset.woff2')),
};
