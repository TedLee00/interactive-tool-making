// 🕹️ 품사 아케이드 — 데이터 읽기 · 형식 검사 테스트
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readChunks, chunkLabel, fromBank, forLevel, splitLabel, toPos5, safeHTML } from '../src/arcade/common/bank.js';
import { loadGameData, GAMES } from '../src/arcade/common/adapters.js';
import { checkHub } from '../src/arcade/common/hubcheck.js';

const data = (p) => JSON.parse(readFileSync(join(__dirname, '..', 'data', p), 'utf8'));
const getBank = (n) => data(`${n}.json`);

describe('청크 표기 읽기', () => {
  it('기존 표기 + 절 표시', () => {
    const c = readChunks('N:the pretty girl | A:in the red clothes | D절:when I came home');
    expect(c.map((x) => x.pos)).toEqual(['N', 'A', 'D']);
    expect(c.map(chunkLabel)).toEqual(['명사구', '형용사구', '부사절']);
  });
  it('한 단어는 단어 단위, 끝 마침표·쉼표 떼기', () => {
    const c = readChunks('N:I | V:was | A:hungry.');
    expect(c[2].text).toBe('hungry');
    expect(chunkLabel(c[0])).toBe('명사');
  });
  it('pos-hs 소문자 표기', () => {
    const c = readChunks([['ad', 'Every Saturday morning,'], ['n', 'my father and I']]);
    expect(c[0]).toMatchObject({ pos: 'D', text: 'Every Saturday morning' });
  });
  it('번역의 탑 = 답', () => {
    expect(readChunks('V:먹는다=eat/have')[0].answers).toEqual(['eat', 'have']);
  });
  it('잘못된 표기는 오류', () => {
    expect(() => readChunks('X:hello')).toThrow();
  });
});

describe('품사 이름', () => {
  it('구·절 나누기', () => { expect(splitLabel('부사절')).toEqual({ pos: '부사', unit: '절' }); expect(splitLabel('전치사')).toBeNull(); });
  it('5품사로 바꾸기: 대명사 → 명사, 전치사·감탄사 → 없음', () => {
    expect(toPos5('대명사')).toBe('명사'); expect(toPos5('전치사')).toBeNull(); expect(toPos5('감탄사')).toBeNull();
  });
  it('해설 HTML은 <b> <u> 만', () => { expect(safeHTML('<b>a</b><script>x</script>')).toBe('<b>a</b>&lt;script&gt;x&lt;/script&gt;'); });
});

describe('기존 문제 은행 연결', () => {
  it('pos-hs 단계·유형 거르기', () => {
    const l = fromBank({ bank: 'pos-hs', stage: 3, t: 'compose' }, getBank);
    expect(l.length).toBeGreaterThan(0);
    expect(l.every((x) => x.kind === 'compose')).toBe(true);
  });
  it('난이도 거르기 · 개수 제한', () => {
    const l = fromBank({ bank: 'questions/01', d: [1], limit: 5 }, getBank);
    expect(l.length).toBe(5);
    expect(l.every((x) => x.d === 1)).toBe(true);
  });
  it('없는 은행은 오류', () => { expect(() => fromBank({ bank: 'questions/99' }, getBank)).toThrow(/없는 문제 은행/); });
  it('난이도에 맞게 고르고 모자라면 채움', () => {
    const items = [{ d: 1 }, { d: 3 }, { d: 3 }];
    expect(forLevel(items, 1, 2).length).toBe(3);
  });
});

