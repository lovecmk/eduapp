import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { fontCute, fontMono, fontBody } from '../../theme/tokens';
import { Card } from '../ui/Card';
import { Skeleton } from '../ui/Skeleton';
import { getCategoryColor, getCategoryIcon } from '../../constants/categories';
import type { StudyWeakness, WeaknessArea, WeaknessLevel, WeaknessQuiz, WeaknessRating } from '../../domain/models/StudyWeakness';

/** 처음에 보여 줄 중분류 수 — 나머지는 '전체 보기'로 편다. */
export const WEAKNESS_VISIBLE = 5;

type Colors = ReturnType<typeof useTheme>['theme']['colors'];

export const WEAKNESS_LEVEL_LABEL: Record<WeaknessLevel, string> = {
  weak: '취약',
  watch: '주의',
  shared: '모두 어려워함',
  ok: '양호',
  few: '판단 보류',
};

function levelColor(level: WeaknessLevel, c: Colors): string {
  switch (level) {
    case 'weak': return c.error;
    case 'watch': return c.warning;
    case 'shared': return c.primary;
    case 'ok': return c.success;
    default: return c.textSecondary;
  }
}

const RATING_LABEL: Record<WeaknessRating, string> = {
  HARD: '어려워요',
  NORMAL: '보통이에요',
  EASY: '쉬워요',
  '': '기록 없음',
};

/** 앞면 퀴즈 결과 — 퀴즈가 없는 카드(설명형)는 표시하지 않는다. */
const QUIZ_LABEL: Record<WeaknessQuiz, string> = { CORRECT: '퀴즈 정답', WRONG: '퀴즈 오답', '': '' };

/** 서버의 중분류 이름(전기 등)은 앱의 4분야 키와 다르다 — 맞으면 쓰고, 아니면 대분류로, 그래도 없으면 중립. */
function areaVisual(area: WeaknessArea, c: Colors) {
  const color = getCategoryColor(area.category) ?? getCategoryColor(area.group);
  const own = getCategoryIcon(area.category);
  const icon = own !== 'document-text' ? own : getCategoryIcon(area.group);
  return { color: color ?? c.textSecondary, icon };
}

const pct = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

function ScoreBar({ score, color, height = 6 }: { score: number; color: string; height?: number }) {
  const { theme } = useTheme();
  const p = pct(score);
  return (
    <View style={{ height, backgroundColor: theme.colors.surfaceAlt, borderRadius: height / 2, overflow: 'hidden' }}>
      <View style={{ width: `${p}%`, height: '100%', backgroundColor: color, borderRadius: height / 2 }} />
    </View>
  );
}

