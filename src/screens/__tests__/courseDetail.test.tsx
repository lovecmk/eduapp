// 수강신청 › 코스 상세 — 목업(하루3분ON_전선배선_코스상세_통합형) 구조 · 신청/취소 토글 회귀 테스트.

const mockMutate = jest.fn();
let mockData: unknown;
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useNavigation: () => undefined,
  useLocalSearchParams: () => ({ id: 'c1' }),
}));
jest.mock('../../hooks/useLearningPrograms', () => ({
  useLearningPrograms: () => ({ data: mockData, isLoading: false, isError: false, error: null, refetch: jest.fn() }),
  useLearningProgramAction: () => ({ mutate: mockMutate, isPending: false }),
}));
jest.mock('../../store/toastStore', () => ({ toast: jest.fn() }));

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import CourseDetailScreen from '../../../app/course/[id]';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { parseProgramOverview } from '../../data/repositories/LearningProgramRepository';

jest.mock('../../data/network/ApiClient', () => ({ apiClient: { get: jest.fn(), post: jest.fn() } }));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const course = {
  id: 'c1', title: '전선·배선 화재안전과 현장점검', description: '천장 속에 전원코드를 고정하면 안전할까요?', card_count: 50, learned_count: 0, estimated_seconds: 1440,
  short_intro: '난연·내열·내화를 구분하고 배선의 화재 위험을 짚어봅니다.', target_audience: ['배선 점검을 처음 맡은 직원'], course_level: '기초~중급',
  learning_goals: ['난연·내열·내화의 차이를 설명할 수 있습니다.'], course_outline: [{ title: '전선의 구조', detail: '도체와 절연체의 역할' }],
  learning_types: [{ name: '기초지식형', count: 15 }, { name: '원리이해형', count: 16 }, { name: '실무지식형', count: 19 }],
  formats: [{ name: '객관식', count: 34 }, { name: 'OX', count: 9 }, { name: '짝 맞추기', count: 5 }, { name: '순서 맞추기', count: 2 }],
};
const overview = (enrolled: boolean, extra: Record<string, unknown> = {}) => parseProgramOverview({
  enrollments: enrolled ? [{ id: 'e1', type_cd: 'COURSE', target_id: 'c1', title: course.title, priority: 1, status_cd: 'STUDYING', total: 50, learned: 0 }] : [],
  industries: [], courses: [{ ...course, enrolled, ...extra }], shares: { review: 0.3 },
});
const renderScreen = () => render(
  <SafeAreaProvider initialMetrics={metrics}><ThemeProvider><CourseDetailScreen /></ThemeProvider></SafeAreaProvider>,
);

beforeEach(() => { mockMutate.mockReset(); });

it('목업 구조대로 히어로 · 통계 · 상세 블록을 그리고 접을 수 있다', () => {
  mockData = overview(false);
  renderScreen();
  expect(screen.getByText('난이도  기초~중급')).toBeTruthy();
  expect(screen.getByText(course.short_intro)).toBeTruthy();
  expect(screen.getByText('50장')).toBeTruthy();
  expect(screen.getByText('24분')).toBeTruthy();
  expect(screen.getByText('약 12일')).toBeTruthy();
  for (const t of ['코스 소개', '권장대상', '학습목표', '내용구성', '학습유형', '문제형식']) expect(screen.getByText(t)).toBeTruthy();
  expect(screen.getByText('총 50장')).toBeTruthy();
  expect(screen.getByText('4가지 형식')).toBeTruthy();
  expect(screen.getByText('주관식')).toBeTruthy();
  expect(screen.getByText('01')).toBeTruthy();
  expect(screen.getByText('하루 3분씩, 약 12일')).toBeTruthy();
  fireEvent.press(screen.getByTestId('course-detail-toggle'));
  expect(screen.queryByTestId('course-detail-blocks')).toBeNull();
  expect(screen.getByText('상세설명 펼치기')).toBeTruthy();
});

it('옛 서버(소개 필드 없음)에서도 화면을 유지하고 빈 블록은 숨긴다', () => {
  mockData = parseProgramOverview({ enrollments: [], industries: [], courses: [{ id: 'c1', title: '옛 코스', card_count: 4, estimated_seconds: 45 }] });
  renderScreen();
  expect(screen.getByText('옛 코스')).toBeTruthy();
  expect(screen.getByText('45초')).toBeTruthy();
  expect(screen.queryByText(/난이도/)).toBeNull();
  expect(screen.queryByText('학습유형')).toBeNull();
  expect(screen.queryByText('문제형식')).toBeNull();
});

it('수강신청 버튼은 신청 API 를, 신청 후에는 확인 뒤 취소 API 를 부른다', () => {
  mockData = overview(false);
  const { unmount } = renderScreen();
  fireEvent.press(screen.getByTestId('course-detail-enroll'));
  expect(mockMutate).toHaveBeenCalledWith({ kind: 'enroll', type: 'COURSE', targetId: 'c1' }, expect.anything());
  unmount();

  mockMutate.mockReset();
  mockData = overview(true);
  renderScreen();
  expect(screen.getByText('신청 완료 · 다시 누르면 취소')).toBeTruthy();
  fireEvent.press(screen.getByTestId('course-detail-enroll'));
  expect(mockMutate).not.toHaveBeenCalled();
  fireEvent.press(screen.getByTestId('course-detail-confirm-cancel'));
  expect(mockMutate).toHaveBeenCalledWith({ kind: 'cancel', id: 'e1' }, expect.anything());
});
