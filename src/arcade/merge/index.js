// 🍉 ② 청크 머지 — 문장 속 이웃한 조각끼리 부딪혀 합치기: 단어 → 청크 → 큰 묶음 → 문장
// 내용: data/arcade/merge.json (+ from) · 판 시간 seconds · 긴 청크 미리 묶기 maxWords
import { loadGame } from '../common/data.js';
import { createStage, showIntro, countdown, fx, vibrate, fitText } from '../common/stage.js';
import { PS, posTag } from '../common/pos.js';
import { chunkLabel, forLevel } from '../common/bank.js';
import { toast } from '../common/toast.js';
import { showResult } from '../common/result.js';
import { comboCallout } from '../../fx/fx.js';

const ID = 'merge';
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));

/** 문장 하나 준비: 낱말 목록 + 낱말마다 어느 청크인지 */
function prepSentence(it, id) {
  const words = []; const ci = []; const start = []; const end = [];
  it.chunks.forEach((c, k) => { start.push(words.length); c.words.forEach((w) => { words.push(w); ci.push(k); }); end.push(words.length - 1); });
  return { id, it, words, ci, start, end, done: new Set(), finished: false };
}
/** 처음 떨어뜨릴 조각들: 낱말 하나씩, 너무 긴 청크(maxWords 초과)는 두 덩어리로 미리 묶기 */
function firstPieces(S, maxWords) {
  const out = [];
  S.it.chunks.forEach((c, k) => {
    const a = S.start[k]; const b = S.end[k];
    if (b - a + 1 > maxWords) { const m = a + Math.ceil((b - a + 1) / 2) - 1; out.push([a, m], [m + 1, b]); }
    else for (let w = a; w <= b; w++) out.push([w, w]);
  });
  return out.map(([a, b]) => ({ sid: S.id, a, b }));
}

