// 🎮 게임 무대 (모든 아케이드 게임 공통)
// 세로 캔버스 + 위쪽 HUD + 손맛(파티클 · 점수 팝업 · 흔들림 · 빨간 플래시 · 진동) + 일시정지 · 나가기
// + 게임 소개 카드 · 3·2·1·GO + 합성 효과음
import { ac, AC, MASTER, osc, nz } from '../../fx/legacy.js';
import { sfx, isMuted, setMuted } from '../../quiz/sound.js';
import { syncMute, bgm, bgmStop } from '../../fx/fx.js';
import { safeHTML } from './bank.js';
import { spiritEl, setMood } from './spirits.js';
import { levelName, gameInfo } from './result.js';

/* ---------------- 효과음 (직접 합성) ---------------- */
export function fx(kind) {
  if (isMuted()) return;
  if (['ok', 'no', 'tap', 'hop', 'tick', 'timeup', 'perfect', 'whoosh', 'reveal', 'bounce'].includes(kind)) { sfx(kind); return; }
  if (!ac()) return;
  const t = AC.currentTime; const D = MASTER;
  if (kind === 'jump') osc(D, t, 'square', 300, 0.004, 0.14, 0.05, 760);
  else if (kind === 'land') { osc(D, t, 'sine', 180, 0.002, 0.12, 0.2, 90); nz(D, t, 'lowpass', 900, 0.08, 0.05); }
  else if (kind === 'splash') { nz(D, t, 'bandpass', 1100, 0.45, 0.2); nz(D, t + 0.05, 'lowpass', 500, 0.5, 0.16); osc(D, t, 'sine', 420, 0.004, 0.3, 0.07, 120); }
  else if (kind === 'crack') { nz(D, t, 'highpass', 2600, 0.06, 0.22); nz(D, t + 0.05, 'bandpass', 1500, 0.08, 0.16); osc(D, t, 'square', 140, 0.002, 0.08, 0.06, 60); }
  else if (kind === 'heart') [523, 392].forEach((f, i) => osc(D, t + i * 0.12, 'triangle', f, 0.005, 0.18, 0.08));
  else if (kind === 'mission') [659, 880, 1175].forEach((f, i) => osc(D, t + i * 0.07, 'triangle', f, 0.004, 0.16, 0.06));
  else if (kind === 'win') [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => osc(D, t + i * 0.1, 'triangle', f, 0.005, 0.26, 0.08));
  else if (kind === 'croak') { osc(D, t, 'sawtooth', 160, 0.01, 0.12, 0.07, 110); osc(D, t + 0.14, 'sawtooth', 150, 0.01, 0.14, 0.07, 95); } // 🐸 개굴개굴
  else if (kind === 'bonk') { osc(D, t, 'square', 520, 0.002, 0.1, 0.07, 180); nz(D, t, 'lowpass', 1200, 0.06, 0.1); }
  else if (kind === 'coin') [988, 1319].forEach((f, i) => osc(D, t + i * 0.07, 'square', f, 0.002, 0.12, 0.05));
  else if (kind === 'boom') { nz(D, t, 'lowpass', 1600, 0.4, 0.12); osc(D, t, 'sine', 900, 0.003, 0.4, 0.04, 300); }
}
export const vibrate = (ms = 120) => { try { navigator.vibrate?.(ms); } catch { /* 지원 안 함 */ } };

/* ---------------- 소개 카드 → 3·2·1·GO ---------------- */
/**
 * @param {HTMLElement} root
 * @param {{game:string, level:number, rules:string[], spirit:string, say?:string, extra?:string}} o
 * @returns {Promise<void>} 시작 버튼을 누르면
 */
