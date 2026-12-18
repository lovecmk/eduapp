import { useQuery } from '@tanstack/react-query';
import { statsRepository } from '../data/repositories';

export function useStudyStats() {
  return useQuery({
    queryKey: ['stats'],
    queryFn: () => statsRepository.getStudyStats(),
    staleTime: 30_000,
  });
}

/**
 * 중분류별 취약도. 키를 ['stats', …] 아래 두어 학습·동기화 후 ['stats'] 무효화가 함께 새로 고친다.
 * 옛 서버(라우트 없음)는 저장소가 supported:false 로 바꿔 주므로 여기서는 오류가 되지 않는다.
 */
export function useStudyWeakness() {
  return useQuery({
    queryKey: ['stats', 'weakness'],
    queryFn: () => statsRepository.getWeakness(),
    staleTime: 60_000,
    retry: 1,
  });
}