export async function play({ root, profile }) {
  const lv = profile.level || 2;
  const { lists, settings } = await loadGame(ID);
  const SECONDS = settings.seconds || 180;
  const maxWords = settings.maxWords || 5;
  let pool = shuffle(forLevel(lists.sentences, lv, 6).slice());
  if (lv === 1) { const ko = pool.filter((s) => s.lang === 'ko'); const en = pool.filter((s) => s.lang !== 'ko'); pool = [...ko.slice(0, 4), ...en, ...ko.slice(4)]; } // 초등은 한글 문장부터
  const ACTIVE = lv === 2 ? 3 : 2;

  const go = await showIntro(root, {
    game: ID, level: lv, spirit: 'nemi',
    say: '이웃한 조각끼리 부딪히면 쏙 합쳐져!',
    rules: [
      '위에서 조각을 끌어 원하는 자리에 놓으면 떨어져요.',
      '문장 속에서 바로 옆에 붙는 조각끼리 닿으면 합쳐져요 → 청크 완성 → 문장 완성!',
      `청크 경계를 넘거나 다른 문장끼리는 튕겨요. ${SECONDS / 60 | 0}분 안에 문장을 많이 완성하세요. 위쪽 선을 넘으면 끝!`,
    ],
    extra: '막혔을 땐 🌀 흔들기! (점수 −50)',
  });
  if (!go) return 'hub';

  const st = createStage(root, {
    theme: ID, track: 'arcHub',
    hud: '<div class="mg-time"><i id="mgT"></i><span id="mgTn"></span></div><b class="bg-score" id="mgS">0</b>',
  });
  st.noPause = true;
  st.layer.innerHTML = '<div class="mg-cards" id="mgC"></div><div class="mg-next"><small>다음</small><b id="mgN"></b></div><button class="mg-shake" id="mgK">🌀 흔들기</button>';
  const $ = (id) => st.wrap.querySelector(`#${id}`);

  const S = { score: 0, combo: 0, best: 0, correct: 0, total: 0, wrongs: [], sentDone: 0, chunksDone: 0, time: SECONDS, over: false, danger: 0 };
  const sentences = []; // 활성 문장
  let sid = 0;
  const queue = [];
  const bodies = [];
  let held = null; let holdX = 0;
  const L = {};
  const layout = () => { L.top = 136; L.danger = L.top + 46; L.k = Math.min(1.25, Math.max(0.8, st.W / 390)); };
  st.onResize = layout; layout();

  const sentOf = (id) => sentences.find((s) => s.id === id);
  const pieceText = (p) => sentOf(p.sid).words.slice(p.a, p.b + 1).join(' ');
  /** 조각 종류: part(청크 안 조각) · chunk · group · multi(청크 여러 개) · sentence */
  const kindOf = (p) => {
    const s = sentOf(p.sid);
    const c0 = s.ci[p.a]; const c1 = s.ci[p.b];
    const aligned = p.a === s.start[c0] && p.b === s.end[c1];
    if (aligned && p.a === 0 && p.b === s.words.length - 1 && c1 > c0) return { k: 'sentence' };
    if (c0 === c1) return aligned ? { k: 'chunk', c: s.it.chunks[c0] } : { k: 'part', c: s.it.chunks[c0] };
    const g = s.it.groups?.find((x) => x.from === c0 && x.to === c1);
    if (g) return { k: 'group', label: g.label, c: s.it.chunks[c0] };
    return { k: 'multi' };
  };
  const radius = (p) => {
    st.g.font = '18px Jua, sans-serif';
    const w = st.g.measureText(pieceText(p)).width;
    return Math.min(78, Math.max(27, 20 + w * 0.3)) * L.k;
  };
  /** 합칠 수 있나? → { ok, why } */
  const canMerge = (P, Q) => {
    if (P.sid !== Q.sid) return { ok: false, why: 'other' };
    const [A, B] = P.a < Q.a ? [P, Q] : [Q, P];
    if (A.b + 1 !== B.a) return { ok: false, why: 'far' };
    const s = sentOf(P.sid);
    if (s.ci[A.b] === s.ci[B.a]) return { ok: s.ci[A.a] === s.ci[B.b] ? true : false, why: 'edge' };
    const al = (p) => p.a === s.start[s.ci[p.a]] && p.b === s.end[s.ci[p.b]];
    return al(A) && al(B) ? { ok: true } : { ok: false, why: 'edge' };
  };

  /* 문장 카드 */
  const cards = () => {
    sentences.forEach((s) => { // 청크가 완성된 채로 판 위에 있으면 (한 단어 청크 포함) 칸을 채운다
      if (s.finished) return;
      s.done = new Set();
      bodies.forEach((b) => { if (b.p.sid !== s.id) return; for (let k = s.ci[b.p.a]; k <= s.ci[b.p.b]; k++) if (b.p.a <= s.start[k] && b.p.b >= s.end[k]) s.done.add(k); });
    });
    $('mgC').innerHTML = sentences.map((s) => `<div class="mg-card ${s.finished ? 'fin' : ''}">
      ${s.it.ko && s.it.lang !== 'ko' ? `<p>${esc(s.it.ko)}</p>` : ''}
      <div>${s.it.chunks.map((c, k) => `<i class="ck-${c.pos} ${s.done.has(k) ? 'on' : ''}">${esc(c.text)}</i>`).join(' ')}</div></div>`).join('');
  };
  const addSentence = () => {
    const it = pool.shift();
    if (!it) return false;
    pool.push(it);
    const s = prepSentence(it, ++sid);
    sentences.push(s);
    queue.push(...firstPieces(s, maxWords));
    // 섞되 같은 문장이 너무 몰리지 않게
    shuffle(queue);
    return true;
  };
  for (let k = 0; k < ACTIVE; k++) addSentence();
  cards();
  const nextHeld = () => {
    held = queue.shift() || null;
    $('mgN').textContent = queue[0] ? pieceText(queue[0]) : '—';
  };
  const hud = () => {
    $('mgS').textContent = S.score.toLocaleString();
    const m = Math.max(0, Math.ceil(S.time));
    $('mgTn').textContent = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
    $('mgT').style.width = `${(S.time / SECONDS) * 100}%`;
  };
  nextHeld(); hud();

  let finish; const done = new Promise((r) => { finish = r; });
  st.onQuit = () => { st.destroy(); finish('hub'); };
  st.onRestart = () => { st.destroy(); finish('again'); };

  /* 입력: 끌어서 놓기 */
  const px = (e) => { const r = st.canvas.getBoundingClientRect(); return e.clientX - r.left; };
  let dragging = false;
  st.canvas.addEventListener('pointerdown', (e) => { if (S.over || st.paused || !held) return; dragging = true; holdX = px(e); });
  st.canvas.addEventListener('pointermove', (e) => { if (dragging) holdX = px(e); });
  const drop = () => {
    if (!dragging || !held || S.over) { dragging = false; return; }
    dragging = false;
    const r = radius(held);
    const x = Math.max(r + 4, Math.min(st.W - r - 4, holdX));
    bodies.push({ p: held, x, y: L.top + 12 + r * 0.2, vx: 0, vy: 60, r, fresh: 1.6, born: st.t, glow: 0 });
    fx('whoosh');
    nextHeld(); cards();
    if (!held) setTimeout(() => { if (!held) nextHeld(); }, 50);
  };
  st.canvas.addEventListener('pointerup', drop);
  st.canvas.addEventListener('pointercancel', () => { dragging = false; });
  $('mgK').style.pointerEvents = 'auto';
  $('mgK').onclick = () => {
    if (S.over) return;
    fx('whoosh'); st.shake(6);
    bodies.forEach((b) => { b.vx += (Math.random() - 0.5) * 520; b.vy -= 300 + Math.random() * 260; });
    S.score = Math.max(0, S.score - 50); hud();
  };

  /* 합치기 */
  const wrong = (P, Q, why) => {
    const s = sentOf(P.sid);
    const [A, B] = P.a < Q.a ? [P, Q] : [Q, P];
    const tA = pieceText(A); const tB = pieceText(B);
    S.total += 1; S.combo = 0;
    fx('no'); vibrate(60);
    if (why === 'far') {
      toast({ title: `${tA} · ${tB} — 이웃이 아니에요`, body: '문장 속에서 바로 붙어 있는 조각끼리만 합쳐져요', kind: 'no', ms: 1700 });
      S.wrongs.push({ q: `${tA} + ${tB}`, mine: '합치기', answer: '이웃이 아님', x: `문장: ${s.words.join(' ')}` });
    } else {
      // 청크 경계: 덜 된 쪽의 청크를 먼저 완성해야
      const bad = kindOf(A).k === 'part' ? A : B;
      const c = s.it.chunks[s.ci[bad.a]];
      toast({ title: `청크 「${c.text}」를 먼저 완성해요!`, body: `${posTag(chunkLabel(c))} 안의 조각은 청크 밖과 바로 합칠 수 없어요`, kind: 'no', ms: 2000, strip: s.it.chunks });
      S.wrongs.push({ q: `${tA} + ${tB}`, mine: '청크 경계를 넘어 합침', answer: `${c.text} → ${posTag(chunkLabel(c))} 먼저`, x: '청크 = 같은 품사 덩어리. 청크 안에서 먼저 합치고, 청크끼리 이어요.' });
    }
  };
  const merge = (b1, b2) => {
    const P = b1.p; const Q = b2.p;
    const np = { sid: P.sid, a: Math.min(P.a, Q.a), b: Math.max(P.b, Q.b) };
    const s = sentOf(P.sid);
    const K = kindOf(np);
    const x = (b1.x * b1.r + b2.x * b2.r) / (b1.r + b2.r); const y = (b1.y * b1.r + b2.y * b2.r) / (b1.r + b2.r);
    bodies.splice(bodies.indexOf(b1), 1); bodies.splice(bodies.indexOf(b2), 1);
    S.correct += 1; S.total += 1; S.combo += 1; S.best = Math.max(S.best, S.combo);
    comboCallout(S.combo);
    let gain = 10; let col = '#fff';
    if (K.k === 'sentence') {
      gain = 500 + s.it.chunks.length * 50;
      s.finished = true; S.sentDone += 1;
      s.it.chunks.forEach((_, k) => s.done.add(k));
      fx('win'); st.zoom();
      ['N', 'V', 'A', 'D', 'C'].forEach((c) => st.burst(x, y, { n: 12, colors: [PS[c].light, '#fff'], speed: 380, grav: 300, size: 5 }));
      st.pop(st.W / 2, y - 20, '문장 완성! 🎉', '#FFE08A', true);
      toast({ title: `문장 완성! +${gain}`, body: `${s.words.join(' ')}${s.it.end || '.'}`, kind: 'ok', ms: 2000, strip: s.it.chunks });
      cards();
      setTimeout(() => { sentences.splice(sentences.indexOf(s), 1); addSentence(); cards(); if (!held) nextHeld(); }, 900);
    } else {
      const nb = { p: np, x, y, vx: (b1.vx + b2.vx) / 2, vy: Math.min(b1.vy, b2.vy) - 80, r: radius(np), fresh: 0, glow: 1 };
      bodies.push(nb);
      if (K.k === 'chunk') {
        S.chunksDone += 1;
        gain = 100; col = PS[K.c.pos].light;
        fx('ok');
        st.burst(x, y, { n: 18, colors: [PS[K.c.pos].light, '#fff'], speed: 260, grav: 300, size: 4 });
        st.pop(x, y - nb.r, `${posTag(chunkLabel(K.c))} 완성!`, col, true);
      } else if (K.k === 'group') {
        gain = 200; col = PS[K.c.pos].light; fx('perfect');
        st.burst(x, y, { n: 24, colors: [col, '#FFE08A', '#fff'], speed: 300, grav: 260, size: 4 });
        st.pop(x, y - nb.r, `★★ 큰 ${K.label}!`, '#FFE08A', true);
      } else if (K.k === 'multi') { gain = 40; fx('reveal'); st.burst(x, y, { n: 10, colors: ['#FFE08A', '#fff'], speed: 180, grav: 300 }); }
      else { fx('hop'); st.burst(x, y, { n: 8, colors: ['#fff', '#FFC2DA'], speed: 150, grav: 300, size: 3 }); }
    }
    S.score += gain;
    cards();
    st.pop(x, y, `+${gain}`, col);
    hud();
  };

  /* 물리 */
  const G = 1500;
  const step = (dt) => {
    const W = st.W; const H = st.H;
    bodies.forEach((b) => {
      b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      b.vx *= 0.995;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.3; }
      if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * 0.3; }
      if (b.y > H - b.r) { b.y = H - b.r; b.vy = -Math.abs(b.vy) * 0.15; b.vx *= 0.92; }
    });
    let mergeDone = false;
    for (let i = 0; i < bodies.length && !mergeDone; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i]; const b = bodies[j];
        const dx = b.x - a.x; const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.01; const min = a.r + b.r;
        if (d >= min) continue;
        const m = canMerge(a.p, b.p);
        if (m.ok) { merge(a, b); mergeDone = true; break; }
        if ((a.fresh > 0 || b.fresh > 0) && !(a.told && b.told)) { // 새로 떨어진 조각의 첫 충돌만 판정
          a.told = b.told = true;
          if (m.why === 'edge') wrong(a.p, b.p, m.why); // 청크 경계를 넘는 합치기 = 배울 점 → 토스트 · 오답노트
          else { fx('bounce'); st.pop((a.x + b.x) / 2, (a.y + b.y) / 2 - 10, '✕', '#E5484D'); } // 이웃이 아님: 가볍게 튕김만
        }
        if (a.fresh > 0) a.fresh = 0; if (b.fresh > 0) b.fresh = 0;
        const nx = dx / d; const ny = dy / d; const ov = (min - d) / 2;
        a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
        const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rv < 0) { const imp = -rv * 0.6; a.vx -= nx * imp; a.vy -= ny * imp; b.vx += nx * imp; b.vy += ny * imp; }
      }
    }
  };

  document.body.classList.add('arc-toast-top');
  const destroy0 = st.destroy;
  st.destroy = () => { document.body.classList.remove('arc-toast-top'); destroy0(); };
  const end = async (why) => {
    if (S.over) return;
    S.over = true; st.noPause = true;
    if (why === 'top') { fx('timeup'); st.flash('no'); st.shake(10); toast({ title: '앗, 위쪽 선을 넘었어요!', body: '조각이 너무 높이 쌓였어요', kind: 'no', ms: 1800 }); }
    else { fx('win'); st.pop(st.W / 2, st.H * 0.4, '⏰ 영업 끝! 시간 다 됐어요', '#FFE08A', true); }
    await new Promise((r) => setTimeout(r, 1400));
    const acc = S.total ? S.correct / S.total : 0;
    const target = lv === 1 ? 4 : lv === 2 ? 5 : 3;
    const res = await showResult({
      game: ID, level: lv, score: S.score, correct: S.correct, total: S.total, bestCombo: S.best, seconds: Math.round(SECONDS - S.time),
      cleared: why !== 'top', ratio: Math.min(1, S.sentDone / target) * 0.6 + acc * 0.4,
      headline: `문장 ${S.sentDone}개 완성!`,
      lines: [`🧩 완성한 청크 ${S.chunksDone}개 · 📜 문장 ${S.sentDone}개`],
      wrongs: S.wrongs,
    });
    st.destroy(); finish(res);
  };

  const update = (dt) => {
    if (S.over || S.ready) return;
    const sub = 3;
    for (let k = 0; k < sub; k++) step(dt / sub);
    bodies.forEach((b) => { if (b.fresh > 0) b.fresh -= dt; b.glow = Math.max(0, b.glow - dt * 2); });
    S.time -= dt;
    // 위쪽 선
    const high = bodies.some((b) => b.fresh <= 0 && st.t - (b.born || 0) > 1 && b.y - b.r < L.danger && Math.abs(b.vy) < 120);
    S.danger = high ? S.danger + dt : Math.max(0, S.danger - dt * 2);
    if (S.danger > 2) end('top');
    if (S.time <= 0) { S.time = 0; end('time'); }
    hud();
  };

  const drawBody = (g, b, alpha = 1) => {
    const K = kindOf(b.p);
    const t = pieceText(b.p);
    g.save(); g.globalAlpha = alpha;
    let fill = '#FFFFFF'; let line = '#C9A3B5'; let lw = 3;
    if (K.k === 'part') { fill = PS[K.c.pos].pale; line = '#BFA9B6'; }
    if (K.k === 'chunk' || K.k === 'group') { fill = PS[K.c.pos].pale; line = PS[K.c.pos].color; lw = 5; }
    if (K.k === 'multi') { fill = '#FFF6D8'; line = '#C9A84C'; lw = 5; }
    g.fillStyle = 'rgba(0,0,0,.12)'; g.beginPath(); g.ellipse(b.x, b.y + b.r * 0.9, b.r * 0.8, b.r * 0.18, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    const gr = g.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.4, b.r * 0.1, b.x, b.y, b.r);
    gr.addColorStop(0, '#fff'); gr.addColorStop(1, fill);
    g.fillStyle = gr; g.fill();
    g.lineWidth = lw; g.strokeStyle = line; g.stroke();
    if (b.glow) { g.lineWidth = 8 * b.glow; g.strokeStyle = 'rgba(255,224,138,.8)'; g.stroke(); }
    if (K.k === 'group') { g.font = `${14 * L.k}px sans-serif`; g.textAlign = 'center'; g.fillText('★★', b.x, b.y - b.r + 14 * L.k); }
    if (K.k === 'chunk' || K.k === 'group') {
      const lab = posTag(K.label || chunkLabel(K.c));
      g.font = `${12 * L.k}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = PS[K.c.pos].color; g.fillText(lab, b.x, b.y + b.r * 0.6);
    }
    const f = fitText(g, t, b.r * 1.62, { size: 19 * L.k, minSize: 11, maxLines: 4 });
    g.font = `${f.size}px Jua, sans-serif`; g.fillStyle = '#1C2433'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const off = K.k === 'chunk' || K.k === 'group' ? -f.size * 0.3 : 0;
    f.lines.forEach((l, k) => g.fillText(l, b.x, b.y + off + (k - (f.lines.length - 1) / 2) * f.size * 1.08));
    g.restore();
  };
  const draw = (g, dt, t) => {
    const { W, H } = st;
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#FFE3EF'); gr.addColorStop(1, '#FFF6EC');
    g.fillStyle = gr; g.fillRect(-20, -20, W + 40, H + 40);
    // 물방울 무늬
    g.fillStyle = 'rgba(255,158,196,.18)';
    for (let y = L.top + 30; y < H; y += 56) for (let x = ((y / 56) % 2) * 28 + 14; x < W; x += 56) { g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill(); }
    // 위쪽 선
    const warn = S.danger > 0.2;
    g.strokeStyle = warn ? `rgba(229,72,77,${0.5 + Math.sin(t * 14) * 0.4})` : 'rgba(200,80,120,.45)';
    g.setLineDash([10, 8]); g.lineWidth = 3; g.beginPath(); g.moveTo(0, L.danger); g.lineTo(W, L.danger); g.stroke(); g.setLineDash([]);
    // 들고 있는 조각 + 떨어질 길
    if (held && !S.over) {
      const r = radius(held);
      const x = Math.max(r + 4, Math.min(W - r - 4, holdX || W / 2));
      g.strokeStyle = 'rgba(200,80,120,.35)'; g.lineWidth = 2; g.setLineDash([4, 6]); g.beginPath(); g.moveTo(x, L.top + 12 + r); g.lineTo(x, H); g.stroke(); g.setLineDash([]);
      drawBody(g, { p: held, x, y: L.top + 12 + r * 0.2, r, glow: 0 }, 0.95);
    }
    bodies.forEach((b) => drawBody(g, b));
    st.drawFx(dt);
  };

  S.ready = true;
  holdX = st.W / 2;
  st.loop(update, draw);
  if (import.meta.env.DEV) window.__merge = { S, bodies, sentences, queue, canMerge, kindOf, get held() { return held; }, L, st };
  await countdown(st.play);
  S.ready = false; st.noPause = false;
  return done;
}
