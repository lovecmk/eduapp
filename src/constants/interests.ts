import type { Ionicons } from '@expo/vector-icons';

type IconName = keyof typeof Ionicons.glyphMap;

/**
 * 관심 분야 = 학습 분야 — '점검' 과 '영어' 중 **하나**를 고른다(2중 1택).
 *
 * 고른 분야의 문제만 나온다. 걸러 내는 것은 서버다(daily3min domain/learning_track.go):
 *   점검  기존 화재·폭발 위험 점검 카드.
 *   영어  외국어 › 영어 카드(권고사항 영어 빈칸 문제).
 * 고른 적이 없거나 예전 설비 칩(공정설비 …)만 저장된 사람은 점검이다.
 */
export const INTEREST_FIELDS = ['점검', '영어'] as const;

export type InterestField = (typeof INTEREST_FIELDS)[number];

/** 예전 앱의 설비 칩 — 저장값을 지우지 않고 읽기만 한다(모두 '점검'으로 본다). */
export const LEGACY_INTEREST_FIELDS = [
  '공정설비', '화기시설', '전기시설', '위험물시설', '가스시설', '안전관리',
  '연소시설', '피난시설', '제연시설', '소화설비', '경보설비', '기타설비',
] as const;

export const INTEREST_ICON: Record<InterestField, IconName> = {
  점검: 'shield-checkmark',
  영어: 'language',
};

export const INTEREST_COLOR: Record<InterestField, string> = {
  점검: '#2E9E5B',
  영어: '#2563EB',
};

export const INTEREST_DESCRIPTION: Record<InterestField, string> = {
  점검: '화재·폭발 위험 점검 문제',
  영어: '안전 권고사항 영어 문제',
};

/** 저장된 관심 분야에서 지금 학습 분야를 정한다 — '영어'가 있으면 영어, 아니면 점검(서버와 같은 규칙). */
export function learningTrackOf(interests: readonly string[] | null | undefined): InterestField {
  return (interests ?? []).some((v) => v.trim() === '영어') ? '영어' : '점검';
}

/** 저장해도 되는 값인가 — 지금 칩과 예전 설비 칩 모두(구버전 저장값 방어). */
export function isInterestField(v: unknown): v is string {
  return typeof v === 'string' && ([...INTEREST_FIELDS, ...LEGACY_INTEREST_FIELDS] as readonly string[]).includes(v);
}
