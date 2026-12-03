import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { cardRepository } from '../data/repositories';
import type { LearningCard, CardStatus } from '../domain/models/LearningCard';
import type { CardDraft } from '../domain/models/CardDraft';
import { getSessionEpoch, assertSessionEpoch } from '../data/network/sessionEpoch';

const CARDS_KEY = 'cards';
/** 학습 분야와 상관없는 전체 카드(학습 목표 화면). ['cards'] 무효화에 함께 걸린다. */
export const ALL_TRACK_CARDS_KEY = [CARDS_KEY, 'all-tracks'] as const;

export function useAllCards() {
  return useQuery({
    queryKey: [CARDS_KEY],
    queryFn: () => cardRepository.getAllCards(),
    staleTime: 30_000,
  });
}

/**
 * 학습 분야(점검 · 영어)와 상관없이 전체 과정의 카드 — 학습 목표 화면은 설정에서 고른 분야만이 아니라
 * 모든 과정을 둘러볼 수 있어야 한다. 오늘의 학습 · 학습 탭은 그대로 useAllCards(분야 카드)를 쓴다.
 */
export function useAllTrackCards(enabled = true) {
  return useQuery({
    queryKey: ALL_TRACK_CARDS_KEY,
    queryFn: () => cardRepository.getAllCards('all'),
    staleTime: 30_000,
    enabled,
  });
}

/**
 * 카드 한 장 — 분야 카드에서 먼저 찾고, 없으면(학습 목표에서 다른 분야 과정을 열었다) 전체 카드에서 찾는다.
 * 전체 목록은 분야 카드에 없을 때만 받는다.
 */
export function useCardById(id: string | undefined) {
  const track = useAllCards();
  const inTrack = id ? track.data?.find((c) => c.id === id) : undefined;
  const fallback = useAllTrackCards(!!id && !!track.data && !inTrack);
  const card = inTrack ?? (id ? fallback.data?.find((c) => c.id === id) : undefined);
  const source = inTrack || !track.data ? track : fallback;
  return { card, isLoading: track.isLoading || fallback.isLoading, error: source.error, refetch: source.refetch };
}

export function useCreateCards() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (drafts: CardDraft[]) => cardRepository.createCards(drafts),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: [CARDS_KEY] });
    },
  });
}

export function useMarkCard() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: CardStatus }) =>
      cardRepository.markCard(id, status),
    onMutate: async ({ id, status }) => {
      const epoch = getSessionEpoch();
      await queryClient.cancelQueries({ queryKey: [CARDS_KEY] });
      assertSessionEpoch(epoch);
      const prev = queryClient.getQueryData<LearningCard[]>([CARDS_KEY]);
      if (prev) {
        queryClient.setQueryData<LearningCard[]>([CARDS_KEY], (old) =>
          old?.map((c) => (c.id === id ? { ...c, status } : c))
        );
      }
      return { prev, epoch };
    },
    onError: (_err, _vars, context) => {
      if (context?.prev && context.epoch === getSessionEpoch()) {
        queryClient.setQueryData([CARDS_KEY], context.prev);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: [CARDS_KEY] });
    },
  });
}