export function showIntro(root, o) {
  return new Promise((resolve) => {
    const info = gameInfo(o.game);
    const el = document.createElement('div');
    el.className = 'arc-intro';
    el.innerHTML = `<div class="ai-card" style="--c:${safeHTML(info.color || '#C9A84C')}">
      <div class="ai-head"><img src="${import.meta.env.BASE_URL}assets/arcade/icons/${safeHTML(info.icon || o.game)}.svg" alt=""><div><small>${safeHTML(levelName(o.level))} 모드</small><h2>${safeHTML(info.name)}</h2></div></div>
      <div class="ai-guide"><div class="ai-sp"></div><p>${safeHTML(o.say || '')}</p></div>
      <ol class="ai-rules">${o.rules.map((r) => `<li>${o.rulesHTML ? r : safeHTML(r)}</li>`).join('')}</ol>
      ${o.extra ? `<p class="ai-extra">${safeHTML(o.extra)}</p>` : ''}
      ${o.modes ? `<div class="ai-modes">${o.modes.map((m, i) => `<button class="ai-mode ${i ? '' : 'on'}" data-m="${safeHTML(m.id)}"><b>${safeHTML(m.label)}</b><small>${safeHTML(m.desc || '')}</small></button>`).join('')}</div>` : ''}
      <button class="arc-btn gold ai-go">시작! ▶</button>
      <button class="ai-back">← 허브로</button></div>`;
    root.appendChild(el);
    const sp = spiritEl(o.spirit, { size: 84 });
    el.querySelector('.ai-sp').appendChild(sp);
    setTimeout(() => setMood(sp, 'joy', 900), 300);
    // modes가 있으면 고른 모드 id(문자열)로, 없으면 true로 끝난다
    let mode = o.modes?.[0]?.id;
    el.querySelectorAll('.ai-mode').forEach((b) => { b.onclick = () => { fx('tap'); mode = b.dataset.m; el.querySelectorAll('.ai-mode').forEach((x) => x.classList.toggle('on', x === b)); }; });
    el.querySelector('.ai-go').onclick = () => { fx('tap'); el.remove(); resolve(o.modes ? mode : true); };
    el.querySelector('.ai-back').onclick = () => { fx('tap'); el.remove(); resolve(false); };
  });
}
/**
 * 이름 입력 시트 (협동 · 조 대항) → 이름 배열, 취소하면 null
 * @param {{title:string, say?:string, labels:string[], values?:string[], min?:number, max?:number, add?:string}} o
 *  add = 칸 더하기 버튼 글자 (있으면 max까지 늘릴 수 있음)
 */
export function askNames(o) {
  return new Promise((resolve) => {
    const ov = document.createElement('div');
    ov.className = 'arc-sheet-ov';
    const max = o.max || o.labels.length;
    let n = o.labels.length;
    const row = (i) => `<label><b>${safeHTML(o.labels[i] || `${i + 1}`)}</b><input maxlength="12" value="${safeHTML(o.values?.[i] || '')}" placeholder="${safeHTML(o.labels[i] || '')} 이름"></label>`;
    ov.innerHTML = `<div class="arc-sheet"><h3>${safeHTML(o.title)}</h3>${o.say ? `<p class="as-say">${safeHTML(o.say)}</p>` : ''}
      <div class="arc-names">${o.labels.map((_, i) => row(i)).join('')}</div>
      ${o.add ? `<button class="arc-btn ghost an-add">${safeHTML(o.add)}</button>` : ''}
      <button class="arc-btn gold an-go">좋아요! ▶</button><button class="ai-back an-x">← 뒤로</button></div>`;
    document.body.appendChild(ov);
    const box = ov.querySelector('.arc-names');
    const addB = ov.querySelector('.an-add');
    const sync = () => { if (addB) addB.style.display = n >= max ? 'none' : ''; };
    sync();
    if (addB) addB.onclick = () => { fx('tap'); if (n >= max) return; box.insertAdjacentHTML('beforeend', row(n)); n += 1; sync(); };
    ov.querySelector('.an-x').onclick = () => { fx('tap'); ov.remove(); resolve(null); };
    ov.querySelector('.an-go').onclick = () => {
      const names = [...box.querySelectorAll('input')].map((x, i) => x.value.trim() || x.placeholder.replace(/ 이름$/, '') || `${i + 1}`);
      if (new Set(names).size !== names.length) { box.querySelectorAll('input').forEach((x) => { x.style.borderColor = '#E04848'; }); return; }
      fx('tap'); ov.remove(); resolve(names.slice(0, Math.max(o.min || 1, names.length)));
    };
  });
}
export function countdown(root) {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.className = 'arc-count';
    root.appendChild(el);
    const seq = ['3', '2', '1', 'GO!'];
    let i = 0;
    const step = () => {
      if (i >= seq.length) { el.remove(); resolve(); return; }
      el.innerHTML = `<b class="${i === 3 ? 'go' : ''}">${seq[i]}</b>`;
      if (!isMuted()) { if (i < 3) fx('tick'); else fx('mission'); }
      i += 1;
      setTimeout(step, i === 4 ? 520 : 620);
    };
    step();
  });
}

