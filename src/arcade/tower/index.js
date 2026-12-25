// 🎲 ③ 품사 타워 디펜스 — 🎲 주사위를 손으로 휙 던지기(별 등급 · 그동안 몬스터 멈춤) → 가운데 크게 나온 문장의 밑줄 품사 맞히기
// → 맞히면 그 품사 타워를 원하는 자리에! 타워는 같은 품사 몬스터만 공격. 틀리면 5초 동안 아무것도 못 하고 가운데 해설 (몬스터는 계속 옴).
// 몬스터는 5품사가 골고루 나온다
// 내용: data/arcade/tower.json (+ from) · waves · castleHearts · towers(쓸 품사)
import { loadGame } from '../common/data.js';
import { createStage, showIntro, countdown, fx, vibrate, roundRect } from '../common/stage.js';
import { byName, posTag } from '../common/pos.js';
import { forLevel, safeHTML } from '../common/bank.js';
import { showResult } from '../common/result.js';
import { comboCallout } from '../../fx/fx.js';

const ID = 'tower';
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const plain = (s) => String(s || '').replace(/<[^>]+>/g, '');
const WHY = { 명사: '이름 · 주어 · 목적어 자리 → ○ 명사', 동사: '주어 뒤 "~하다" → □ 동사', 형용사: '명사를 꾸미거나 보어 자리 → ( 형용사 )', 부사: '동사 · 형용사 · 문장을 꾸밈 → < 부사 >', 접속사: '말과 말을 이어 줌 → △ 접속사' };
/** 길 (재생 영역 안 비율 좌표) — 위에서 시작해 지그재그로 성(아래)까지 */
const PATH = [[0.84, -0.04], [0.84, 0.17], [0.16, 0.17], [0.16, 0.44], [0.84, 0.44], [0.84, 0.71], [0.5, 0.71], [0.5, 1.02]];
const SLOTS = [[0.3, 0.06], [0.56, 0.06], [0.38, 0.305], [0.62, 0.305], [0.9, 0.305], [0.1, 0.575], [0.36, 0.575], [0.62, 0.575], [0.2, 0.86], [0.78, 0.86]];
const DMG = [0, 9, 15, 23, 33, 46];
/** 타워 재주 — 명사: 한 방 · 동사: 빨리 쏨 · 형용사: 주변 펑 · 부사: 느리게 · 접속사: 번개 연결 */
const KIND = { 명사: { rate: 0.8, dmg: 1.5 }, 동사: { rate: 1.7, dmg: 0.62 }, 형용사: { rate: 0.95, dmg: 0.85, splash: true }, 부사: { rate: 1, dmg: 0.8, slow: true }, 접속사: { rate: 1, dmg: 0.9, chain: true } };
const SKIN = ['#8B7BC8', '#6FB4E8', '#E88BB4', '#7CCB9A', '#E8A86F'];

