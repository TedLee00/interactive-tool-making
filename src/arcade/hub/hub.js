// 🕹️ 아케이드 허브 — 게임 카드 6장 · 내 프로필 · 돌아다니는 품사 정령 · 기존 페이지 링크
import hub from '../../../data/arcade/arcade.json';
import { fillFaces } from '../../board/charart.js';
import { sfx, isMuted, setMuted } from '../../quiz/sound.js';
import { syncMute, bgm } from '../../fx/fx.js';
import { safeHTML } from '../common/bank.js';
import { getProfile, bestOf } from '../common/profile.js';
import { openProfile } from '../common/picker.js';
import { SPIRITS, spiritEl, setMood } from '../common/spirits.js';
import { PS, byName } from '../common/pos.js';
import { toast } from '../common/toast.js';

const BASE = import.meta.env.BASE_URL;
let stop = null;

/** @param root 그릴 곳 @param onPlay(gameId) 게임 카드를 눌렀을 때 @param ready(gameId) 그 게임이 만들어졌는지 */
export function renderHub(root, { onPlay, ready = () => false }) {
  stop?.();
  const p = getProfile();
  const lv = hub.levels.find((l) => l.id === p.level);
  root.innerHTML = `<div class="arc-hub">
    <header class="hb-top">
      <button class="hb-me" id="hbMe"><img data-face="${safeHTML(p.char)}" alt=""><span><b>${safeHTML(p.name)}</b><small>이름 · 캐릭터 바꾸기</small></span></button>
      <button class="hb-lv lv${p.level}" id="hbLv">${safeHTML(lv?.label || '난이도')}</button>
      <button class="hb-mute" id="hbMute" aria-label="소리">${isMuted() ? '🔇' : '🔊'}</button>
    </header>
    <section class="hb-hero">
      <div class="hb-logo"><small>Ted와 함께하는</small><h1>품사 <b>아케이드</b></h1><p>${safeHTML(hub.subtitle)}</p></div>
      <div class="hb-stage" id="hbStage"><div class="hb-floor"></div><div class="hb-tip">정령을 눌러 봐!</div></div>
    </section>
    <section class="hb-grid">${hub.games.map((g) => {
      const best = bestOf(g.id);
      const open = g.open !== false && ready(g.id);
      return `<button class="hb-card ${open ? '' : 'soon'}" data-id="${g.id}" style="--c:${safeHTML(g.color || '#C9A84C')}">
        <div class="hc-ic"><img src="${BASE}assets/arcade/icons/${safeHTML(g.icon || g.id)}.svg" alt=""></div>
        <div class="hc-tx"><b>${safeHTML(g.name)}</b><span>${safeHTML(g.desc)}</span></div>
        <div class="hc-ft"><em>${safeHTML(g.grade || '')}</em><i>${best ? `🏆 ${best.toLocaleString()}` : open ? 'NEW' : ''}</i></div>
        ${open ? '' : '<span class="hc-soon">준비 중</span>'}</button>`;
    }).join('')}</section>
    <section class="hb-legend">${['N', 'V', 'A', 'D', 'C'].map((k) => `<span style="--c:${PS[k].color}"><i>${k === 'A' ? '( )' : k === 'D' ? '&lt; &gt;' : PS[k].sym}</i>${PS[k].name}</span>`).join('')}</section>
    <footer class="hb-links"><a href="./index.html">🎲 품사 원정대</a><a href="./pos-hs.html">🔤 언어의 이해 고</a></footer>
  </div>`;
  fillFaces(root);

  const again = () => renderHub(root, { onPlay, ready });
  root.querySelector('#hbMe').onclick = async () => { sfx('tap'); await openProfile({}); again(); };
  root.querySelector('#hbLv').onclick = async () => { sfx('tap'); await openProfile({ only: 'level' }); again(); };
  root.querySelector('#hbMute').onclick = (e) => {
    setMuted(!isMuted()); syncMute();
    e.currentTarget.textContent = isMuted() ? '🔇' : '🔊';
    if (!isMuted()) bgm('arcHub');
  };
  root.querySelectorAll('.hb-card').forEach((b) => b.addEventListener('click', () => {
    const g = hub.games.find((x) => x.id === b.dataset.id);
    if (b.classList.contains('soon')) { sfx('no'); toast({ title: `「${g.name}」은 곧 열려요!`, body: '조금만 기다려 주세요 🛠️', kind: 'info', ms: 1500 }); return; }
    sfx('ok'); onPlay(g.id);
  }));

  stop = wander(root.querySelector('#hbStage'));
  bgm('arcHub');
}

/** 품사 정령 5종이 무대 위를 돌아다님 — 누르면 기뻐하며 대사 */
function wander(stage) {
  const W = () => stage.clientWidth;
  const size = Math.round(Math.min(88, Math.max(62, W() / 5.4)));
  const S = SPIRITS.map((s, i) => {
    const el = spiritEl(s.id, { size });
    el.classList.add('hb-sp');
    const bub = document.createElement('div'); bub.className = 'hb-bub'; el.appendChild(bub);
    stage.appendChild(el);
    const x = (i / (SPIRITS.length - 1)) * (W() - size);
    return { s, el, bub, x, tx: x, wait: 0.6 + Math.random() * 2, face: 1 };
  });
  let tipGone = false;
  S.forEach((o) => {
    o.el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!tipGone) { tipGone = true; stage.querySelector('.hb-tip')?.remove(); }
      sfx('hop');
      setMood(o.el, 'joy', 1800);
      S.forEach((q) => { if (q !== o) q.bub.classList.remove('on'); });
      const line = o.s.lines[Math.floor(Math.random() * o.s.lines.length)];
      const c = byName[o.s.pos];
      o.bub.innerHTML = `<b style="color:${c?.color}">${safeHTML(o.s.name)}</b>${safeHTML(line)}`;
      o.bub.classList.add('on');
      // 말풍선이 무대 밖으로 나가지 않게
      const mid = o.x + size / 2; const half = 112;
      o.bub.style.setProperty('--shift', `${Math.max(half, Math.min(W() - half, mid)) - mid}px`);
      clearTimeout(o.bt); o.bt = setTimeout(() => o.bub.classList.remove('on'), 2800);
      o.wait = 2.8; o.tx = o.x;
    });
  });
  let last = performance.now(); let raf = 0;
  const step = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const max = Math.max(0, W() - size);
    S.forEach((o) => {
      if (o.wait > 0) o.wait -= dt;
      else if (Math.abs(o.tx - o.x) < 2) { o.tx = Math.random() * max; o.wait = 1 + Math.random() * 2.5; }
      else { const d = Math.sign(o.tx - o.x); o.face = d; o.x += d * Math.min(Math.abs(o.tx - o.x), 36 * dt); }
      o.x = Math.min(o.x, max);
      o.el.style.transform = `translateX(${o.x.toFixed(1)}px)`;
      o.el.classList.toggle('walk', o.wait <= 0 && Math.abs(o.tx - o.x) >= 2);
      o.el.classList.toggle('flip', o.face < 0);
    });
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}
