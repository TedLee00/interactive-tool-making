// 🧚 품사 정령 5종 — 그림: public/assets/arcade/spirits/<id>.svg (같은 이름으로 바꾸면 교체) · 이름·대사: data/arcade/spirits.json
// DOM(허브 · 결과 화면)은 SVG 를 그대로 넣고 CSS 로 움직인다 (숨쉬기 · 눈 깜빡임 · 날개 · 꼬리).
// 캔버스(게임 안)는 표정별 그림(idle · joy · sad)을 미리 만들어 쓰고, 통통 튀기 · 스쿼시는 그릴 때 변형으로.
import data from '../../../data/arcade/spirits.json';
import { byName } from './pos.js';

const BASE = import.meta.env.BASE_URL;
export const SPIRITS = data.spirits;
export const spiritURL = (id) => `${BASE}assets/arcade/spirits/${id}.svg`;
export const spiritOf = (id) => SPIRITS.find((s) => s.id === id);
/** 품사 이름 → 정령 */
export const spiritForPos = (pos) => SPIRITS.find((s) => s.pos === pos) || SPIRITS.find((s) => s.id === byName[pos]?.spirit);

const txt = new Map();
function svgText(id) {
  if (!txt.has(id)) txt.set(id, fetch(spiritURL(id)).then((r) => (r.ok ? r.text() : '')).catch(() => ''));
  return txt.get(id);
}
let uid = 0;
/** 같은 화면에 같은 정령이 여럿 있어도 그라데이션 id 가 겹치지 않게 */
const uniq = (s) => { const n = ++uid; return s.replace(/id="([^"]+)"/g, `id="$1-${n}"`).replace(/url\(#([^)]+)\)/g, `url(#$1-${n})`); };

/**
 * 정령 DOM — <div class="sp-wrap mood-idle"> 안에 SVG
 * @param {string} id nemi · buby · adi · whiri · conny
 * @param {{size?:number, mood?:'idle'|'joy'|'sad'|'win'}} o
 */
export function spiritEl(id, { size = 96, mood = 'idle' } = {}) {
  const el = document.createElement('div');
  el.className = `sp-wrap sp-${id} mood-${mood}`;
  el.style.width = `${size}px`; el.style.height = `${size}px`;
  el.style.setProperty('--d', `${(Math.random() * 1.2).toFixed(2)}s`); // 정령마다 숨쉬기 박자를 조금씩 다르게
  // 그림을 맨 앞에 끼워 넣는다 (그 사이에 붙은 말풍선 등은 그대로 둠)
  svgText(id).then((s) => el.insertAdjacentHTML('afterbegin', s ? uniq(s) : `<div class="sp-missing">${spiritOf(id)?.name || id}</div>`));
  return el;
}
/** 표정 바꾸기 (ms 뒤 idle 로 돌아감, 0 이면 그대로) */
export function setMood(el, mood, ms = 0) {
  el.classList.remove('mood-idle', 'mood-joy', 'mood-sad', 'mood-win');
  void el.offsetWidth; // 같은 표정을 다시 줘도 애니메이션이 처음부터
  el.classList.add(`mood-${mood}`);
  clearTimeout(el._mt);
  if (ms) el._mt = setTimeout(() => setMood(el, 'idle'), ms);
}

/** 캔버스용 표정 그림 → HTMLImageElement (실패하면 null) */
const imgCache = new Map();
export function spiritImage(id, mood = 'idle', px = 256) {
  const k = `${id}:${mood}:${px}`;
  if (!imgCache.has(k)) {
    imgCache.set(k, svgText(id).then((s) => new Promise((res) => {
      if (!s) return res(null);
      let t = s;
      if (mood !== 'idle') t = t.replace('class="face-idle"', 'class="face-idle" display="none"').replace(`class="face-${mood}" display="none"`, `class="face-${mood}"`);
      t = t.replace('<svg ', `<svg width="${px}" height="${px}" `);
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(t)}`;
    })));
  }
  return imgCache.get(k);
}
/** 눈 감은 그림 (깜빡임용) */
export function spiritBlink(id, px = 256) {
  const k = `${id}:blink:${px}`;
  if (!imgCache.has(k)) {
    imgCache.set(k, svgText(id).then((s) => new Promise((res) => {
      if (!s) return res(null);
      const t = s.replace('class="sp-eyes"', 'class="sp-eyes" transform="translate(0 0)" style="transform-box:fill-box;transform-origin:center;transform:scaleY(.12)"').replace('<svg ', `<svg width="${px}" height="${px}" `);
      const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null);
      im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(t)}`;
    })));
  }
  return imgCache.get(k);
}

/**
 * 캔버스에 정령 그리기 — 대기(숨쉬기) · 기쁨(통통) · 좌절(납작) · 승리(빙글 점프)
 * @param g CanvasRenderingContext2D
 * @param imgs { idle, joy, sad, blink } (spiritImage 로 미리 불러 둔 것)
 * @param t 시간(초) · mood · x,y = 발 위치 · size
 */
export function drawSpirit(g, imgs, { x, y, size = 80, t = 0, mood = 'idle', seed = 0 }) {
  let sx = 1; let sy = 1; let dy = 0; let rot = 0;
  const ph = t * 2.4 + seed;
  if (mood === 'idle') { const b = Math.sin(ph) * 0.035; sx = 1 + b; sy = 1 - b; }
  else if (mood === 'joy') { const h = Math.abs(Math.sin(t * 7 + seed)); dy = -h * size * 0.22; sy = 0.92 + h * 0.14; sx = 1.08 - h * 0.12; }
  else if (mood === 'sad') { sx = 1.1; sy = 0.86; dy = 0; }
  else if (mood === 'win') { const h = Math.abs(Math.sin(t * 5 + seed)); dy = -h * size * 0.35; rot = Math.sin(t * 5 + seed) * 0.25; sx = 1 - h * 0.08; sy = 1 + h * 0.1; }
  const blink = mood === 'idle' && ((t + seed) % 3.7) < 0.12;
  const im = (blink && imgs.blink) || (mood === 'win' ? imgs.joy : imgs[mood]) || imgs.idle;
  if (!im) return;
  g.save();
  g.translate(x, y + dy);
  g.rotate(rot);
  g.scale(sx, sy);
  g.drawImage(im, -size / 2, -size * 0.92, size, size);
  g.restore();
}
/** 한 정령의 표정 그림 묶음 불러오기 */
export async function loadSpiritSet(id, px = 256) {
  const [idle, joy, sad, blink] = await Promise.all([spiritImage(id, 'idle', px), spiritImage(id, 'joy', px), spiritImage(id, 'sad', px), spiritBlink(id, px)]);
  return { idle, joy, sad, blink };
}