function LevelBadge({ level }: { level: WeaknessLevel }) {
  const { theme, fontScale: fs } = useTheme();
  const color = levelColor(level, theme.colors);
  return (
    <View style={{ backgroundColor: color + '1F', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
      <Text style={{ color, fontSize: 10.5 * fs, fontWeight: '800', fontFamily: fontCute }}>{WEAKNESS_LEVEL_LABEL[level]}</Text>
    </View>
  );
}

function AreaRow({ area, peerAvailable, expanded, onToggle, last }: {
  area: WeaknessArea; peerAvailable: boolean; expanded: boolean; onToggle: () => void; last: boolean;
}) {
  const { theme, fontScale: fs } = useTheme();
  const c = theme.colors;
  const visual = areaVisual(area, c);
  const color = levelColor(area.level, c);
  const score = pct(area.score);
  // 분야는 취약 점수 하나로 본다(점수 = 퀴즈 결과 × 자기평가). 판정 수 · 잊은 횟수는 카드 한 장에만 보여 준다.
  const counts = `학습 ${area.learned}/${area.available}장`;
  const hasDetail = area.subs.length > 0 || area.cards.length > 0;

  return (
    <View style={{ paddingVertical: 10, borderBottomWidth: last ? 0 : 1, borderBottomColor: c.border }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${area.category}${area.group ? `, ${area.group}` : ''}, ${WEAKNESS_LEVEL_LABEL[area.level]}, 취약도 ${score}점, ${counts}`}
        accessibilityHint={expanded ? '눌러서 자세히 보기를 접어요' : '눌러서 소분류와 카드를 자세히 봐요'}
        onPress={onToggle}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
            <Ionicons name={visual.icon} size={14} color={visual.color} />
            <Text numberOfLines={1} style={{ color: c.textPrimary, fontSize: 13 * fs, fontWeight: '700', fontFamily: fontCute, flexShrink: 1 }}>{area.category}</Text>
            {!!area.group && (
              <Text numberOfLines={1} style={{ color: c.textSecondary, fontSize: 10.5 * fs, fontFamily: fontBody, flexShrink: 2 }}>{area.group}</Text>
            )}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <LevelBadge level={area.level} />
            <Text style={{ color, fontSize: 12 * fs, fontWeight: '900', fontFamily: fontMono, minWidth: 24, textAlign: 'right' }}>{score}</Text>
            <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={14} color={c.textSecondary} />
          </View>
        </View>
        <ScoreBar score={score} color={color} />
        <Text style={{ color: c.textSecondary, fontSize: 11 * fs, fontFamily: fontMono, marginTop: 5 }}>{counts}</Text>
        {area.level === 'shared' && peerAvailable && (
          <Text style={{ color: c.primary, fontSize: 11 * fs, fontFamily: fontCute, marginTop: 3 }}>다른 학습자도 어려워하는 분야예요</Text>
        )}
        {area.level === 'few' && (
          <Text style={{ color: c.textSecondary, fontSize: 11 * fs, fontFamily: fontCute, marginTop: 3 }}>학습한 카드가 적어 아직 판단하지 않았어요</Text>
        )}
      </Pressable>

      {expanded && (
        <View style={{ marginTop: 10, backgroundColor: c.surfaceAlt, borderRadius: 10, padding: 10, gap: 10 }}>
          {!hasDetail && (
            <Text style={{ color: c.textSecondary, fontSize: 11.5 * fs, fontFamily: fontCute }}>자세한 기록이 아직 없어요</Text>
          )}
          {area.subs.length > 0 && (
            <View>
              <Text style={{ color: c.textPrimary, fontSize: 11.5 * fs, fontWeight: '700', fontFamily: fontCute, marginBottom: 6 }}>소분류</Text>
              {area.subs.map((sub, i) => (
                <View key={`${sub.name}-${i}`} style={{ marginBottom: 7 }}
                  accessible accessibilityLabel={`소분류 ${sub.name}, 취약도 ${pct(sub.score)}점, 학습 ${sub.learned}장`}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginBottom: 3 }}>
                    <Text numberOfLines={1} style={{ color: c.textPrimary, fontSize: 11.5 * fs, fontFamily: fontCute, flexShrink: 1 }}>{sub.name}</Text>
                    <Text style={{ color: c.textSecondary, fontSize: 10.5 * fs, fontFamily: fontMono }}>취약도 {pct(sub.score)}</Text>
                  </View>
                  <ScoreBar score={sub.score} color={color} height={4} />
                </View>
              ))}
            </View>
          )}
          {area.cards.length > 0 && (
            <View>
              <Text style={{ color: c.textPrimary, fontSize: 11.5 * fs, fontWeight: '700', fontFamily: fontCute, marginBottom: 6 }}>다시 볼 카드</Text>
              {area.cards.map((card) => {
                const ratingColor = card.rating === 'HARD' ? c.error : card.rating === 'NORMAL' ? c.warning : c.textSecondary;
                return (
                  <View key={card.cardId} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 }}
                    accessible accessibilityLabel={`${card.title}${card.sub ? `, ${card.sub}` : ''}${card.quiz ? `, ${QUIZ_LABEL[card.quiz]}` : ''}, ${RATING_LABEL[card.rating]}${card.lapses > 0 ? `, 어려워요 누른 횟수 ${card.lapses}회` : ''}`}>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={2} style={{ color: c.textPrimary, fontSize: 12 * fs, fontFamily: fontCute }}>{card.title}</Text>
                      {!!card.sub && (
                        <Text numberOfLines={1} style={{ color: c.textSecondary, fontSize: 10.5 * fs, fontFamily: fontBody }}>{card.sub}</Text>
                      )}
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      {!!card.quiz && (
                        <Text style={{ color: card.quiz === 'WRONG' ? c.error : c.success, fontSize: 10.5 * fs, fontWeight: '800', fontFamily: fontCute }}>{QUIZ_LABEL[card.quiz]}</Text>
                      )}
                      <Text style={{ color: ratingColor, fontSize: 10.5 * fs, fontWeight: '800', fontFamily: fontCute }}>{RATING_LABEL[card.rating]}</Text>
                      {card.lapses > 0 && (
                        <Text style={{ color: c.textSecondary, fontSize: 10 * fs, fontFamily: fontMono }}>어려워요 {card.lapses}회</Text>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

/**
 * 취약분야 — 중분류별 개인 취약도. 통계 화면의 나머지를 막지 않도록 자기 로딩·오류·미지원 상태를 스스로 그린다.
 */
export function WeaknessSection({ data, isLoading, isError, onRetry }: {
  data?: StudyWeakness;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  const { theme, fontScale: fs } = useTheme();
  const c = theme.colors;
  const [showAll, setShowAll] = useState(false);
  const [openCd, setOpenCd] = useState<string | null>(null);

  const note = (text: string, icon: keyof typeof Ionicons.glyphMap) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Ionicons name={icon} size={16} color={c.textSecondary} />
      <Text style={{ flex: 1, color: c.textSecondary, fontSize: 12.5 * fs, lineHeight: 18 * fs, fontFamily: fontCute }}>{text}</Text>
    </View>
  );

  if (!data) {
    if (isLoading) {
      return (
        <Card style={{ marginBottom: 20 }}>
          <View accessibilityLabel="취약분야를 불러오는 중" accessible>
            <Skeleton width="55%" height={12} style={{ marginBottom: 12 }} />
            <Skeleton height={8} style={{ marginBottom: 14 }} />
            <Skeleton width="70%" height={12} style={{ marginBottom: 12 }} />
            <Skeleton height={8} />
          </View>
        </Card>
      );
    }
    if (isError) {
      return (
        <Card style={{ marginBottom: 20 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="cloud-offline-outline" size={16} color={c.textSecondary} />
            <Text style={{ flex: 1, color: c.textSecondary, fontSize: 12.5 * fs, fontFamily: fontCute }}>취약분야를 불러오지 못했어요</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="취약분야 다시 불러오기" onPress={onRetry} hitSlop={8}
              style={{ backgroundColor: c.primary + '14', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
              <Text style={{ color: c.primary, fontSize: 12 * fs, fontWeight: '800', fontFamily: fontCute }}>다시 시도</Text>
            </Pressable>
          </View>
        </Card>
      );
    }
    // 불러오지도 실패하지도 않았는데 값이 없다 = 오프라인이라 조회가 멈춰 있다. 빈 소제목만 남기지 않는다.
    return <Card style={{ marginBottom: 20 }}>{note('인터넷에 연결되면 취약분야를 불러와요', 'cloud-offline-outline')}</Card>;
  }

  if (!data.supported) {
    return (
      <Card style={{ marginBottom: 20 }}>
        {note('취약분야는 아직 서버에 준비되지 않았어요. 서버가 업데이트되면 여기에서 알려 드려요', 'hourglass-outline')}
      </Card>
    );
  }

  if (data.learned === 0 || data.areas.length === 0) {
    return (
      <Card style={{ marginBottom: 20 }}>
        {note('카드를 학습하고 난이도를 고르면 취약분야를 알려 드려요', 'sparkles-outline')}
      </Card>
    );
  }

  const areas = showAll ? data.areas : data.areas.slice(0, WEAKNESS_VISIBLE);
  const hidden = data.areas.length - WEAKNESS_VISIBLE;

  return (
    <Card style={{ marginBottom: 20 }}>
      {areas.map((area, i) => (
        <AreaRow
          key={`${area.categoryCd}:${i}`}
          area={area}
          peerAvailable={data.peerAvailable}
          expanded={openCd === area.categoryCd}
          onToggle={() => setOpenCd((cur) => (cur === area.categoryCd ? null : area.categoryCd))}
          last={i === areas.length - 1}
        />
      ))}
      {hidden > 0 && (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: showAll }}
          onPress={() => setShowAll((v) => !v)} hitSlop={6}
          style={{ alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 6, paddingHorizontal: 10, paddingVertical: 4 }}>
          <Text style={{ color: c.primary, fontSize: 12 * fs, fontWeight: '800', fontFamily: fontCute }}>
            {showAll ? '접기' : `전체 보기 (${data.areas.length})`}
          </Text>
          <Ionicons name={showAll ? 'chevron-up' : 'chevron-down'} size={13} color={c.primary} />
        </Pressable>
      )}
    </Card>
  );
}
