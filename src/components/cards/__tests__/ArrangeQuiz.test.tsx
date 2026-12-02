import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { ArrangeQuiz } from '../ArrangeQuiz';
import { CardChoices } from '../CardChoices';
import { CardImageCarousel } from '../../ui/CardImageCarousel';
import { CardMapper } from '../../../data/mappers/CardMapper';
import { arrangeChoicesValid, arrangeQuiz, seededShuffle } from '../../../constants/arrangeQuestion';
import type { CardDTO } from '../../../data/dto/CardDTO';

const dto = (over: Partial<CardDTO>): CardDTO => ({
  id: 'arr-1', category_cd: 'FIRE', question_txt: '순서대로 누르세요', principle_txt: '해설', status_cd: 'NEW', due_at: null, ...over,
});

describe('CardMapper — 순서·짝 맞추기와 여러 장 사진', () => {
  it('ORDER/MATCH 를 풀이형으로 읽고 정답 번호는 두지 않는다', () => {
    const order = CardMapper.toDomain(dto({ card_type_cd: 'ORDER', format_nm: '순서맞추기형', choices: ['가', '나', '다'], conclusion_txt: '가 → 나 → 다' }));
    expect(order).toMatchObject({ type: 'order', choices: ['가', '나', '다'], answerIndex: undefined, conclusion: '가 → 나 → 다' });
    const match = CardMapper.toDomain(dto({ card_type_cd: 'MATCH', choices: ['A | 1', 'B | 2', 'C | 3'] }));
    expect(match.type).toBe('match');
  });

  it('규칙에 맞지 않는 순서·짝 카드는 보기를 감춘 설명형으로 낮춘다', () => {
    const short = CardMapper.toDomain(dto({ card_type_cd: 'ORDER', choices: ['가', '나'] }));
    expect(short).toMatchObject({ type: 'explanation', choices: undefined });
    const broken = CardMapper.toDomain(dto({ card_type_cd: 'MATCH', choices: ['A | 1', 'B 2', 'C | 3'] }));
    expect(broken).toMatchObject({ type: 'explanation', choices: undefined });
  });

  it('사진 목록은 첫 장이 늘 한 장 칸이고 5장까지, 옛 서버는 한 장', () => {
    const many = CardMapper.toDomain(dto({ image_url: '/a', image_urls: ['/a', '/b', 'null', '/b', '/c', '/d', '/e', '/f'], answer_image_url: '/z' }));
    expect(many.imageUrls).toEqual(['/a', '/b', '/c', '/d', '/e']);
    expect(many.answerImageUrls).toEqual(['/z']);
    expect(CardMapper.toDomain(dto({ image_url: '/x', image_urls: ['/a', '/x'] })).imageUrls).toEqual(['/x', '/a']);
    expect(CardMapper.toDomain(dto({ image_urls: ['/a'] })).imageUrls).toBeUndefined();
    expect(CardMapper.toDomain(dto({ image_url: '/a' })).imageUrls).toEqual(['/a']);
  });
});

describe('arrangeQuestion', () => {
  it('섞기는 카드마다 같고 정답 순서를 그대로 내지 않는다', () => {
    const items = ['a', 'b', 'c', 'd'];
    expect(seededShuffle(items, 'x')).toEqual(seededShuffle(items, 'x'));
    for (const seed of ['1', '2', '3', 'card-9']) expect(seededShuffle(items, seed)).not.toEqual(items);
  });
  it('보기 규칙 — 개수 · 중복 · 짝 구분자', () => {
    expect(arrangeChoicesValid('order', ['a', 'b', 'a'])).toBe(false);
    expect(arrangeChoicesValid('order', ['a', 'b', 'c', 'd', 'e', 'f'])).toBe(false);
    expect(arrangeChoicesValid('match', ['a | 1', 'b | 1', 'c | 3'])).toBe(false);
    expect(arrangeChoicesValid('match', ['a | 1', 'b | 2', 'c | 3'])).toBe(true);
  });
});

describe('ArrangeQuiz', () => {
  it('순서대로 누르고 정답 확인 → 정답을 알린다', () => {
    const card = CardMapper.toDomain(dto({ card_type_cd: 'ORDER', choices: ['핀 뽑기', '조준', '누르기'] }));
    const onResult = jest.fn();
    const view = render(<ArrangeQuiz card={card} revealed={false} onResult={onResult} />);
    expect(view.getByRole('button', { name: '정답 확인', disabled: true })).toBeTruthy();
    for (const step of ['핀 뽑기', '조준', '누르기']) fireEvent.press(view.getByText(step));
    fireEvent.press(view.getByRole('button', { name: '정답 확인' }));
    expect(onResult).toHaveBeenCalledWith(true);
    view.rerender(<ArrangeQuiz card={card} revealed onResult={onResult} />);
    expect(view.getByText('정답이에요! 🎉')).toBeTruthy();
  });

  it('짝을 잘못 지으면 오답으로 알린다', () => {
    const card = CardMapper.toDomain(dto({ card_type_cd: 'MATCH', choices: ['A급 | 일반', 'B급 | 유류', 'C급 | 전기'] }));
    const onResult = jest.fn();
    const view = render(<ArrangeQuiz card={card} revealed={false} onResult={onResult} />);
    // 왼쪽 첫 항목이 처음부터 골라져 있다 — 오른쪽을 차례로 누르면 잇달아 연결된다.
    for (const right of ['유류', '일반', '전기']) fireEvent.press(view.getByText(right));
    fireEvent.press(view.getByRole('button', { name: '정답 확인' }));
    expect(onResult).toHaveBeenCalledWith(false);
  });

  it('상세 화면 보기도 섞인 순서로만 보여 준다', () => {
    const card = CardMapper.toDomain(dto({ card_type_cd: 'ORDER', choices: ['하나', '둘', '셋', '넷'] }));
    const view = render(<CardChoices card={card} />);
    const shown = (arrangeQuiz(card) as { options: { text: string }[] }).options.map((o) => o.text);
    expect(shown).not.toEqual(['하나', '둘', '셋', '넷']);
    shown.forEach((t) => expect(view.getByText(t)).toBeTruthy());
  });
});

describe('CardImageCarousel', () => {
  it('여러 장이면 점과 번호를 보여 주고 화살표로 넘긴다', () => {
    const view = render(<CardImageCarousel values={['https://x/1.png', 'https://x/2.png', 'https://x/3.png']} height={100} alt="사진" />);
    expect(view.getAllByRole('tab')).toHaveLength(3);
    expect(view.getByText('1/3')).toBeTruthy();
    fireEvent.press(view.getByRole('button', { name: '다음 사진' }));
    expect(view.getByText('2/3')).toBeTruthy();
    fireEvent.press(view.getAllByRole('tab')[2]);
    expect(view.getByText('3/3')).toBeTruthy();
    expect(view.getByRole('button', { name: '다음 사진', disabled: true })).toBeTruthy();
  });
  it('한 장이면 점을 그리지 않는다', () => {
    const view = render(<CardImageCarousel values={['https://x/1.png']} height={100} alt="사진" />);
    expect(view.queryAllByRole('tab')).toHaveLength(0);
  });
});