export async function play({ root, profile }) {
  const lv = profile.level || 2;
  const { lists, settings } = await loadGame(ID);
  const WAVES = settings.waves || 8; // 약 3분
  const maxHearts = settings.castleHearts || 10;
  let towers = (settings.towers || ['명사', '동사', '형용사', '부사', '접속사']).slice();
  if (lv === 1) towers = towers.filter((p) => p !== '접속사');
  const pool = forLevel(lists.monsters.map((m) => ({ ...m, forms: m.forms.filter((f) => towers.includes(f.pos)) })).filter((m) => m.forms.length), lv, 30);
  // 문제 = 몬스터 자료의 문장 하나하나 (같은 단어의 다른 문장도 각각 문제). 품사별로 나눠 골고루 뽑는다
  const byPos = {};
  pool.forEach((it) => it.forms.forEach((f) => { (byPos[f.pos] ||= []).push({ word: plain(it.word), ...f }); }));
  Object.keys(byPos).forEach((k) => { byPos[k] = shuffle(byPos[k].filter((f) => f.s).length >= 2 ? byPos[k].filter((f) => f.s) : byPos[k]); });
  const qPos = towers.filter((p) => byPos[p]?.length);
  const posBag = []; const qUsed = {};
  const nextQ = () => {
    if (!posBag.length) posBag.push(...shuffle(qPos.slice()));
    const p = posBag.pop(); const list = byPos[p];
    const i = (qUsed[p] = ((qUsed[p] ?? -1) + 1) % list.length);
    if (i === list.length - 1) shuffle(list);
    return list[i];
  };
  const LOCK = 5; // 틀리면 5초 동안 아무것도 못 함

  const go = await showIntro(root, {
    game: ID, level: lv, spirit: 'buby',
    say: '청크가 문장 속에서 하는 일을 보고 품사를 맞혀야 타워를 세울 수 있어!',
    rulesHTML: true,
    rules: [
      '<b class="ai-hl">🎲 주사위부터!</b> 화면 가운데 주사위를 <b>위로 휙</b> 밀어 던져요. 눈이 클수록 센 타워(★). <b>던지는 동안에도 몬스터는 와요</b> — 빨리 던져요!',
      '화면 가운데에 문장이 크게 나와요. <b class="ai-hl">밑줄 친 청크</b>가 문장 속에서 무슨 일을 하는지 보고 <b>품사</b>를 골라요.',
      '<b class="ai-hl">맞혀야만 타워를 세울 수 있어요!</b> 원하는 빈자리(＋)에 그 품사 타워를 놓아요. 명사 타워는 명사 몬스터만, 부사 타워는 부사 몬스터만 공격!',
      `<b class="ai-hl ng">틀리면 ${LOCK}초 동안 아무것도 못 해요!</b> 몬스터는 계속 걸어오고, 가운데에 왜 그 품사인지 해설이 나와요.`,
      '<b class="ai-hl">💡 합체!</b> 품사와 별(★)이 <b>똑같은</b> 타워 두 개를 차례로 누르면 하나로 합쳐져 더 세져요.',
      '타워마다 재주가 달라요: ○명사 <b>한 방이 셈</b> · □동사 <b>빨리 쏨</b> · ( )형용사 <b>주변도 펑</b> · &lt; &gt;부사 <b>느리게 함</b> · △접속사 <b>옆 몬스터로 번개 연결</b>',
    ],
    extra: `약 3분 · 웨이브 ${WAVES}개 · 성 하트 ${maxHearts}개 · 마지막은 거대 보스! 같은 단어라도 문장 속 자리에 따라 품사가 달라져요 (hard · light · turn…)`,
  });
  if (!go) return 'hub';

  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const face = (n) => Array.from({ length: 9 }, (_, i) => `<i class="${PIPS[n].includes(i) ? 'on' : ''}"></i>`).join('');
  const st = createStage(root, {
    theme: ID, track: 'arcHub',
    hud: '<span class="tw-wave" id="twW"></span><span class="tw-heart" id="twH"></span><span class="tw-dust" id="twD"></span><button class="tw-spd" id="twX">▶ 1배</button>',
  });
  st.noPause = true;
  st.layer.innerHTML = `<div class="tw-ribbon" id="twR"></div>
    <div class="tw-bar"><div class="tw-row"><button class="tw-roll" id="twRoll"></button><p id="twMsg">🎲 굴려서 첫 타워를 만들어요!</p></div>
    <div class="tw-pos" id="twP">${towers.map((p) => `<button data-p="${p}" class="ck-${byName[p].code}"><span class="f"><b>${{ N: '○', V: '□', A: '( )', D: '&lt; &gt;', C: '△' }[byName[p].code]}</b>${p}</span><span class="k">🔒<i></i></span></button>`).join('')}</div></div>
    <div class="tw-zoom" id="twZ" hidden></div>
    <div class="tw-why" id="twWhy" hidden></div>
    <div class="tw-throw" id="twT" hidden><div class="tw-table"></div><div class="tw-shadow" id="twSh"></div>
      <div class="tw-dw" id="twDw"><div class="tw-cube" id="twCube">${[1, 2, 3, 4, 5, 6].map((n) => `<div class="fc f${n}">${face(n)}</div>`).join('')}</div></div>
      <div class="tw-tbanner">🎲 주사위 던질 차례!</div><div class="tw-ring"></div><p class="tw-thint" id="twTh">👆 주사위를 <b>위로 휙!</b> 밀어서 던져요<br><small>몬스터는 계속 와요 — 빨리!</small></p><div class="tw-hand" id="twHand">👆</div><div class="tw-res" id="twRes"></div></div>`;
  const $ = (id) => st.wrap.querySelector(`#${id}`);

  const S = {
    hearts: maxHearts, dust: 100, rolls: 0, score: 0, combo: 0, best: 0, correct: 0, total: 0, wrongs: [],
    wave: 0, spawnLeft: 0, spawnT: 0, waveT: 2, speed: 1, over: false, ready: true, sel: null, kills: 0, lock: 0, qT: 0, zoom: 0,
  };
  const mons = []; const shots = []; const slots = SLOTS.map(() => null);
  const nums = []; const sparks = []; const bolts = []; const flies = Array.from({ length: 14 }, (_, k) => ({ x: Math.random(), y: Math.random(), ph: k * 1.7 }));
  const L = {};
  const layout = () => {
    const { W, H } = st;
    L.top = 64; L.bot = H - 150; L.h = L.bot - L.top; L.k = Math.min(1.3, Math.max(0.8, W / 390));
    L.pts = PATH.map(([x, y]) => [x * W, L.top + y * L.h]);
    L.seg = []; let acc = 0;
    for (let i = 1; i < L.pts.length; i++) { const d = Math.hypot(L.pts[i][0] - L.pts[i - 1][0], L.pts[i][1] - L.pts[i - 1][1]); L.seg.push([acc, d]); acc += d; }
    L.len = acc;
    L.slots = SLOTS.map(([x, y]) => [x * W, L.top + y * L.h]);
    L.range = Math.max(110, W * 0.33);
    // 🏡 길가 마을 장식: 길 · 타워 자리 · 성을 피해서 집 · 나무 · 덤불 · 꽃 · 가로등
    const k = L.k; let sd = 20261211;
    const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    const dSeg = (px, py, [x1, y1], [x2, y2]) => { const dx = x2 - x1; const dy = y2 - y1; const u = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(px - x1 - u * dx, py - y1 - u * dy); };
    const dPath = (px, py) => Math.min(...L.pts.slice(1).map((q, i) => dSeg(px, py, L.pts[i], q)));
    const [ccx] = L.pts[L.pts.length - 1];
    L.deco = [];
    const step = 26 * k;
    for (let y = L.top + 10; y < L.bot + 4; y += step) {
      for (let x = 10; x < W - 6; x += step) {
        const px = x + (rnd() - 0.5) * step * 0.7; const py = y + (rnd() - 0.5) * step * 0.7; const r = rnd();
        const type = r < 0.2 ? 'house' : r < 0.55 ? 'tree' : r < 0.75 ? 'bush' : r < 0.92 ? 'flower' : 'lamp';
        const sz = { house: 17, tree: 13, bush: 8, flower: 5, lamp: 6 }[type] * k;
        if (dPath(px, py) < 21 * k + sz) continue;
        if (L.slots.some(([sx, sy]) => Math.hypot(sx - px, sy - py) < 27 * k + sz)) continue;
        if (Math.abs(px - ccx) < 80 * k && py > L.bot - 118 * k) continue;
        if (py < L.top + 2 || px < sz * 0.6 || px > W - sz * 0.6) continue;
        if (L.deco.some((d) => Math.hypot(d.x - px, d.y - py) < (d.s + sz) * 0.92)) continue;
        L.deco.push({ type, x: px, y: py, s: sz, c: rnd(), ph: rnd() * 6 });
      }
    }
    L.deco.sort((a, b) => a.y - b.y);
  };
  st.onResize = layout; layout();
  const at = (d) => { // 길 위 거리 → 좌표
    for (let i = 0; i < L.seg.length; i++) {
      const [a, len] = L.seg[i];
      if (d <= a + len || i === L.seg.length - 1) { const t = Math.max(0, Math.min(1, (d - a) / len)); const p = L.pts[i]; const q = L.pts[i + 1]; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; }
    }
    return L.pts[L.pts.length - 1];
  };
  const cost = () => Math.min(80, 30 + S.rolls * 6);
  const busy = () => ['roll', 'q', 'new'].includes(S.sel?.type); // 굴리는 중 · 문제 푸는 중 · 놓을 자리 고르는 중

  /* HUD · 아래 막대 */
  const hud = () => {
    $('twW').textContent = `🌊 ${Math.min(S.wave, WAVES)}/${WAVES}`;
    $('twH').textContent = `🏰 ❤️${S.hearts}`;
    $('twD').textContent = `✨${S.dust}`;
    const rb = $('twRoll');
    rb.innerHTML = `🎲 굴리기 <small>✨${cost()}</small>`;
    rb.disabled = S.dust < cost() || busy();
    st.wrap.querySelectorAll('#twP button').forEach((b) => b.classList.toggle('on', S.sel?.type === 'new' && S.sel.pos === b.dataset.p));
    $('twP').classList.toggle('wait', S.sel?.type !== 'q');
    $('twP').classList.toggle('flip', S.lock > 0);
  };
  const waveBanner = (text, boss) => {
    const el = document.createElement('div');
    el.className = `tw-wavebn${boss ? ' boss' : ''}`; el.textContent = text;
    st.wrap.appendChild(el); setTimeout(() => el.remove(), 1900);
  };
  const msg = (t) => { $('twMsg').innerHTML = t; };
  const ribbon = () => {
    const el = $('twR');
    const q = S.sel?.q;
    el.classList.toggle('ask', S.sel?.type === 'q');
    if (S.sel?.type === 'q' && q) {
      el.innerHTML = `<span>${q.s ? safeHTML(q.s) : `<u>${safeHTML(q.word)}</u> <i class="tw-rhint">(단어 자체의 품사)</i>`}</span>`;
      el.classList.remove('morph'); void el.offsetWidth; el.classList.add('morph');
      return;
    }
    if (S.sel?.type === 'q' && S.lock > 0) { el.innerHTML = '<span class="tw-rhint">🔒 해설을 읽어요… 곧 다음 문장이 나와요</span>'; return; }
    if (S.sel?.type === 'new') { el.innerHTML = `<span class="tw-rhint">⭕ 정답! ${'★'.repeat(S.sel.stars)} ${safeHTML(posTag(S.sel.pos))} 타워를 세울 빈자리(＋)를 누르세요</span>`; return; }
    el.innerHTML = '<span class="tw-rhint">🎲 굴리기 → 주사위를 휙! → 문장 속 밑줄 친 청크의 품사를 맞히면 타워!</span>';
  };
  hud(); ribbon();

  /* 몬스터 */
  const spawn = (boss = false) => {
    const hp0 = 26 + S.wave * 9 + lv * 4;
    const form = nextQ();
    const m = boss ? { boss: true, hp: hp0 * 5, max: hp0 * 5, r: 30 } : { hp: hp0, max: hp0, r: 19, tint: SKIN[Math.floor(Math.random() * SKIN.length)] };
    m.form = form; m.word = form.word; m.d = 0; m.flash = 0; m.hit = 0; m.slow = 0; m.seed = Math.random() * 10;
    m.speed = (boss ? 22 : 29 + S.wave * 1.3 + (lv - 1) * 3) * L.k; // 예전보다 약 20% 느리게
    mons.push(m);
  };
  const killed = (m) => {
    m.dead = true;
    S.kills += 1;
    const gain = (m.boss ? 600 : 40) + S.wave * 5;
    S.score += gain; S.dust += m.boss ? 60 : 8;
    const [x, y] = at(m.d);
    fx('boom'); if (m.boss) st.shake(10);
    st.burst(x, y, { n: m.boss ? 50 : 16, colors: [m.tint || '#B9A2FF', '#fff', '#FFE08A'], speed: 240, grav: 200, size: 4 });
    st.pop(x, y - 20, `${posTag(m.form.pos)} +${gain}`, byName[m.form.pos].light);
    hud();
  };
  const leak = (m) => {
    m.dead = true;
    S.hearts -= m.boss ? 3 : 1; S.castleHit = 0.5;
    fx('crack'); vibrate(120); st.shake(8); st.flash('no');
    st.pop(st.W / 2, L.bot - 70, m.boss ? '💥 보스가 성을 쳤어요! ❤️−3' : '🏰 ❤️−1', '#FF9E9E', true);
    st.pop(st.W / 2, L.bot - 40, `「${m.word}」= ${posTag(m.form.pos)} 몬스터`, '#fff');
    if (S.sel?.target === m) S.sel.target = null;
    hud();
    if (S.hearts <= 0) end(false);
  };

  /* 굴리기 · 놓기 · 합치기 */
  /* 🎲 주사위: 손가락으로 위로 휙 밀어 던지면 날아올랐다가 톡 · 톡 · 톡 튀고 구르다 멈춤 (그동안 몬스터 멈춤) */
  const FACE_ROT = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0] };
  const throwDice = (die) => new Promise((res) => {
    const box = $('twT'); const dw = $('twDw'); const cube = $('twCube'); const sh = $('twSh');
    const W = st.W; const H = st.H; const fy = H * 0.6; const D = 76;
    let x = W / 2; let y = H * 0.5; let vx = 0; let vy = 0; let ax = -20; let ay = 25; let wx = 0; let wy = 0;
    let mode = 'hold'; let squash = 0; let raf = 0; let last = 0; let tAir = 0;
    const samples = [];
    box.hidden = false; box.classList.remove('flying', 'done'); $('twRes').textContent = '';
    cube.style.transition = 'none';
    const paint = () => {
      const sq = 1 + squash * 0.22;
      dw.style.transform = `translate(${x - D / 2}px, ${y - D / 2}px) scale(${sq}, ${2 - sq})`;
      cube.style.transform = `rotateX(${ax}deg) rotateY(${ay}deg)`;
      const above = Math.max(0, fy - y);
      sh.style.opacity = mode === 'hold' ? 0 : Math.max(0.15, 0.55 - above / 600);
      sh.style.transform = `translate(${x - 40}px, ${fy + D / 2 - 8}px) scale(${Math.max(0.4, 1 - above / 500)})`;
    };
    paint();
    const pos = (e) => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    let down = false;
    box.onpointerdown = (e) => {
      if (mode !== 'hold') return;
      down = true; box.setPointerCapture?.(e.pointerId);
      samples.length = 0; samples.push([...pos(e), performance.now()]);
    };
    box.onpointermove = (e) => {
      if (!down || mode !== 'hold') return;
      const [px, py] = pos(e);
      samples.push([px, py, performance.now()]); if (samples.length > 8) samples.shift();
      x = Math.max(D, Math.min(W - D, px)); y = Math.max(H * 0.35, Math.min(H - 120, py)); paint();
    };
    box.onpointerup = () => {
      if (!down || mode !== 'hold') return;
      down = false;
      const now = performance.now();
      const s0 = samples.find((q) => now - q[2] < 120) || samples[0]; const s1 = samples[samples.length - 1];
      const dtv = Math.max(0.016, (s1[2] - s0[2]) / 1000);
      let svx = (s1[0] - s0[0]) / dtv; let svy = (s1[1] - s0[1]) / dtv;
      if (svy > -250) { svx = (Math.random() - 0.5) * 300; svy = -1500; } // 그냥 톡 누르면 알아서 던짐
      launch(Math.max(-500, Math.min(500, svx * 0.5)), Math.max(-2100, Math.min(-1150, svy)));
    };
    const launch = (lvx, lvy) => {
      mode = 'fly'; box.classList.add('flying');
      vx = lvx; vy = lvy;
      wx = (600 + Math.random() * 500) * (Math.random() < 0.5 ? -1 : 1); wy = (700 + Math.random() * 500) * (Math.random() < 0.5 ? -1 : 1);
      fx('whoosh'); last = performance.now(); raf = requestAnimationFrame(step);
    };
    const settle = () => {
      mode = 'done';
      const [fx0, fy0] = FACE_ROT[die];
      const near = (cur, base) => base + 360 * Math.round((cur - base) / 360);
      ax = near(ax, fx0); ay = near(ay, fy0);
      cube.style.transition = 'transform .35s cubic-bezier(.3,1.5,.5,1)';
      paint();
      setTimeout(() => {
        const stars = die <= 2 ? 1 : die <= 4 ? 2 : 3;
        box.classList.add('done'); fx('reveal');
        $('twRes').innerHTML = `🎲 ${die} → <b>${'★'.repeat(stars)}</b> 타워 도전!`;
      }, 380);
      setTimeout(() => { box.hidden = true; box.onpointerdown = box.onpointermove = box.onpointerup = null; res(); }, 1350);
    };
    const step = (now) => {
      const dt = Math.min(0.033, (now - last) / 1000); last = now; tAir += dt;
      vy += 3200 * dt; x += vx * dt; y += vy * dt; ax += wx * dt; ay += wy * dt;
      squash = Math.max(0, squash - dt * 6);
      if (x < D / 2 + 6) { x = D / 2 + 6; vx = Math.abs(vx) * 0.6; }
      if (x > W - D / 2 - 6) { x = W - D / 2 - 6; vx = -Math.abs(vx) * 0.6; }
      if (vy > 0 && y >= fy) {
        y = fy;
        if (vy > 170) { // 톡!
          vy = -vy * 0.42; vx *= 0.72; wx *= 0.55; wy *= 0.55; squash = Math.min(1, vy / -500); fx('bounce'); vibrate(15);
        } else { vy = 0; mode = 'roll'; }
      }
      if (mode === 'roll') { vx *= 0.86; wx *= 0.8; wy *= 0.8; y = fy; if (Math.abs(vx) < 15 || tAir > 3.5) { paint(); settle(); return; } }
      paint();
      raf = requestAnimationFrame(step);
    };
    void raf;
  });
  /* 문제 문장: 가운데에 크게 → 위 리본 자리로 쏙 */
  let zoomTm = 0;
  const qHTML = (q) => (q.s ? safeHTML(q.s) : `<u>${safeHTML(q.word)}</u>`);
  const endZoom = () => { clearTimeout(zoomTm); const z = $('twZ'); z.getAnimations?.().forEach((a) => a.cancel()); z.hidden = true; if (S.zoom) { S.zoom = 0; const el = $('twR'); el.classList.remove('morph'); void el.offsetWidth; el.classList.add('morph'); } };
  const zoomIn = (q) => {
    const z = $('twZ');
    clearTimeout(zoomTm); z.getAnimations?.().forEach((a) => a.cancel());
    z.innerHTML = `<small>${'★'.repeat(S.sel.stars)} 타워 도전!</small><p>${qHTML(q)}</p><em>밑줄 친 청크의 <b>품사</b>는?</em>`;
    z.hidden = false; S.zoom = 1; fx('whoosh');
    z.animate?.([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: 0.7 }, { transform: 'scale(1)', opacity: 1 }], { duration: 380, easing: 'ease-out' });
    zoomTm = setTimeout(() => {
      const a = z.getBoundingClientRect(); const b = $('twR').getBoundingClientRect();
      const dx = b.left + b.width / 2 - (a.left + a.width / 2); const dy = b.top + b.height / 2 - (a.top + a.height / 2);
      const an = z.animate?.([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(${b.width / a.width}, ${b.height / a.height})`, opacity: 0.2 }], { duration: 480, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' });
      if (an) an.onfinish = endZoom; else endZoom();
    }, 1700);
  };
  const ask = () => { // 새 문제 = 길 위에서 성에 가장 가까운, 아직 안 물어본 몬스터의 문장 (없으면 아무 문장)
    const live = mons.filter((m) => !m.dead).sort((a, b) => b.d - a.d);
    const m = live.find((z) => !z.asked) || live[0] || null;
    if (m) m.asked = true;
    S.sel.target = m; S.sel.q = m ? m.form : nextQ(); S.qT = 0;
    msg(`밑줄 친 청크의 <b>품사</b>는? 맞혀야 ${'★'.repeat(S.sel.stars)} 타워를 세울 수 있어요!`);
    ribbon(); hud(); zoomIn(S.sel.q);
  };
  $('twRoll').onclick = async () => {
    if (S.over || S.dust < cost() || busy() || S.lock > 0) return;
    S.dust -= cost(); S.rolls += 1;
    const die = 1 + Math.floor(Math.random() * 6);
    const stars = die <= 2 ? 1 : die <= 4 ? 2 : 3;
    S.sel = { type: 'roll', stars }; hud();
    msg('🎲 지금 주사위를 던질 차례! 위로 휙! (몬스터는 계속 와요)');
    await throwDice(die);
    if (S.over) return;
    S.sel = { type: 'q', stars, q: null };
    ask();
  };
  /* 틀렸을 때: 가운데 해설 (밑줄을 빨간 줄로 그으며) — 5초 동안 몬스터는 계속 옴 */
  const showWhy = (q, mine) => {
    const w = $('twWhy');
    w.innerHTML = `<h4>❌ <s>${safeHTML(mine)}</s> → 정답은 <b class="ck-${byName[q.pos].code}">${safeHTML(posTag(q.pos))}</b></h4>
      <p class="s">${qHTML(q)}</p><p class="x">💡 ${safeHTML(q.x || WHY[q.pos])}</p>
      <div class="cd">🔒 <i>${LOCK}</i>초 동안 쉬어요 — 몬스터는 계속 와요!</div>`;
    w.hidden = false; w.classList.remove('in'); void w.offsetWidth; w.classList.add('in');
  };
  const lockTick = () => { // 뒤집힌 버튼 · 해설 상자에 남은 초
    st.wrap.querySelectorAll('#twP .k i').forEach((e) => { e.textContent = S.lock > 0 ? Math.ceil(S.lock) : ''; });
    const c = st.wrap.querySelector('#twWhy .cd i'); if (c) c.textContent = Math.ceil(S.lock);
  };
  st.wrap.querySelectorAll('#twP button').forEach((b) => {
    b.onclick = () => {
      if (S.over) return;
      if (S.lock > 0) { fx('no'); return; }
      if (S.sel?.type !== 'q' || !S.sel.q) { msg(S.sel?.type === 'new' ? '타워를 세울 빈자리(＋)를 누르세요' : '먼저 🎲 굴리기!'); return; }
      const q = S.sel.q; const p = b.dataset.p;
      S.total += 1;
      const r = b.getBoundingClientRect(); const cr = st.canvas.getBoundingClientRect();
      const x = r.left - cr.left + r.width / 2; const y = r.top - cr.top;
      endZoom();
      if (p === q.pos) {
        S.correct += 1; S.combo += 1; S.best = Math.max(S.best, S.combo);
        comboCallout(S.combo);
        const gain = 50 + Math.max(0, Math.round((8 - S.qT) * 10));
        S.score += gain;
        fx('ok'); st.burst(x, y, { n: 18, colors: [byName[p].light, '#fff', '#FFE08A'], speed: 220, grav: 260 });
        st.pop(x, y - 10, `정답! +${gain}`, '#7CF0A8', true);
        S.sel = { type: 'new', stars: S.sel.stars, pos: p };
        msg(`⭕ ${safeHTML(q.x || WHY[p])}<br>${'★'.repeat(S.sel.stars)} ${posTag(p)} 타워를 세울 빈자리(＋)를 누르세요`);
      } else {
        S.combo = 0;
        fx('no'); vibrate(120); st.shake(5);
        S.wrongs.push({ q: q.s || `<b>${safeHTML(q.word)}</b>`, mine: p, answer: q.pos, x: q.x || WHY[q.pos], options: towers.slice() });
        S.lock = LOCK; if (S.sel.target) S.sel.target.asked = false; S.sel.q = null; S.sel.target = null;
        showWhy(q, p); lockTick();
        msg(`❌ 틀렸어요! 🔒 ${LOCK}초 동안 아무것도 못 해요 — 가운데 해설을 읽어요`);
      }
      ribbon(); hud();
    };
  });
  const tapSlot = (i) => {
    const t = slots[i];
    if (S.sel?.type === 'new') {
      if (t) { msg('빈자리(＋)에 놓아요'); return; }
      if (!S.sel.pos) { msg('먼저 아래에서 <b>품사</b>를 골라요'); fx('no'); return; }
      slots[i] = { pos: S.sel.pos, stars: S.sel.stars, cd: 0, pop: 0.3, ring: 1.6 };
      fx('land'); st.burst(L.slots[i][0], L.slots[i][1], { n: 12, colors: [byName[S.sel.pos].light, '#fff'], speed: 160, grav: 200 });
      S.sel = null; msg('좋아요! 🎲 또 굴려요. 등급(★)이 같은 타워 두 개를 차례로 누르면 합쳐져요'); ribbon(); hud(); return;
    }
    if (busy()) { if (S.sel?.type === 'q') msg('먼저 위 문장의 <b>품사</b>를 맞혀요!'); return; }
    if (!t) { if (S.sel?.type === 'tower') { S.sel = null; } return; }
    if (S.sel?.type === 'tower') {
      const j = S.sel.i;
      const a = slots[j];
      if (j === i) { S.sel = null; msg('선택 취소'); return; }
      if (a && a.pos === t.pos && a.stars === t.stars && t.stars < 5) {
        slots[j] = null; t.stars += 1; t.pop = 0.4; t.ring = 1.6; S.sel = null;
        fx('perfect'); st.burst(L.slots[i][0], L.slots[i][1], { n: 24, colors: [byName[t.pos].light, '#FFE08A', '#fff'], speed: 220, grav: 160 });
        st.pop(L.slots[i][0], L.slots[i][1] - 30, `합체! ${'★'.repeat(t.stars)}`, '#FFE08A', true);
        msg(`${posTag(t.pos)} 타워가 ${'★'.repeat(t.stars)}로 강해졌어요!`);
        return;
      }
      S.sel = { type: 'tower', i }; fx('tap');
      msg(a && a.pos === t.pos ? '등급(★)이 같아야 합쳐져요' : '품사와 등급(★)이 같은 타워끼리만 합쳐져요'); return;
    }
    S.sel = { type: 'tower', i }; fx('tap');
    msg(`${posTag(t.pos)} ${'★'.repeat(t.stars)} — 합칠 같은 품사 · 같은 등급 타워를 누르세요`);
  };

  st.canvas.addEventListener('pointerdown', (e) => {
    if (S.over || st.paused || S.ready) return;
    if (S.lock > 0) { fx('no'); return; } // 틀린 뒤 5초: 아무것도 못 함
    const r = st.canvas.getBoundingClientRect();
    const x = e.clientX - r.left; const y = e.clientY - r.top;
    const k = L.slots.findIndex(([sx, sy]) => Math.hypot(sx - x, sy - y) < 30 * L.k);
    if (k >= 0) { tapSlot(k); hud(); return; }
    if (S.sel?.type === 'tower') { S.sel = null; msg('선택 취소'); }
  });
  $('twX').onclick = () => { S.speed = S.speed === 1 ? 2 : 1; $('twX').textContent = S.speed === 1 ? '▶ 1배' : '▶▶ 2배'; fx('tap'); };

  let finish; const done = new Promise((r) => { finish = r; });
  st.onQuit = () => { st.destroy(); finish('hub'); };
  st.onRestart = () => { st.destroy(); finish('again'); };
  const t0 = { v: 0 };
  const end = async (win) => {
    if (S.over) return;
    S.over = true; st.noPause = true;
    if (win) { S.score += 500 + S.hearts * 100; fx('win'); st.pop(st.W / 2, st.H * 0.4, '🏰 성을 지켰다!', '#FFE08A', true); for (let k = 0; k < 6; k++) setTimeout(() => st.burst(st.W * Math.random(), st.H * 0.3 * Math.random() + 60, { n: 24, colors: ['#FFE08A', '#fff', '#B9A2FF'], speed: 260, grav: 120 }), k * 200); }
    else { fx('timeup'); st.pop(st.W / 2, st.H * 0.4, '성이 무너졌어요…', '#FF9E9E', true); }
    await new Promise((r) => setTimeout(r, 1800));
    const acc = S.total ? S.correct / S.total : 0;
    const res = await showResult({
      game: ID, level: lv, score: S.score, correct: S.correct, total: S.total, bestCombo: S.best, seconds: Math.round(st.t - t0.v),
      cleared: win, ratio: win ? acc * 0.6 + (S.hearts / maxHearts) * 0.4 : acc * (S.wave / WAVES),
      headline: win ? '성을 지켰다! 🏰' : `웨이브 ${S.wave}에서 멈췄어요`,
      lines: [`📝 문장 ${S.correct}/${S.total} 맞힘 · 👾 물리친 몬스터 ${S.kills} · 🏰 남은 하트 ${Math.max(0, S.hearts)}개`],
      wrongs: S.wrongs,
    });
    st.destroy(); finish(res);
  };

  /* 갱신 */
  const update = (dt0) => {
    if (S.over || S.ready) return;
    const dt = dt0 * S.speed;
    if (S.zoom) return; // 문장이 가운데 크게 나와 있는 잠깐만 멈춤 (주사위 던지는 동안은 몬스터가 계속 온다!)
    if (S.lock > 0) { const before = Math.ceil(S.lock); S.lock = Math.max(0, S.lock - dt0); if (Math.ceil(S.lock) !== before) { lockTick(); if (!S.lock) { fx('tap'); $('twWhy').hidden = true; hud(); if (S.sel?.type === 'q') ask(); } } }
    if (S.sel?.type === 'q') S.qT += dt0;
    // 웨이브
    if (S.spawnLeft > 0) {
      S.spawnT -= dt;
      if (S.spawnT <= 0) { S.spawnLeft -= 1; S.spawnT = Math.max(0.9, 1.5 - S.wave * 0.06); spawn(S.wave === WAVES && S.spawnLeft === 0); }
    } else if (S.wave < WAVES) {
      S.waveT -= dt;
      if (S.waveT <= 0) {
        S.wave += 1;
        S.spawnLeft = S.wave === WAVES ? 4 : Math.min(10, 3 + S.wave);
        S.spawnT = 0; S.waveT = 3.5;
        if (S.wave > 1) { S.dust += 25; S.score += 100; }
        fx('mission');
        waveBanner(S.wave === WAVES ? '⚠️ 보스 등장! ⚠️' : `🌊 웨이브 ${S.wave} / ${WAVES}`, S.wave === WAVES);
        if (S.wave === WAVES) { st.shake(10); st.flash?.('no'); }
        hud();
      }
    } else if (!mons.some((m) => !m.dead)) { end(true); return; }
    // 몬스터 이동 · 변신
    mons.forEach((m) => {
      if (m.dead) return;
      m.d += m.speed * dt * (m.slow > 0 ? 0.5 : 1);
      m.flash = Math.max(0, m.flash - dt); m.hit = Math.max(0, m.hit - dt); m.slow = Math.max(0, m.slow - dt);
      if (m.d >= L.len) leak(m);
    });
    // 타워 공격
    slots.forEach((t, i) => {
      if (!t) return;
      t.cd -= dt; t.pop = Math.max(0, t.pop - dt); t.fire = Math.max(0, (t.fire || 0) - dt); t.ring = Math.max(0, (t.ring || 0) - dt0);
      if (t.cd > 0) return;
      const [tx, ty] = L.slots[i];
      const tgt = mons.filter((m) => !m.dead && m.form.pos === t.pos).map((m) => ({ m, p: at(m.d) })).filter((o) => Math.hypot(o.p[0] - tx, o.p[1] - ty) < L.range).sort((a, b) => b.m.d - a.m.d)[0];
      if (!tgt) return;
      const K = KIND[t.pos] || {};
      t.cd = 0.9 / (1 + 0.12 * t.stars) / (K.rate || 1);
      t.fire = 0.16; t.ang = Math.atan2(tgt.p[1] - ty, tgt.p[0] - tx);
      shots.push({ x: tx, y: ty - 6 * L.k, m: tgt.m, pos: t.pos, dmg: DMG[t.stars] * (K.dmg || 1), t: 0, k: K, sp: K.rate > 1.3 ? 5.5 : 4 });
    });
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.t += dt * (s.sp || 4);
      if (s.t >= 1) {
        shots.splice(i, 1);
        if (s.m.dead) continue;
        const [hx, hy] = at(s.m.d);
        const hit = (m, d) => { m.hp -= d; m.hit = 0.12; nums.push({ x: at(m.d)[0], y: at(m.d)[1] - m.r * L.k - 4, v: Math.round(d), t: 0, c: byName[s.pos].light }); if (m.hp <= 0) killed(m); };
        hit(s.m, s.dmg);
        sparks.push({ x: hx, y: hy, t: 0, c: byName[s.pos].light, big: !!s.k?.splash });
        if (s.k?.slow) s.m.slow = 1.4;
        const near = (r0) => mons.filter((m) => !m.dead && m !== s.m && m.form.pos === s.pos && Math.hypot(at(m.d)[0] - hx, at(m.d)[1] - hy) < r0);
        if (s.k?.splash) near(56 * L.k).forEach((m) => hit(m, s.dmg * 0.5));
        if (s.k?.chain && !s.chained) { const n2 = near(130 * L.k).sort((a, b) => b.d - a.d)[0]; if (n2) { bolts.push({ a: [hx, hy], m: n2, t: 0 }); hit(n2, s.dmg * 0.6); } }
      }
    }
    for (let i = mons.length - 1; i >= 0; i--) if (mons[i].dead) mons.splice(i, 1);
    [nums, sparks, bolts].forEach((arr) => { for (let i = arr.length - 1; i >= 0; i--) { arr[i].t += dt0; if (arr[i].t > 0.6) arr.splice(i, 1); } });
    if (S.castleHit) S.castleHit = Math.max(0, S.castleHit - dt0);
  };

  /* 그리기 */
  const HOUSE = [['#FFF1DA', '#E8607A'], ['#FAD4DF', '#8B6FD6'], ['#D7F0E3', '#E8A04F'], ['#E3DCFA', '#6F8FE8'], ['#FFE6C4', '#5FAE8A']];
  const tri = (g, x1, y1, x2, y2, x3, y3) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineTo(x3, y3); g.closePath(); };
  const drawDeco = (g, d, t) => {
    const { x, y, s } = d;
    g.lineWidth = 2; g.strokeStyle = '#132033';
    if (d.type === 'house') {
      const [wall, roof] = HOUSE[Math.floor(d.c * HOUSE.length)];
      const w = s * 1.7; const h = s * 1.05;
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x, y + h * 0.55, w * 0.62, s * 0.25, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = wall; g.fillRect(x - w / 2, y - h * 0.45, w, h); g.strokeRect(x - w / 2, y - h * 0.45, w, h);
      g.fillStyle = '#8A5A44'; g.fillRect(x + w * 0.18, y - h * 1.05, s * 0.28, s * 0.5); // 굴뚝
      for (let q = 0; q < 3; q++) { const k = ((t * 0.4 + q / 3 + d.ph) % 1); g.fillStyle = `rgba(220,220,235,${0.28 * (1 - k)})`; g.beginPath(); g.arc(x + w * 0.18 + s * 0.14 + Math.sin(k * 6 + d.ph) * 3, y - h * 1.05 - k * s * 1.6, s * (0.16 + k * 0.22), 0, Math.PI * 2); g.fill(); }
      g.fillStyle = roof; tri(g, x - w / 2 - 3, y - h * 0.45, x, y - h * 0.45 - s * 0.95, x + w / 2 + 3, y - h * 0.45); g.fill(); g.stroke();
      g.fillStyle = '#7A4A30'; g.fillRect(x - s * 0.2, y + h * 0.1, s * 0.4, h * 0.45); // 문
      const glow = 0.75 + Math.sin(t * 1.5 + d.ph) * 0.15;
      g.fillStyle = `rgba(255,214,100,${glow})`; g.fillRect(x - w * 0.38, y - h * 0.25, s * 0.42, s * 0.38); g.fillRect(x + w * 0.38 - s * 0.42, y - h * 0.25, s * 0.42, s * 0.38);
      g.fillStyle = 'rgba(255,214,100,.12)'; g.beginPath(); g.arc(x, y, s * 1.4, 0, Math.PI * 2); g.fill();
    } else if (d.type === 'tree') {
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x, y + s * 0.9, s * 0.8, s * 0.22, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#6B4A30'; g.fillRect(x - s * 0.14, y + s * 0.1, s * 0.28, s * 0.8);
      const sway = Math.sin(t * 1.2 + d.ph) * s * 0.05;
      g.fillStyle = d.c < 0.5 ? '#2E7D5B' : '#357A4A';
      g.beginPath(); g.arc(x + sway, y - s * 0.2, s * 0.75, 0, Math.PI * 2); g.arc(x - s * 0.45 + sway, y + s * 0.1, s * 0.5, 0, Math.PI * 2); g.arc(x + s * 0.45 + sway, y + s * 0.1, s * 0.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(160,230,170,.35)'; g.beginPath(); g.arc(x - s * 0.2 + sway, y - s * 0.45, s * 0.28, 0, Math.PI * 2); g.fill();
      if (d.c > 0.8) { g.fillStyle = '#FF7B7B'; [[-0.3, -0.1], [0.25, 0.05], [0, -0.55]].forEach(([ox, oy]) => { g.beginPath(); g.arc(x + ox * s + sway, y + oy * s, s * 0.11, 0, Math.PI * 2); g.fill(); }); }
    } else if (d.type === 'bush') {
      g.fillStyle = '#2F6B4C'; g.beginPath(); g.ellipse(x, y, s * 1.2, s * 0.75, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(160,230,170,.3)'; g.beginPath(); g.ellipse(x - s * 0.3, y - s * 0.25, s * 0.45, s * 0.25, 0, 0, Math.PI * 2); g.fill();
    } else if (d.type === 'flower') {
      const col = ['#FF9EC4', '#FFE08A', '#B9A2FF', '#fff'][Math.floor(d.c * 4)];
      [[0, 0], [s * 1.1, s * 0.5], [-s * 0.9, s * 0.7]].forEach(([ox, oy]) => { g.fillStyle = '#3F8A5C'; g.fillRect(x + ox - 0.5, y + oy, 1.5, s * 0.8); g.fillStyle = col; g.beginPath(); g.arc(x + ox, y + oy, s * 0.42, 0, Math.PI * 2); g.fill(); });
    } else if (d.type === 'lamp') {
      const fl = 0.55 + Math.sin(t * 3 + d.ph) * 0.1;
      const lg = g.createRadialGradient(x, y - s * 1.6, 0, x, y - s * 1.6, s * 2.4);
      lg.addColorStop(0, `rgba(255,220,120,${fl * 0.55})`); lg.addColorStop(1, 'rgba(255,220,120,0)');
      g.fillStyle = lg; g.beginPath(); g.arc(x, y - s * 1.6, s * 2.4, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#5A4A3A'; g.fillRect(x - 1.5, y - s * 1.5, 3, s * 2); g.fillRect(x - s * 0.5, y + s * 0.4, s, 2);
      g.fillStyle = `rgba(255,226,140,${fl + 0.35})`; g.beginPath(); g.arc(x, y - s * 1.6, s * 0.5, 0, Math.PI * 2); g.fill();
    }
  };
  const drawCastle = (g, cx, by, t) => {
    const k = L.k; const X = (v) => cx + v * k; const Y = (v) => by + v * k;
    const box = (x, y, w, h, fill) => { g.fillStyle = fill; g.fillRect(X(x), Y(y), w * k, h * k); g.strokeRect(X(x), Y(y), w * k, h * k); };
    const cone = (x, y, w, h, fill) => { g.fillStyle = fill; tri(g, X(x - 3), Y(y), X(x + w / 2), Y(y - h), X(x + w + 3), Y(y)); g.fill(); g.stroke(); };
    const flag = (x, y, col, ph) => { g.beginPath(); g.moveTo(X(x), Y(y)); g.lineTo(X(x), Y(y - 16)); g.stroke(); const wv = Math.sin(t * 5 + ph) * 2 * k; g.fillStyle = col; g.beginPath(); g.moveTo(X(x), Y(y - 16)); g.quadraticCurveTo(X(x + 7), Y(y - 15) + wv, X(x + 13), Y(y - 12) + wv); g.lineTo(X(x), Y(y - 8)); g.closePath(); g.fill(); g.stroke(); };
    const win = (x, y, w, h) => { g.fillStyle = `rgba(255,214,100,${0.85 + Math.sin(t * 2 + x) * 0.1})`; g.beginPath(); g.moveTo(X(x), Y(y + h)); g.lineTo(X(x), Y(y + w / 2)); g.arc(X(x + w / 2), Y(y + w / 2), (w / 2) * k, Math.PI, 0); g.lineTo(X(x + w), Y(y + h)); g.closePath(); g.fill(); g.stroke(); };
    g.lineWidth = 2.5; g.strokeStyle = '#2A1B4A'; g.lineJoin = 'round';
    g.fillStyle = 'rgba(255,224,138,.12)'; g.beginPath(); g.ellipse(cx, Y(-40), 110 * k, 70 * k, 0, 0, Math.PI * 2); g.fill(); // 은은한 빛
    g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(cx, Y(2), 80 * k, 9 * k, 0, 0, Math.PI * 2); g.fill();
    // 가운데 큰 탑
    box(-18, -98, 36, 60, '#FBD3E0'); cone(-18, -98, 36, 34, '#8B6FD6'); flag(0, -132, '#FFD84D', 0); win(-6, -88, 12, 16);
    // 양쪽 탑
    [[-66, '#E8607A', 1], [42, '#E8607A', 2]].forEach(([ox, rc, ph]) => { box(ox, -76, 24, 76, '#FFF1DA'); cone(ox, -76, 24, 30, rc); flag(ox + 12, -106, '#7CC4FF', ph); win(ox + 6, -60, 12, 15); });
    // 성벽 + 톱니
    box(-42, -48, 84, 48, '#FFF1DA');
    for (let i = 0; i < 5; i++) box(-42 + i * 18.5, -56, 10, 8, '#FFF1DA');
    // 하트 문장 · 문
    g.fillStyle = '#FF6B8B'; const hx = X(0); const hy = Y(-37); const hs = 6 * k * (1 + Math.max(0, Math.sin(t * 3)) * 0.12);
    g.beginPath(); g.moveTo(hx, hy + hs); g.bezierCurveTo(hx - hs * 1.6, hy - hs * 0.2, hx - hs * 0.6, hy - hs * 1.4, hx, hy - hs * 0.4); g.bezierCurveTo(hx + hs * 0.6, hy - hs * 1.4, hx + hs * 1.6, hy - hs * 0.2, hx, hy + hs); g.fill(); g.stroke();
    g.fillStyle = '#6B4630'; g.beginPath(); g.moveTo(X(-13), Y(0)); g.lineTo(X(-13), Y(-14)); g.arc(cx, Y(-14), 13 * k, Math.PI, 0); g.lineTo(X(13), Y(0)); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#C9A84C'; g.lineWidth = 1.5; for (let i = -8; i <= 8; i += 5.3) { g.beginPath(); g.moveTo(X(i), Y(0)); g.lineTo(X(i), Y(-20 - Math.cos(i / 9) * 4)); g.stroke(); }
    g.strokeStyle = '#2A1B4A'; g.lineWidth = 2.5;
    // 금이 감 (하트가 반 이하)
    if (S.hearts <= maxHearts / 2) { g.strokeStyle = '#6A5A7A'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(-30), Y(-44)); g.lineTo(X(-24), Y(-32)); g.lineTo(X(-29), Y(-22)); g.moveTo(X(28), Y(-46)); g.lineTo(X(22), Y(-36)); g.stroke(); g.strokeStyle = '#2A1B4A'; g.lineWidth = 2.5; }
    // 꽃밭
    [-56, -36, 32, 52].forEach((ox, i) => { g.fillStyle = '#2F6B4C'; g.beginPath(); g.ellipse(X(ox), Y(-1), 9 * k, 5 * k, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = ['#FF9EC4', '#FFE08A', '#B9A2FF', '#FF9EC4'][i]; g.beginPath(); g.arc(X(ox - 3), Y(-4), 2.2 * k, 0, Math.PI * 2); g.arc(X(ox + 4), Y(-3), 2.2 * k, 0, Math.PI * 2); g.fill(); });
  };
  const symOf = (pos) => ({ N: '○', V: '□', A: '( )', D: '< >', C: '△' })[byName[pos].code];
  const draw = (g, dt, t) => {
    const { W, H } = st;
    // 땅 (밤의 풀밭)
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#16283F'); gr.addColorStop(0.5, '#1D3A4A'); gr.addColorStop(1, '#253C5E');
    g.fillStyle = gr; g.fillRect(-20, -20, W + 40, H + 40);
    for (let k = 0; k < 60; k++) { const x = (k * 97.3) % W; const y = L.top + ((k * 53.7) % L.h); g.fillStyle = 'rgba(120,200,150,.13)'; g.fillRect(x, y, 3, 2); g.fillRect(x + 4, y - 2, 2, 3); }
    // 길 (흙길 + 자갈)
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); L.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.strokeStyle = '#3B2E1E'; g.lineWidth = 44 * L.k; g.stroke();
    g.strokeStyle = '#B99A6B'; g.lineWidth = 36 * L.k; g.stroke();
    g.strokeStyle = '#CDB083'; g.lineWidth = 22 * L.k; g.stroke();
    g.strokeStyle = 'rgba(90,60,30,.35)'; g.lineWidth = 3; g.setLineDash([3, 14]); g.lineDashOffset = -t * 14; g.stroke(); g.setLineDash([]);
    // 마을 장식
    L.deco.forEach((d) => drawDeco(g, d, t));
    // 우리 성
    const [cx, cy] = L.pts[L.pts.length - 1];
    drawCastle(g, cx, Math.min(cy, L.bot + 6), t);
    // 자리 · 타워
    L.slots.forEach(([x, y], i) => {
      const tw = slots[i];
      const sel = S.sel?.type === 'tower' && S.sel.i === i;
      if (!tw) {
        g.strokeStyle = S.sel?.type === 'new' && S.sel.pos ? `rgba(255,224,138,${0.6 + Math.sin(t * 6) * 0.3})` : 'rgba(255,255,255,.35)';
        g.lineWidth = 3; g.setLineDash([5, 5]); g.beginPath(); g.arc(x, y, 22 * L.k, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
        g.fillStyle = 'rgba(255,255,255,.4)'; g.font = `${20 * L.k}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('+', x, y + 1);
        return;
      }
      const p = byName[tw.pos];
      if (sel) { g.fillStyle = 'rgba(255,224,138,.12)'; g.beginPath(); g.arc(x, y, L.range, 0, Math.PI * 2); g.fill(); }
      if (tw.ring) { const a = Math.min(1, tw.ring); g.strokeStyle = `rgba(255,224,138,${a * 0.7})`; g.lineWidth = 2; g.setLineDash([6, 6]); g.beginPath(); g.arc(x, y, L.range, 0, Math.PI * 2); g.stroke(); g.setLineDash([]); g.fillStyle = `rgba(255,224,138,${a * 0.06})`; g.fill(); }
      const s = (1 + tw.pop) * L.k; const rec = (tw.fire || 0) * 18;
      // 별 3개 이상: 빙글 도는 빛
      if (tw.stars >= 3) { for (let q = 0; q < tw.stars; q++) { const a = t * 2 + (q / tw.stars) * Math.PI * 2; g.fillStyle = '#FFE08A'; g.beginPath(); g.arc(x + Math.cos(a) * 30 * s, y - 4 * s + Math.sin(a) * 12 * s, 2.6 * s, 0, Math.PI * 2); g.fill(); } }
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x, y + 20 * s, 24 * s, 7 * s, 0, 0, Math.PI * 2); g.fill();
      // 돌 받침
      g.fillStyle = '#7A6E8E'; g.strokeStyle = '#2A1B4A'; g.lineWidth = 2.5;
      roundRect(g, x - 24 * s, y + 6 * s, 48 * s, 14 * s, 6 * s); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x - 20 * s, y + 9 * s, 40 * s, 3 * s);
      // 몸통 (쏠 때 살짝 튕김)
      g.save(); g.translate(x, y - rec * 0.3); g.scale(1 + rec * 0.012, 1 - rec * 0.012);
      g.fillStyle = p.color; g.strokeStyle = sel ? '#FFE08A' : '#fff'; g.lineWidth = sel ? 5 : 3;
      roundRect(g, -20 * s, -26 * s, 40 * s, 36 * s, 10 * s); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.22)'; roundRect(g, -16 * s, -23 * s, 14 * s, 6 * s, 3 * s); g.fill();
      // 지붕 톱니
      g.fillStyle = p.color; g.strokeStyle = sel ? '#FFE08A' : '#fff'; g.lineWidth = 2;
      [-16, -4, 8].forEach((ox) => { roundRect(g, ox * s, -33 * s, 8 * s, 8 * s, 2 * s); g.fill(); g.stroke(); });
      if (tw.fire) { g.fillStyle = `rgba(255,255,255,${tw.fire * 4})`; g.beginPath(); g.arc(Math.cos(tw.ang) * 24 * s, -8 * s + Math.sin(tw.ang) * 24 * s, 7 * s, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#fff'; g.font = `${(p.code === 'A' || p.code === 'D' ? 16 : 21) * s}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(symOf(tw.pos), 0, -10 * s);
      g.restore();
      g.font = `${10 * s}px sans-serif`; g.fillStyle = '#FFE08A'; g.fillText('★'.repeat(tw.stars), x, y + 13 * s);
    });
    // 총알
    shots.forEach((s) => {
      if (s.m.dead) return;
      const [mx, my] = at(s.m.d);
      const x = s.x + (mx - s.x) * s.t; const y = s.y + (my - s.y) * s.t;
      const c = byName[s.pos].light; const tb = Math.max(0, s.t - 0.25);
      const x2 = s.x + (mx - s.x) * tb; const y2 = s.y + (my - s.y) * tb;
      const lg = g.createLinearGradient(x2, y2, x, y); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(1, c);
      g.strokeStyle = lg; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x2, y2); g.lineTo(x, y); g.stroke();
      g.fillStyle = c; g.beginPath(); g.arc(x, y, s.k?.splash ? 8 : 6, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
    });
    // 몬스터
    mons.forEach((m) => {
      if (m.dead) return;
      const [x, y0] = at(m.d);
      const r = m.r * L.k * (m.boss ? 1 + Math.sin(t * 3) * 0.03 : 1); const y = y0 - Math.abs(Math.sin(t * (m.slow > 0 ? 5 : 10) + m.seed)) * 3;
      g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x, y0 + r * 0.95, r * 0.9, r * 0.25, 0, 0, Math.PI * 2); g.fill();
      const step = Math.sin(t * (m.slow > 0 ? 5 : 10) + m.seed);
      g.fillStyle = '#2A1B4A'; [-1, 1].forEach((sd) => { g.beginPath(); g.ellipse(x + sd * r * 0.45, y0 + r * 0.92 - Math.max(0, step * sd) * 4, r * 0.24, r * 0.14, 0, 0, Math.PI * 2); g.fill(); });
      if (m.slow > 0) { g.strokeStyle = 'rgba(160,220,255,.8)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y0 + r * 0.9, r * 1.1, r * 0.35, 0, 0, Math.PI * 2); g.stroke(); }
      g.fillStyle = m.hit > 0 ? '#fff' : m.slow > 0 ? '#A9D8F5' : m.boss ? '#5E3C8F' : m.tint;
      g.strokeStyle = '#1B1240'; g.lineWidth = 3;
      g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.lineTo(x + r, y + r * 0.7);
      for (let k = 0; k < 4; k++) g.lineTo(x + r - (k + 0.5) * (r / 2), y + r * (k % 2 ? 0.7 : 0.95));
      g.lineTo(x - r, y + r * 0.7); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#fff'; [-0.35, 0.35].forEach((o) => { g.beginPath(); g.arc(x + o * r, y - r * 0.15, r * 0.24, 0, Math.PI * 2); g.fill(); });
      g.fillStyle = '#1B1240'; [-0.35, 0.35].forEach((o) => { g.beginPath(); g.arc(x + o * r + 1.5, y - r * 0.12, r * 0.11, 0, Math.PI * 2); g.fill(); });
      if (m.boss) { g.fillStyle = '#FFD84D'; g.beginPath(); g.moveTo(x - r * 0.5, y - r * 0.85); g.lineTo(x - r * 0.3, y - r * 1.25); g.lineTo(x, y - r * 0.95); g.lineTo(x + r * 0.3, y - r * 1.25); g.lineTo(x + r * 0.5, y - r * 0.85); g.closePath(); g.fill(); g.stroke(); }
      // 단어 꼬리표 (지금 문제로 나온 몬스터는 노란색 + ❓)
      const isQ = S.sel?.type === 'q' && S.sel.target === m;
      const label = isQ ? `❓ ${m.word}` : m.word;
      const fs = (label.length > 14 ? 12 : label.length > 9 ? 13.5 : 15) * L.k;
      g.font = `${fs}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const w = g.measureText(label).width + 14;
      const ly = y - r - 14 * L.k - (m.boss ? 10 : 0);
      const lx = Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, x)); // 화면 밖으로 안 나가게
      g.fillStyle = isQ ? '#FFE08A' : '#fff'; roundRect(g, lx - w / 2, ly - 11 * L.k, w, 22 * L.k, 8); g.fill();
      g.strokeStyle = isQ ? '#C9A84C' : '#1B1240'; g.lineWidth = isQ ? 3 : 2; g.stroke();
      g.fillStyle = '#1B1240'; g.fillText(label, lx, ly + 1);
      // 체력
      const hw = r * 1.8;
      g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x - hw / 2, y + r + 4, hw, 5);
      g.fillStyle = '#7CF0A8'; g.fillRect(x - hw / 2, y + r + 4, hw * Math.max(0, m.hp / m.max), 5);
    });
    // 맞은 자리 반짝 · 형용사 펑
    sparks.forEach((p) => { const a = 1 - p.t / 0.6; g.strokeStyle = p.c; g.globalAlpha = a; g.lineWidth = 3; g.beginPath(); g.arc(p.x, p.y, (p.big ? 14 : 6) + p.t * (p.big ? 90 : 40), 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; });
    // 접속사 번개 연결
    bolts.forEach((b) => { if (b.m.dead && b.t > 0.2) return; const [bx, by] = at(b.m.d); const a = 1 - b.t / 0.6; g.strokeStyle = `rgba(160,255,190,${a})`; g.lineWidth = 3; g.beginPath(); g.moveTo(b.a[0], b.a[1]); for (let q = 1; q < 6; q++) { const k = q / 6; g.lineTo(b.a[0] + (bx - b.a[0]) * k + (Math.random() - 0.5) * 12, b.a[1] + (by - b.a[1]) * k + (Math.random() - 0.5) * 12); } g.lineTo(bx, by); g.stroke(); });
    // 데미지 숫자
    nums.forEach((n) => { const a = 1 - n.t / 0.6; g.globalAlpha = a; g.font = `${13 * L.k}px Jua, sans-serif`; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = '#1B1240'; g.strokeText(n.v, n.x, n.y - n.t * 30); g.fillStyle = n.c; g.fillText(n.v, n.x, n.y - n.t * 30); g.globalAlpha = 1; });
    // 반딧불
    flies.forEach((f) => { const x = (f.x * W + Math.sin(t * 0.7 + f.ph) * 20 + W) % W; const y = L.top + f.y * L.h + Math.cos(t * 0.9 + f.ph) * 14; g.fillStyle = `rgba(255,240,150,${0.35 + 0.35 * Math.sin(t * 3 + f.ph)})`; g.beginPath(); g.arc(x, y, 2.2, 0, Math.PI * 2); g.fill(); });
    // 성이 맞으면 빨갛게
    if (S.castleHit) { g.fillStyle = `rgba(255,60,60,${S.castleHit * 0.5})`; g.beginPath(); g.ellipse(cx, Math.min(cy, L.bot + 6) - 50 * L.k, 90 * L.k, 70 * L.k, 0, 0, Math.PI * 2); g.fill(); }
    st.drawFx(dt);
  };

  st.loop(update, draw);
  if (import.meta.env.DEV) window.__tower = { S, mons, slots, L, at, st, tapSlot, byPos };
  await countdown(st.play);
  S.ready = false; st.noPause = false; t0.v = st.t;
  return done;
}
