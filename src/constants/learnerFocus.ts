/**
 * 나의 학습 프로필 — 보완하고 싶은 취약 분야 · 학습 희망 업종 및 설비(2026-12 기획 요청).
 *
 * 기본모드(오늘의 학습)는 서버가 이 값과 맞는 신규 카드를 앞세운다(daily3min domain/learner_focus.go).
 * 값은 서버 분류표 그대로 저장한다 — 취약 분야는 중분류 이름, 업종은 업종 목록(특성화는 '(특)' 포함),
 * 설비는 카드의 설비명과 비교하는 이름이다.
 */

/** 위험관리 › 화재·폭발의 중분류(서버 domain/taxonomy.go 의 순서). */
export const WEAK_AREA_OPTIONS = [
  '화기', '위험물', '가스', '전기', '공정', '화재 및 폭발 기초', '안전관리체계', '연소확대방지시설',
  '피난시설', '제연설비', '소화기구 및 자동소화장치', '수계소화설비', '가스계소화설비', '경보설비', '소화활동_용수설비',
] as const;

/** 처음에 펼쳐 보이는 취약 분야 수(나머지는 '전체 중분류 보기'로 연다). */
export const WEAK_AREA_PREVIEW = 8;

/** 업종 — 특성화 업종을 앞에 둔다(사회적 이슈 · 신종위험으로 중점 학습이 필요한 업종). */
export const INDUSTRY_OPTIONS = [
  '반도체(특)', '물류창고(특)', '배터리(특)', '자동차(특)', '전기차(특)', '조선(특)',
  '석유화학', '화학', '발전 및 변전', '전기전자', '금속가공', '식료품', '의약', '플라스틱', '섬유', '고무',
  '화장품', '펄프및제지', '요업토석', '방직', '제재및목공', '인쇄', '지공', '석유', '광업', '공정공통', '그밖의공업',
] as const;

/** 설비 — 카드의 설비명(topic_nm)과 비교한다. */
export const EQUIPMENT_OPTIONS = [
  '전선·케이블', '분전반', '변압기', 'UPS', 'ESS', '가스감지기', '특수가스 공급설비', '가스 캐비닛', '용접기',
  '보일러', '건조기', '집진기', '저장 랙', '스프링클러 헤드', '소방펌프', '감지기', '방화셔터', '제연댐퍼',
] as const;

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
