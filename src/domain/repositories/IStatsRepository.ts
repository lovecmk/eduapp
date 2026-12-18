import type { StudyStats } from '../models/StudyStats';
import type { StudyWeakness } from '../models/StudyWeakness';

export interface IStatsRepository {
  getStudyStats(): Promise<StudyStats>;
  /** 중분류별 취약도. 라우트가 없는 옛 서버(404/405/501)는 오류 대신 supported:false 를 돌려준다. */
  getWeakness(): Promise<StudyWeakness>;
}
