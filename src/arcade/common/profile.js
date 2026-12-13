// 아케이드 프로필(이름 · 캐릭터 · 난이도) + 게임별 최고 기록 + 이어하기 — 모두 이 기기(localStorage)에 저장
import { setPlayer } from '../../rank/rank.js';

const PKEY = 'arc.profile.v1';
const BKEY = 'arc.best.v1';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 불가 (사생활 보호 모드 등) */ } };

export function getProfile() {
  const p = read(PKEY, null);
  if (p) return p;
  // 처음이면 품사 원정대에서 쓰던 이름을 미리 채워 준다
  const old = read('cq.game.v1', {}) || {};
  return { name: old.name || '', char: old.charId || old.char || '', level: 0, fresh: true };
}
export function saveProfile(p) {
  const clean = { name: String(p.name || '').trim().slice(0, 12), char: p.char || 'bboy', level: [1, 2, 3].includes(p.level) ? p.level : 2 };
  write(PKEY, clean);
  setPlayer(clean.name);
  return clean;
}
export const isReady = (p) => !!(p && p.name && p.char && p.level);

/** 최고 기록: 게임 · 난이도별 */
export const getBest = (game, lv) => (read(BKEY, {})[`${game}-${lv}`] || 0);
export function bestOf(game) { const b = read(BKEY, {}); return Math.max(0, ...[1, 2, 3].map((lv) => b[`${game}-${lv}`] || 0)); }
/** @returns {boolean} 새 기록인지 */
export function setBest(game, lv, score) {
  const b = read(BKEY, {});
  const k = `${game}-${lv}`;
  if (score > (b[k] || 0)) { b[k] = score; write(BKEY, b); return true; }
  return false;
}

/** 게임 중간 저장 (덱 · 타워 같은 긴 게임) */
export const saveRun = (game, data) => write(`arc.run.${game}`, { ...data, at: Date.now() });
export const loadRun = (game) => read(`arc.run.${game}`, null);
export const clearRun = (game) => { try { localStorage.removeItem(`arc.run.${game}`); } catch { /* */ } };
