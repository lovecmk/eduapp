import { useMemo } from 'react';
import { useAllTrackCards } from './useCards';
import { buildTrackProgress } from '../domain/learningTracks';
export type { TrackProgress } from '../domain/learningTracks';

/** 학습 목표(과정) — 설정의 학습 분야와 상관없이 전체 과정을 보여 준다. */
export function useTracks() {
  const { data: allCards = [], isLoading, error, refetch } = useAllTrackCards();

  const tracks = useMemo(() => buildTrackProgress(allCards), [allCards]);

  return { tracks, allCards, isLoading, error, refetch };
}
