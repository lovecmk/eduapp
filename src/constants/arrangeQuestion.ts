/**
 * 순서맞추기형(ORDER) · 짝맞추기형(MATCH) — 서버 domain/arrange_question.go 와 같은 규칙.
 *
 * 서버는 choices 에 **정답 그대로**를 담아 보낸다.
 *   ORDER  정답 순서대로의 단계 3~5개.
 *   MATCH  `왼쪽 | 오른쪽` 3~5쌍(같은 줄이 정답 짝).
 * 앱이 섞어서 내고 학습자가 순서대로 누르거나 짝을 지은 뒤 정답 확인을 누른다. answer_index 는 없다.
 * 규칙에 맞지 않는 카드는 매퍼가 설명형으로 낮춘다(풀 수 없는 퀴즈로 학습이 멈추지 않게).
 */
import type { QuizExample } from '../features/quiz-examples/quiz';

export const ARRANGE_MIN_ITEMS = 3;
export const ARRANGE_MAX_ITEMS = 5;
export const MATCH_SEPARATOR = '|';

export function splitMatchPair(line: string): [string, string] | null {
  const parts = line.split(MATCH_SEPARATOR);
  if (parts.length !== 2) return null;
  const left = parts[0].trim();
  const right = parts[1].trim();
  return left && right ? [left, right] : null;
}

/** 이 보기로 문제를 낼 수 있는가 — 개수 · 빈 값 · 중복 · 짝 구분자 */
export function arrangeChoicesValid(kind: 'order' | 'match', choices: unknown): choices is string[] {
  if (!Array.isArray(choices) || choices.length < ARRANGE_MIN_ITEMS || choices.length > ARRANGE_MAX_ITEMS) return false;
  if (!choices.every((v) => typeof v === 'string' && !!v.trim() && !/[\r\n]/.test(v))) return false;
  if (kind === 'order') return new Set(choices.map((v: string) => v.trim())).size === choices.length;
  const pairs = choices.map((v: string) => splitMatchPair(v));
  if (pairs.some((p) => !p)) return false;
  return new Set(pairs.map((p) => p![0])).size === pairs.length && new Set(pairs.map((p) => p![1])).size === pairs.length;
}

/** 카드마다 늘 같은 순서로 섞는다 — 다시 열어도 같고, 정답 순서 그대로면 한 칸 돌린다 */
export function seededShuffle<T>(values: readonly T[], seed: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619) >>> 0;
  const out = [...values];
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  if (out.length > 1 && out.every((v, i) => v === values[i])) out.push(out.shift()!);
  return out;
}

/**
 * 카드 보기 → 풀이기(quiz.ts) 문제. 보기 순서는 섞고 정답 열쇠는 원래 순서로 둔다.
 * 규칙에 맞지 않으면 null.
 */
export function arrangeQuiz(card: { id: string; type?: string; title: string; question: string; choices?: string[] }): QuizExample | null {
  const kind = card.type === 'order' ? 'order' : card.type === 'match' ? 'match' : null;
  if (!kind || !arrangeChoicesValid(kind, card.choices)) return null;
  const base = { version: 1 as const, id: 'card', title: card.title || '학습카드', question: card.question || '-', explanation: '-' };
  if (kind === 'order') {
    const options = card.choices.map((text, i) => ({ id: `s${i}`, text: text.trim() }));
    return { ...base, kind: 'ordering', options: seededShuffle(options, card.id), correctOrder: options.map((o) => o.id) };
  }
  const pairs = card.choices.map((v) => splitMatchPair(v)!);
  const left = pairs.map(([text], i) => ({ id: `l${i}`, text }));
  const right = pairs.map(([, text], i) => ({ id: `r${i}`, text }));
  return { ...base, kind: 'matching', left, right: seededShuffle(right, card.id), correctPairs: pairs.map((_, i) => [`l${i}`, `r${i}`] as [string, string]) };
}
