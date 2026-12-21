jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: () => Promise.resolve(null), setItem: () => Promise.resolve(), removeItem: () => Promise.resolve(),
}));
jest.mock('../../data/network/ApiClient', () => ({
  apiClient: { postDurable: jest.fn().mockResolvedValue(undefined), get: jest.fn() },
}));
import { useSrsStore } from '../srsStore';
import { ProgressRepository } from '../../data/repositories/ProgressRepository';
import { apiClient } from '../../data/network/ApiClient';

beforeEach(() => { useSrsStore.getState().reset(); jest.clearAllMocks(); });

describe('앞면 퀴즈 결과 기록', () => {
  it('채점과 함께 이번 퀴즈 결과와 푼 · 틀린 누계를 남긴다', () => {
    const { grade } = useSrsStore.getState();
    grade('c', 'again', 'HARD', 'WRONG');
    expect(useSrsStore.getState().cards.c).toMatchObject({ lastQuiz: 'WRONG', quizTries: 1, quizWrongs: 1 });
    grade('c', 'easy', 'EASY', 'CORRECT');
    expect(useSrsStore.getState().cards.c).toMatchObject({ lastQuiz: 'CORRECT', quizTries: 2, quizWrongs: 1 });
  });

  it('퀴즈 없이 채점하면 지난 결과를 이어 쓰지 않고, 누계는 그대로 둔다', () => {
    const { grade } = useSrsStore.getState();
    grade('c', 'hard', 'MEDIUM', 'WRONG');
    grade('c', 'easy');
    expect(useSrsStore.getState().cards.c).toMatchObject({ lastQuiz: null, quizTries: 1, quizWrongs: 1 });
  });

  it('서버로 퀴즈 결과와 누계를 보낸다 — 퀴즈가 없으면 빈 값', async () => {
    const { grade } = useSrsStore.getState();
    grade('q', 'hard', 'MEDIUM', 'WRONG');
    grade('p', 'easy', 'EASY');
    const repo = new ProgressRepository();
    await repo.pushGrade('q', 'hard', useSrsStore.getState().cards.q);
    await repo.pushGrade('p', 'easy', useSrsStore.getState().cards.p);
    const calls = (apiClient.postDurable as jest.Mock).mock.calls;
    expect(calls[0][1]).toMatchObject({ card_id: 'q', grade: 'hard', quiz_result: 'WRONG', quiz_tries: 1, quiz_wrongs: 1 });
    expect(calls[1][1]).toMatchObject({ card_id: 'p', grade: 'easy', quiz_result: '', quiz_tries: 0, quiz_wrongs: 0 });
  });

  it('서버 스냅샷의 퀴즈 결과를 복원하고, 모르는 값은 퀴즈 없음으로 읽는다', async () => {
    (apiClient.get as jest.Mock).mockResolvedValue({
      cards: {
        a: { box: 1, reps: 2, lapses: 1, last_grade: 'again', last_quiz: 'WRONG', quiz_tries: 2, quiz_wrongs: 1 },
        b: { box: 1, reps: 1, last_grade: 'easy', last_quiz: 'MAYBE' },
        c: { box: 1, reps: 1, last_grade: 'easy' },
      },
    });
    const snap = await new ProgressRepository().pull();
    expect(snap.cards.a).toMatchObject({ lastQuiz: 'WRONG', quizTries: 2, quizWrongs: 1 });
    expect(snap.cards.b).toMatchObject({ lastQuiz: null, quizTries: 0, quizWrongs: 0 });
    expect(snap.cards.c).toMatchObject({ lastQuiz: null, quizTries: 0 });
  });
});

describe('서버 스냅샷 병합', () => {
  it('같은 학습인데 서버에 퀴즈 기록이 없으면(퀴즈 결과를 받기 전 서버) 기기의 퀴즈 결과를 지킨다', () => {
    useSrsStore.getState().grade('c', 'easy', 'EASY', 'WRONG');
    const local = useSrsStore.getState().cards.c;
    const { lastQuiz: _q, quizTries: _t, quizWrongs: _w, ...withoutQuiz } = local;
    useSrsStore.getState().applyServer({ cards: { c: { ...withoutQuiz, lastQuiz: null, quizTries: 0, quizWrongs: 0 } }, history: {} });
    expect(useSrsStore.getState().cards.c).toMatchObject({ lastQuiz: 'WRONG', quizTries: 1, quizWrongs: 1 });
  });

  it('서버에 더 나중 학습이 있으면 서버 값을 따른다', () => {
    useSrsStore.getState().grade('c', 'easy', 'EASY', 'WRONG');
    const local = useSrsStore.getState().cards.c;
    useSrsStore.getState().applyServer({ cards: { c: { ...local, reps: local.reps + 1, lastReviewedAt: (local.lastReviewedAt ?? 0) + 1000, lastQuiz: null, quizTries: 0, quizWrongs: 0 } }, history: {} });
    expect(useSrsStore.getState().cards.c).toMatchObject({ lastQuiz: null, quizTries: 0 });
  });

  it('같은 학습에 서버도 퀴즈 기록이 있으면 서버 값을 따른다', () => {
    useSrsStore.getState().grade('c', 'easy', 'EASY', 'WRONG');
    const local = useSrsStore.getState().cards.c;
    useSrsStore.getState().applyServer({ cards: { c: { ...local, lastQuiz: 'CORRECT', quizTries: 3, quizWrongs: 0 } }, history: {} });
    expect(useSrsStore.getState().cards.c).toMatchObject({ lastQuiz: 'CORRECT', quizTries: 3, quizWrongs: 0 });
  });
});
