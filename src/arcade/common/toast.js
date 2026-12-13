// 틀렸을 때(또는 알림) 화면 아래에 1~2초 뜨는 토스트 — 게임 흐름을 끊지 않는다
import { safeHTML } from './bank.js';
import { chipHTML } from './pos.js';

let box = null;
/** strip = [{pos, text}] → 맞는 순서를 색 띠로 */
export function toast({ title = '', body = '', kind = 'no', ms = 1800, sign = '', strip = null } = {}) {
  if (!box) { box = document.createElement('div'); box.className = 'arc-toasts'; document.body.appendChild(box); }
  const t = document.createElement('div');
  t.className = `arc-toast ${kind}`;
  t.innerHTML = `<b>${safeHTML(title)}</b>${body ? `<span>${safeHTML(body)}</span>` : ''}${strip ? `<div class="ck-strip">${strip.map((c) => chipHTML(c)).join('')}</div>` : ''}${sign ? `<i>— ${safeHTML(sign)}</i>` : ''}`;
  box.appendChild(t);
  while (box.children.length > 2) box.firstChild.remove(); // 너무 많이 쌓이지 않게
  requestAnimationFrame(() => t.classList.add('in'));
  setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 300); }, ms);
}