/* ---------------- 무대 ---------------- */
/**
 * @param {HTMLElement} root
 * @param {{theme:string, hud:string, track?:string}} o  hud = 위쪽 HUD 안쪽 HTML
 */
export function createStage(root, o = {}) {
  const wrap = document.createElement('div');
  wrap.className = `arc-stage th-${o.theme || 'x'}`;
  wrap.innerHTML = `<div class="as-hud"><button class="as-x" aria-label="일시정지">Ⅱ</button><div class="as-in">${o.hud || ''}</div>
    <button class="as-mute" aria-label="소리">${isMuted() ? '🔇' : '🔊'}</button></div>
    <div class="as-play"><canvas></canvas><div class="as-layer"></div><div class="as-flash"></div></div>`;
  root.appendChild(wrap);
  const canvas = wrap.querySelector('canvas');
  const g = canvas.getContext('2d');
  const play = wrap.querySelector('.as-play');
  const flashEl = wrap.querySelector('.as-flash');
  const st = {
    wrap, canvas, g, play, layer: wrap.querySelector('.as-layer'), hud: wrap.querySelector('.as-in'),
    W: 0, H: 0, dpr: 1, t: 0, paused: false, dead: false,
    parts: [], pops: [], shakeT: 0, shakeA: 0, zoomT: 0,
    onQuit: null, onRestart: null,
  };
  const fit = () => {
    const r = play.getBoundingClientRect();
    st.dpr = Math.min(2, window.devicePixelRatio || 1);
    st.W = Math.max(1, r.width); st.H = Math.max(1, r.height);
    canvas.width = Math.round(st.W * st.dpr); canvas.height = Math.round(st.H * st.dpr);
    st.onResize?.();
  };
  const ro = new ResizeObserver(fit);
  ro.observe(play);
  fit();

  /* 손맛 */
  st.burst = (x, y, { n = 14, colors = ['#fff'], speed = 220, life = 0.7, grav = 500, size = 5, up = 0 } = {}) => {
    const max = 220;
    for (let k = 0; k < n && st.parts.length < max; k++) {
      const a = Math.random() * Math.PI * 2; const v = speed * (0.35 + Math.random() * 0.65);
      st.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, life, max: life, grav, size: size * (0.6 + Math.random() * 0.8), c: colors[k % colors.length] });
    }
  };
  st.pop = (x, y, text, color = '#fff', big = false) => st.pops.push({ x, y, text, color, big, life: 0.9 });
  st.shake = (a = 8, ms = 260) => { st.shakeA = a; st.shakeT = ms / 1000; };
  st.zoom = () => { st.zoomT = 0.15; };
  st.flash = (kind = 'no') => { flashEl.className = `as-flash ${kind}`; void flashEl.offsetWidth; flashEl.classList.add('on'); };

  st.drawFx = (dt) => {
    const G = st.g;
    st.parts = st.parts.filter((p) => (p.life -= dt) > 0);
    st.parts.forEach((p) => {
      p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      G.globalAlpha = Math.max(0, p.life / p.max);
      G.fillStyle = p.c;
      G.beginPath(); G.arc(p.x, p.y, p.size, 0, Math.PI * 2); G.fill();
    });
    G.globalAlpha = 1;
    st.pops = st.pops.filter((p) => (p.life -= dt) > 0);
    st.pops.forEach((p) => {
      const k = 1 - p.life / 0.9;
      G.globalAlpha = Math.min(1, p.life * 3);
      G.font = `${p.big ? 30 : 22}px Jua, sans-serif`;
      G.textAlign = 'center'; G.textBaseline = 'middle';
      G.lineWidth = 5; G.strokeStyle = 'rgba(13,33,68,.85)';
      const y = p.y - k * 46;
      G.strokeText(p.text, p.x, y); G.fillStyle = p.color; G.fillText(p.text, p.x, y);
    });
    G.globalAlpha = 1;
  };

  /* 루프 */
  let raf = 0; let last = 0; let upd = null; let drw = null;
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    if (st.paused) return;
    st.t += dt;
    upd?.(dt, st.t);
    const G = st.g;
    G.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
    if (st.shakeT > 0) { st.shakeT -= dt; const a = st.shakeA * Math.max(0, st.shakeT * 4); G.translate((Math.random() - 0.5) * a, (Math.random() - 0.5) * a); }
    if (st.zoomT > 0) { st.zoomT -= dt; const z = 1 + Math.max(0, st.zoomT) * 0.12; G.translate(st.W / 2, st.H / 2); G.scale(z, z); G.translate(-st.W / 2, -st.H / 2); }
    drw?.(G, dt, st.t);
  };
  st.loop = (update, draw) => { upd = update; drw = draw; last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); };

  /* 일시정지 · 나가기 (confirm() 안 씀) */
  let pauseEl = null;
  st.pause = (auto = false) => {
    if (st.paused || st.dead || st.noPause) return;
    st.paused = true; bgmStop();
    pauseEl = document.createElement('div');
    pauseEl.className = 'arc-pause';
    pauseEl.innerHTML = `<div class="ap-card"><h2>⏸ 잠깐 멈춤</h2>${auto ? '<p>다른 화면에 다녀와서 멈췄어요.</p>' : ''}
      <button class="arc-btn gold" data-a="go">계속하기 ▶</button>
      <button class="arc-btn ghost" data-a="re">처음부터 다시</button>
      <button class="arc-btn ghost" data-a="quit">허브로 나가기</button></div>`;
    wrap.appendChild(pauseEl);
    pauseEl.onclick = (e) => {
      const a = e.target.closest('button')?.dataset.a;
      if (!a) return;
      fx('tap');
      pauseEl.remove(); pauseEl = null;
      if (a === 'go') st.resume();
      else if (a === 're') st.onRestart?.();
      else st.onQuit?.();
    };
  };
  st.resume = () => { st.paused = false; last = 0; if (o.track) bgm(o.track); };
  const vis = () => { if (document.hidden) st.pause(true); };
  document.addEventListener('visibilitychange', vis);
  wrap.querySelector('.as-x').onclick = () => { fx('tap'); st.pause(); };
  const mb = wrap.querySelector('.as-mute');
  mb.onclick = () => { setMuted(!isMuted()); syncMute(); mb.textContent = isMuted() ? '🔇' : '🔊'; if (!isMuted() && o.track && !st.paused) bgm(o.track); };

  st.destroy = () => {
    st.dead = true;
    cancelAnimationFrame(raf); ro.disconnect();
    document.removeEventListener('visibilitychange', vis);
    pauseEl?.remove();
    wrap.remove();
  };
  if (o.track) bgm(o.track);
  return st;
}

