import type { WeaknessDTO, WeaknessAreaDTO, WeaknessCardDTO, WeaknessSubDTO } from '../dto/StatsDTO';
import {
  WEAKNESS_LEVELS,
  type StudyWeakness,
  type WeaknessArea,
  type WeaknessCard,
  type WeaknessLevel,
  type WeaknessQuiz,
  type WeaknessRating,
  type WeaknessSub,
} from '../../domain/models/StudyWeakness';

/** 숫자가 아니거나 NaN/Infinity 면 0 — 서버가 null·문자열을 보내도 화면 계산이 깨지지 않게. */
function num(v: unknown): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : 0;
}

/** 음수가 될 수 없는 건수. */
function count(v: unknown): number {
  return Math.max(0, Math.round(num(v)));
}

function score(v: unknown): number {
  return Math.min(100, Math.max(0, num(v)));
}

function str(v: unknown): string {
  return typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '';
}

function list<T>(v: unknown): T[] {
  return Array.isArray(v) ? (v.filter((x) => x && typeof x === 'object') as T[]) : [];
}

function level(v: unknown): WeaknessLevel {
  const s = str(v).toLowerCase();
  // 모르는 등급은 '판단 보류' — 취약/양호로 지어내지 않는다.
  return (WEAKNESS_LEVELS as readonly string[]).includes(s) ? (s as WeaknessLevel) : 'few';
}

function rating(v: unknown): WeaknessRating {
  const s = str(v).toUpperCase();
  return s === 'HARD' || s === 'NORMAL' || s === 'EASY' ? s : '';
}

function quiz(v: unknown): WeaknessQuiz {
  const s = str(v).toUpperCase();
  return s === 'CORRECT' || s === 'WRONG' ? s : '';
}

export class WeaknessMapper {
  static toDomain(dto: WeaknessDTO | null | undefined): StudyWeakness {
    const d = dto && typeof dto === 'object' ? dto : {};
    return {
      supported: true,
      learned: count(d.learned),
      peerAvailable: d.peer_available === true,
      areas: list<WeaknessAreaDTO>(d.areas).map(WeaknessMapper.area),
    };
  }

  static area(a: WeaknessAreaDTO, index: number): WeaknessArea {
    const category = str(a.category) || str(a.category_cd) || '분류 없음';
    return {
      categoryCd: str(a.category_cd) || `area-${index}`,
      category,
      group: str(a.group),
      learned: count(a.learned),
      available: count(a.available),
      hard: count(a.hard),
      normal: count(a.normal),
      easy: count(a.easy),
      quizCorrect: count(a.quiz_correct),
      quizWrong: count(a.quiz_wrong),
      reps: count(a.reps),
      lapses: count(a.lapses),
      lapseRate: num(a.lapse_rate),
      peerRate: num(a.peer_rate),
      gap: num(a.gap),
      score: score(a.score),
      level: level(a.level),
      subs: list<WeaknessSubDTO>(a.subs).map(WeaknessMapper.sub),
      cards: list<WeaknessCardDTO>(a.cards).map(WeaknessMapper.card),
    };
  }

  static sub(s: WeaknessSubDTO): WeaknessSub {
    return {
      name: str(s.name) || '기타',
      learned: count(s.learned),
      hard: count(s.hard),
      normal: count(s.normal),
      quizWrong: count(s.quiz_wrong),
      lapses: count(s.lapses),
      score: score(s.score),
    };
  }

  static card(c: WeaknessCardDTO, index: number): WeaknessCard {
    const last = str(c.last_reviewed_at);
    return {
      cardId: str(c.card_id) || `card-${index}`,
      title: str(c.title) || '제목 없는 카드',
      sub: str(c.sub),
      rating: rating(c.rating),
      quiz: quiz(c.quiz),
      reps: count(c.reps),
      lapses: count(c.lapses),
      ...(last ? { lastReviewedAt: last } : {}),
    };
  }
}
