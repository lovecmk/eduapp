/** These formats reuse CHOICE; answer text is the canonical selected label. */
export const SINGLE_CHOICE_FORMATS = ['현장판단형', '선택비교형'] as const;
/** 새로 만들 수 있는 기본 형식. 기초용어형은 더 이상 만들지 않는다(2026-12, 서버도 거절한다). */
export const BASE_CARD_FORMATS = ['상황형', 'OX형', '빈칸형'] as const;
/** 화면에 보이는 이름 — 저장값(format_nm)은 그대로 두고 보기 수가 드러나게 부른다 */
// 빈칸형 = 보기 중 하나를 골라 [빈칸]을 채운다(타이핑 없음) — Studio 와 같은 문제유형 이름(2026-12)
export const FORMAT_LABELS: Readonly<Record<string, string>> = { 현장판단형: '3지선다', 선택비교형: '2지선다', 빈칸형: '빈칸 채우기' };
export function formatLabel(format: string): string {
  return FORMAT_LABELS[format] ?? format;
}
/** Missing capability is an old server. Never generate unsupported formats. */
export function supportedCardFormats(reported: unknown): string[] {
  const enabled = Array.isArray(reported) ? reported : [];
  return [...BASE_CARD_FORMATS, ...SINGLE_CHOICE_FORMATS.filter(format => enabled.includes(format))];
}
export function isSingleChoiceFormat(format: string): boolean {
  return (SINGLE_CHOICE_FORMATS as readonly string[]).includes(format);
}
export function choiceCount(format: string): number {
  return format === '현장판단형' ? 3 : 2;
}
/** 상황설명은 3지선다 · 2지선다 모두 선택이다(_situation 은 옛 호출부 호환용). */
export function choiceQuestionError(format: string, choices: readonly string[], answer: string, _situation = ''): string {
  if (!isSingleChoiceFormat(format)) return '';
  if (choices.length !== choiceCount(format) || choices.some(value => !value.trim())) return `${formatLabel(format)} 보기는 비어 있지 않은 ${choiceCount(format)}개여야 합니다`;
  if (choices.some(value => /[\r\n]/.test(value))) return '각 보기는 한 줄로 입력해 주세요';
  if (new Set(choices.map(value => value.trim())).size !== choices.length) return '보기는 서로 달라야 합니다';
  if (!choices.some(value => value.trim() === answer.trim())) return '정답은 보기 중 하나와 같아야 합니다';
  return '';
}
export function choiceQuizFields(format: string, choiceText: string, answer: string) {
  if (!isSingleChoiceFormat(format)) return {};
  const choices = choiceText.replace(/\r\n/g, '\n').split('\n').map(value => value.trim());
  const index = choices.indexOf(answer.trim());
  return { choices, answer_index: index < 0 ? null : index };
}
