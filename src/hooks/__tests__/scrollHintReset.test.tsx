import { act, renderHook } from '@testing-library/react-native';
import { useScrollHasMore } from '../useScrollHasMore';

const layout = (height: number) => ({ nativeEvent: { layout: { height } } }) as never;
const scrolled = (y: number, content: number, view: number) =>
  ({ nativeEvent: { contentOffset: { y }, contentSize: { height: content }, layoutMeasurement: { height: view } } }) as never;

it('앞 카드를 끝까지 내린 채 넘겨도 새 카드의 "더 있어요"가 뜬다', () => {
  const { result } = renderHook(() => useScrollHasMore());
  act(() => { result.current.scrollProps.onLayout(layout(240)); result.current.scrollProps.onContentSizeChange(0, 530); });
  act(() => result.current.scrollProps.onScroll(scrolled(290, 530, 240)));
  expect(result.current.hasMore).toBe(false);
  // 다음 카드 — 브라우저가 위치를 스스로 0 으로 되돌리면 scroll 이벤트가 오지 않는다.
  act(() => { result.current.resetToTop(); result.current.scrollProps.onContentSizeChange(0, 480); });
  expect(result.current.hasMore).toBe(true);
});