/* ---------------- 캔버스 글자 ---------------- */
/** 폭에 맞춰 줄바꿈 + 자동 축소 (minSize 아래로는 안 줄이고 줄을 늘림) → { size, lines } */
export function fitText(g, text, maxW, { size = 24, minSize = 13, maxLines = 3, font = 'Jua, sans-serif' } = {}) {
  const words = String(text).split(/\s+/).filter(Boolean);
  for (let s = size; s >= minSize; s -= 1) {
    g.font = `${s}px ${font}`;
    const lines = wrapWords(g, words, maxW);
    if (lines.length <= (s > minSize ? Math.min(2, maxLines) : maxLines) && lines.every((l) => g.measureText(l).width <= maxW)) return { size: s, lines };
  }
  g.font = `${minSize}px ${font}`;
  return { size: minSize, lines: wrapWords(g, words, maxW) };
}
function wrapWords(g, words, maxW) {
  const lines = []; let cur = '';
  words.forEach((w) => {
    const t = cur ? `${cur} ${w}` : w;
    if (g.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; }
  });
  if (cur) lines.push(cur);
  return lines;
}
export function roundRect(g, x, y, w, h, r) {
  const R = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + R, y); g.arcTo(x + w, y, x + w, y + h, R); g.arcTo(x + w, y + h, x, y + h, R); g.arcTo(x, y + h, x, y, R); g.arcTo(x, y, x + w, y, R);
  g.closePath();
}
