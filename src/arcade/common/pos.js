// 5품사 색 · 기호 — 유일한 출처는 src/quiz/constants.js 의 POS (교재 원본 색). 여기서는 게임용 밝은/진한 색만 더한다.
import { POS } from '../../quiz/constants.js';

const EXTRA = {
  N: { light: '#FF6B5E', dark: '#8E1F18', pale: '#FFE6E2', spirit: 'nemi', shape: 'circle' },
  V: { light: '#4C8DF0', dark: '#123D7A', pale: '#E3EEFF', spirit: 'buby', shape: 'square' },
  A: { light: '#FFAA3D', dark: '#9C5208', pale: '#FFF0DC', spirit: 'adi', shape: 'paren' },
  D: { light: '#9B6CE0', dark: '#432272', pale: '#F0E8FB', spirit: 'whiri', shape: 'angle' },
  C: { light: '#45C482', dark: '#1B5C38', pale: '#E2F7EA', spirit: 'conny', shape: 'triangle' },
};
/** 코드(N V A D C)별: name 명사 · sym ○ · open/close 괄호 · color 기본 · light · dark · pale · spirit */
export const PS = Object.fromEntries(Object.entries(POS).map(([k, v]) => [k, { code: k, ...v, ...EXTRA[k] }]));
/** 품사 이름(명사…)으로 찾기 */
export const byName = Object.fromEntries(Object.values(PS).map((p) => [p.name, p]));
export const ORDER = ['N', 'V', 'A', 'D', 'C'];

/** 기호를 붙인 글자: ○I · □was · (hungry) · <at home> · △and */
export function marked(code, text) {
  if (code === 'N') return `○${text}`;
  if (code === 'V') return `□${text}`;
  if (code === 'C') return `△${text}`;
  return `${PS[code].open}${text}${PS[code].close}`;
}
/** 품사 이름 + 기호: "( 형용사 )" "○ 명사" */
export function posTag(name) {
  const p = byName[name.replace(/[구절]$/, '')];
  if (!p) return name;
  if (p.code === 'A') return `( ${name} )`;
  if (p.code === 'D') return `< ${name} >`;
  return `${p.sym} ${name}`;
}

/** 청크 알약 (DOM): 품사 색 테두리 + 기호. c = {pos:'N', text, unit?} */
export function chipHTML(c, { cls = '', label = false, mark = true } = {}) {
  const p = PS[c.pos] || PS.N;
  const esc = String(c.text).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  const body = mark ? marked(p.code, esc).replace(/^</, '&lt;').replace(/>$/, '&gt;') : esc;
  return `<span class="ck-chip ck-${p.code} ${cls}">${body}${label ? `<small>${label}</small>` : ''}</span>`;
}
