import type { IStatsRepository } from '../../domain/repositories/IStatsRepository';
import type { StudyStats } from '../../domain/models/StudyStats';
import { UNSUPPORTED_WEAKNESS, type StudyWeakness } from '../../domain/models/StudyWeakness';
import type { StatsDTO, WeaknessDTO } from '../dto/StatsDTO';
import { StatsMapper } from '../mappers/StatsMapper';
import { WeaknessMapper } from '../mappers/WeaknessMapper';
import { apiClient } from '../network/ApiClient';

/** 이 서버가 취약분야 API 를 아직 모른다 — 다시 시도해도 소용없다. */
export function weaknessUnsupported(e: unknown): boolean {
  const status = e && typeof e === 'object' && 'status' in e ? (e as { status?: unknown }).status : undefined;
  return status === 404 || status === 405 || status === 501;
}

export class StatsRepository implements IStatsRepository {
  async getStudyStats(): Promise<StudyStats> {
    const dto = await apiClient.get<StatsDTO>('/inner/api/v1/stats');
    return StatsMapper.toDomain(dto);
  }

  async getWeakness(): Promise<StudyWeakness> {
    try {
      const dto = await apiClient.get<WeaknessDTO>('/inner/api/v1/stats/weakness');
      return WeaknessMapper.toDomain(dto);
    } catch (e) {
      if (weaknessUnsupported(e)) return { ...UNSUPPORTED_WEAKNESS, areas: [] };
      throw e;
    }
  }
}
