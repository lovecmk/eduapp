jest.mock('../../network/ApiClient', () => ({ apiClient: { get: jest.fn() } }));

import { CardRepository } from '../CardRepository';
import { apiClient } from '../../network/ApiClient';

// 학습 목표(과정) 화면만 학습 분야와 상관없는 전체 카드를 받는다.
it('requests every track only for the all scope', async () => {
  (apiClient.get as jest.Mock).mockResolvedValue([]);
  const repo = new CardRepository();
  await repo.getAllCards();
  await repo.getAllCards('all');
  expect((apiClient.get as jest.Mock).mock.calls.map((call) => call[0])).toEqual(['/inner/api/v1/cards', '/inner/api/v1/cards?scope=all']);
});
