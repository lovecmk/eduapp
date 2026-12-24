/**
 * 나의 학습 프로필 — 보완하고 싶은 취약 분야 · 학습 희망 업종(하루3분ON 학습운영 요구사항 v1.1 §2).
 *
 * 기본학습은 취약 분야 카드를 누적 60%까지 앞세우고(서버 service/time_budget_plan.go), 희망 업종은 추천 ·
 * 보조 가중치로만 쓴다 — 희망 업종을 골라도 업종 수강신청이 생기지 않는다(수강신청 탭 › 수강신청에서 따로 신청).
 * 관심 지식 분야 · 설비 선택은 v1.1 에서 없앴다. 값은 서버 분류표 그대로 저장한다
 * (취약 분야는 중분류 이름, 업종은 특별 업종 이름 '(특)' 포함).
 */

/** 위험관리 › 화재·폭발의 중분류(서버 domain/taxonomy.go 의 순서). */
export const WEAK_AREA_OPTIONS = [
  '화기', '위험물', '가스', '전기', '공정', '화재 및 폭발 기초', '안전관리체계', '연소확대방지시설',
  '피난시설', '제연설비', '소화기구 및 자동소화장치', '수계소화설비', '가스계소화설비', '경보설비', '소화활동_용수설비',
] as const;

/** 처음에 펼쳐 보이는 취약 분야 수(나머지는 '전체 중분류 보기'로 연다). */
export const WEAK_AREA_PREVIEW = 8;

/**
 * 특별 업종(특) 6개 — 사회적 이슈 및 신종위험 등에 대응하기 위해 중점 학습할 업종(서버 domain.SpecialIndustries 순서).
 * 학습 프로필의 희망 업종과 업종별 학습(수강신청) 모두 이 목록만 고른다.
 */
export const INDUSTRY_OPTIONS = ['자동차(특)', '반도체(특)', '조선(특)', '배터리(특)', '물류창고(특)', '전기차(특)'] as const;

export const FOCUS_MAX = 15;

/** 화면 표시용 업종 이름 — 특성화 표시는 배지로 따로 보여 준다. */
export const industryLabel = (value: string) => value.replace(/\(특\)$/, '');
export const isSpecialIndustry = (value: string) => value.endsWith('(특)');

/** 저장 · 수신 값 정리: 문자열만, 공백 정리, 중복 제거, 최대 FOCUS_MAX 개. */
export function normalizeFocusList(value: unknown, allowed?: readonly string[]): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const raw of value) {
    if (typeof raw !== 'string') continue;
    const v = raw.trim().replace(/\s+/g, ' ');
    if (!v || v.length > 40 || out.includes(v) || (allowed && !allowed.includes(v))) continue;
    out.push(v);
    if (out.length >= FOCUS_MAX) break;
  }
  return out;
}

/** 목록에서 값을 넣거나 뺀다(최대 개수를 넘기면 그대로 둔다). */
export function toggleFocus(list: readonly string[], value: string): string[] {
  if (list.includes(value)) return list.filter(v => v !== value);
  return list.length >= FOCUS_MAX ? [...list] : [...list, value];
}