describe('아케이드 데이터 파일 6종', () => {
  for (const id of Object.keys(GAMES)) {
    it(`${id}: 문제 없이 읽힘`, () => {
      const { lists, problems } = loadGameData(id, data(`arcade/${id}.json`), getBank);
      expect(problems).toEqual([]);
      Object.keys(GAMES[id].lists).forEach((k) => expect(lists[k].length).toBeGreaterThan(5));
    });
  }
  it('허브 · 정령 설정', () => {
    expect(checkHub('arcade', data('arcade/arcade.json'))).toEqual([]);
    expect(checkHub('spirits', data('arcade/spirits.json'))).toEqual([]);
  });
  it('타워: 전치사·감탄사 정답은 빠지고, 같은 단어는 변신 몬스터로 묶임', () => {
    const { lists } = loadGameData('tower', data('arcade/tower.json'), getBank);
    expect(lists.monsters.every((m) => m.forms.every((f) => ['명사', '동사', '형용사', '부사', '접속사'].includes(f.pos)))).toBe(true);
    const hard = lists.monsters.find((m) => m.word === 'hard');
    expect(new Set(hard.forms.map((f) => f.pos)).size).toBeGreaterThan(1);
  });
  it('키친: 번역의 탑(12) 순서·다른 순서가 영어 순서로 바뀜', () => {
    const { lists } = loadGameData('kitchen', { orders: [], from: [{ bank: 'questions/12', limit: 1 }] }, getBank);
    const o = lists.orders[0];
    expect(o.chunks.map((c) => c.text)).toEqual(['I', 'eat', 'breakfast', 'at 7', 'every morning']);
    expect(o.orders[1]).toEqual([0, 1, 2, 4, 3]);
  });
});

describe('형식 오류를 위치와 함께 알려 줌', () => {
  const probs = (id, json) => loadGameData(id, json, getBank).problems.join('\n');
  it('품사 이름 오타', () => {
    expect(probs('bridge', { words: [{ en: 'a', pos: '명사' }, { en: 'happy', pos: '형용시' }] })).toMatch(/words 2번째.*형용시/);
  });
  it('밑줄 없는 문장', () => { expect(probs('tower', { monsters: [{ s: 'She works hard.', pos: '부사' }] })).toMatch(/monsters 1번째.*밑줄/); });
  it('타워에 전치사', () => { expect(probs('tower', { monsters: [{ s: 'I sat <u>on</u> it.', pos: '전치사' }] })).toMatch(/전치사/); });
  it('머지 groups 범위', () => { expect(probs('merge', { sentences: [{ s: 'N:I | V:ran', groups: [[0, 5, '명사구']] }] })).toMatch(/groups/); });
  it('임포스터 error 칸', () => {
    expect(probs('imposter', { rounds: [{ en: 'N:The boy | V:is', error: { kind: 'label', chunk: 0, shown: 'N' } }] })).toMatch(/바른 품사와 같음/);
  });
  it('키친 en 빠짐', () => { expect(probs('kitchen', { orders: [{ ko: '나는 잔다.' }] })).toMatch(/orders 1번째.*en/); });
  it('없는 은행 연결', () => { expect(probs('deck', { spells: [], from: [{ bank: 'question/11' }] })).toMatch(/from 1번째/); });
});

describe('① 징검다리 규칙', () => {
  const words = loadGameData('bridge', data('arcade/bridge.json'), getBank).lists.words;
  it('예문이 있는 문제(questions/01)는 문장과 밑줄을 함께 가져온다 — run(명사)/run(동사) 구별', () => {
    const runs = words.filter((w) => w.text === 'run' && w.src.startsWith('questions/01'));
    expect(runs.length).toBeGreaterThan(1);
    runs.forEach((w) => expect(w.s).toMatch(/<u>run<\/u>/));
    expect(new Set(runs.map((w) => w.pos)).size).toBeGreaterThan(1);
  });
  it('난이도마다 미션 품사별 단어가 충분하다', () => {
    const j = data('arcade/bridge.json');
    [[1, j.missions], [2, j.missions], [3, j.missionsHigh]].forEach(([lv, ms]) => {
      const near = { 1: [1, 2], 2: [2, 1, 3], 3: [3, 2] }[lv];
      ms.forEach((m) => expect(words.filter((w) => w.pos === m && near.includes(w.d)).length, `${lv} ${m}`).toBeGreaterThanOrEqual(2));
    });
  });
  it('rowSeconds 형식 검사', () => {
    const bad = loadGameData('bridge', { ...data('arcade/bridge.json'), rowSeconds: { 1: [6] } }, getBank).problems;
    expect(bad.join()).toMatch(/rowSeconds/);
  });
});
