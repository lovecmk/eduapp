export interface StatsDTO {
  streak_days: number;
  best_streak: number;
  total_learned: number;
  total_cards: number;
  accuracy_rate: number; // 0~100
  due_today: number;
  weekly: { label: string; count: number }[];
  category_breakdown: { category: string; total: number; mastered: number; accuracy: number }[];
  rankings: { rank: number; nickname: string; score: number }[];
  /** 파생 학습 인사이트(통계 강화) — 구버전 서버 호환을 위해 선택적. */
  insights?: {
    weekly_total: number;
    active_days: number;
    avg_per_active_day: number;
    top_category: string;
    top_category_accuracy: number;
    weak_category: string;
    weak_category_accuracy: number;
    level: number;
    level_title: string;
    next_level_in: number;
  };
}

/**
 * GET /inner/api/v1/stats/weakness — 중분류별 개인 취약도.
 * 옛 서버에는 라우트가 없다(404/405/501). 모든 필드를 선택적으로 두어 빠진 값을 매퍼가 메운다.
 */
export interface WeaknessSubDTO {
  name?: string | null;
  learned?: number | null;
  hard?: number | null;
  normal?: number | null;
  quiz_wrong?: number | null;
  lapses?: number | null;
  score?: number | null;
}

export interface WeaknessCardDTO {
  card_id?: string | null;
  title?: string | null;
  sub?: string | null;
  rating?: string | null;
  quiz?: string | null;
  reps?: number | null;
  lapses?: number | null;
  last_reviewed_at?: string | null;
}

export interface WeaknessAreaDTO {
  category_cd?: string | null;
  category?: string | null;
  group?: string | null;
  learned?: number | null;
  available?: number | null;
  hard?: number | null;
  normal?: number | null;
  easy?: number | null;
  quiz_correct?: number | null;
  quiz_wrong?: number | null;
  reps?: number | null;
  lapses?: number | null;
  lapse_rate?: number | null;
  peer_rate?: number | null;
  gap?: number | null;
  score?: number | null;
  level?: string | null;
  subs?: WeaknessSubDTO[] | null;
  cards?: WeaknessCardDTO[] | null;
}

export interface WeaknessDTO {
  learned?: number | null;
  peer_available?: boolean | null;
  areas?: WeaknessAreaDTO[] | null;
}
