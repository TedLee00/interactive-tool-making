// 📦 게임 데이터 읽기 (브라우저) — data/arcade/<게임>.json + 그 게임이 from 으로 연결한 기존 문제 은행만 내려받는다
import { loadGameData } from './adapters.js';

const ARC = import.meta.glob('../../../data/arcade/*.json', { import: 'default' });
const BANKS = {
  ...import.meta.glob('../../../data/questions/*.json', { import: 'default' }),
  ...import.meta.glob(['../../../data/pos-hs.json', '../../../data/minigames.json'], { import: 'default' }),
};
const bankPath = (name) => `../../../data/${name}.json`;

/**
 * @param {string} id 게임 id
 * @returns {Promise<{lists, settings, problems}>}
 */
export async function loadGame(id) {
  const json = await ARC[`../../../data/arcade/${id}.json`]();
  const names = [...new Set((json.from || []).map((f) => f?.bank).filter(Boolean))];
  const cache = {};
  await Promise.all(names.map(async (n) => { const f = BANKS[bankPath(n)]; if (f) cache[n] = await f(); }));
  const out = loadGameData(id, json, (n) => cache[n]);
  if (out.problems.length) console.warn(`[arcade] ${id} 데이터 확인 필요 (npm run validate):\n${out.problems.join('\n')}`);
  return out;
}
