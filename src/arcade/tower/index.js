// 🎲 ③ 품사 타워 디펜스 — 자리가 품사를 정한다. 몬스터 몸에는 단어만, 문장 리본을 보고 맞는 품사 타워를 놓는다
// 내용: data/arcade/tower.json (+ from) · waves · castleHearts · towers(쓸 품사)
import { loadGame } from '../common/data.js';
import { createStage, showIntro, countdown, fx, vibrate, roundRect } from '../common/stage.js';
import { byName, posTag } from '../common/pos.js';
import { forLevel, safeHTML } from '../common/bank.js';
import { toast } from '../common/toast.js';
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

export async function play({ root, profile }) {
  const lv = profile.level || 2;
  const { lists, settings } = await loadGame(ID);
  const WAVES = settings.waves || 10;
  const maxHearts = settings.castleHearts || 10;
  let towers = (settings.towers || ['명사', '동사', '형용사', '부사', '접속사']).slice();
  if (lv === 1) towers = towers.filter((p) => p !== '접속사');
  const pool = forLevel(lists.monsters.map((m) => ({ ...m, forms: m.forms.filter((f) => towers.includes(f.pos)) })).filter((m) => m.forms.length), lv, 30);
  const sentenced = pool.filter((m) => m.forms[0].s);
  const bossPool = sentenced.length >= 3 ? sentenced : pool;

  const go = await showIntro(root, {
    game: ID, level: lv, spirit: 'buby',
    say: '몬스터 몸엔 단어뿐! 문장 속 자리를 보고 품사를 맞혀!',
    rules: [
      '🎲 굴리기로 타워 등급(★)을 뽑고 → 품사를 골라 → 빈자리에 놓아요.',
      '명사 타워는 명사 몬스터만 공격해요. 위 리본의 문장을 보고 품사를 정하세요. (같은 단어도 문장에 따라 변신!)',
      '같은 품사 · 같은 등급 타워를 차례로 누르면 합쳐져 강해져요. 몬스터를 누르면 퀴즈로 약하게 만들 수 있어요.',
    ],
    extra: `웨이브 ${WAVES}개 · 성 하트 ${maxHearts}개 · 마지막은 단어 3개를 짊어진 보스!`,
  });
  if (!go) return 'hub';

  const st = createStage(root, {
    theme: ID, track: 'arcHub',
    hud: '<span class="tw-wave" id="twW"></span><span class="tw-heart" id="twH"></span><span class="tw-dust" id="twD"></span><button class="tw-spd" id="twX">▶ 1배</button>',
  });
  st.noPause = true;
  st.layer.innerHTML = `<div class="tw-ribbon" id="twR"></div>
    <div class="tw-bar"><div class="tw-row"><button class="tw-roll" id="twRoll"></button><p id="twMsg">🎲 굴려서 첫 타워를 만들어요!</p></div>
    <div class="tw-pos" id="twP">${towers.map((p) => `<button data-p="${p}" class="ck-${byName[p].code}"><b>${{ N: '○', V: '□', A: '( )', D: '&lt; &gt;', C: '△' }[byName[p].code]}</b>${p}</button>`).join('')}</div></div>
    <div class="tw-quiz" id="twQ" hidden></div>`;
  const $ = (id) => st.wrap.querySelector(`#${id}`);

  const S = {
    hearts: maxHearts, dust: 100, rolls: 0, score: 0, combo: 0, best: 0, correct: 0, total: 0, wrongs: [],
    wave: 0, spawnLeft: 0, spawnT: 0, waveT: 2, speed: 1, over: false, ready: true, sel: null, focus: null, quizCD: 0, kills: 0,
  };
  const mons = []; const shots = []; const slots = SLOTS.map(() => null);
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

  /* HUD · 아래 막대 */
  const hud = () => {
    $('twW').textContent = `🌊 ${Math.min(S.wave, WAVES)}/${WAVES}`;
    $('twH').textContent = `🏰 ❤️${S.hearts}`;
    $('twD').textContent = `✨${S.dust}`;
    const rb = $('twRoll');
    rb.innerHTML = `🎲 굴리기 <small>✨${cost()}</small>`;
    rb.disabled = S.dust < cost() || S.sel?.type === 'new';
    st.wrap.querySelectorAll('#twP button').forEach((b) => b.classList.toggle('on', S.sel?.type === 'new' && S.sel.pos === b.dataset.p));
    $('twP').classList.toggle('wait', S.sel?.type !== 'new');
  };
  const msg = (t) => { $('twMsg').innerHTML = t; };
  const ribbon = () => {
    const m = S.focus && mons.includes(S.focus) ? S.focus : mons.filter((x) => !x.dead).sort((a, b) => b.d - a.d)[0];
    const el = $('twR');
    if (!m) { el.innerHTML = '<span class="tw-rhint">몬스터가 오면 여기에 문장이 나와요</span>'; return; }
    const f = m.form;
    el.innerHTML = `<b>${safeHTML(m.word)}</b>${f.s ? `<span>${safeHTML(f.s)}</span>` : `<span class="tw-rhint">문장 없는 단어 — 단어 자체의 품사</span>`}${m.boss ? `<em>보스 ${m.part + 1}/${m.parts.length}</em>` : ''}`;
    el.classList.toggle('morph', m.flash > 0);
  };
  hud(); ribbon();

  /* 몬스터 */
  const bag = []; const draw1 = () => { if (!bag.length) bag.push(...shuffle(pool.slice())); return bag.pop(); };
  const spawn = (boss = false) => {
    const hp0 = 26 + S.wave * 9 + lv * 4;
    let m;
    if (boss) {
      const parts = shuffle(bossPool.slice()).slice(0, 3).map((it) => ({ it, form: it.forms[Math.floor(Math.random() * it.forms.length)] }));
      m = { boss: true, parts, part: 0, it: parts[0].it, form: parts[0].form, hp: hp0 * 2.4, max: hp0 * 2.4, r: 30 };
    } else {
      const it = draw1();
      const fi = Math.floor(Math.random() * it.forms.length);
      m = { it, fi, form: it.forms[fi], hp: hp0, max: hp0, r: 19, morphT: 6 + Math.random() * 3 };
    }
    m.word = plain(m.it.word); m.d = 0; m.flash = 0; m.hit = 0; m.slow = 0; m.seed = Math.random() * 10;
    m.speed = (boss ? 26 : 36 + S.wave * 1.6 + (lv - 1) * 4) * L.k;
    mons.push(m);
  };
  const killed = (m) => {
    if (m.boss && m.part < m.parts.length - 1) { // 보스: 다음 단어로
      m.part += 1; m.it = m.parts[m.part].it; m.form = m.parts[m.part].form; m.word = plain(m.it.word);
      m.hp = m.max; m.flash = 0.6; fx('mission'); st.shake(6);
      const [x, y] = at(m.d); st.pop(x, y - 40, '보스가 다른 단어로!', '#FFE08A', true);
      S.correct += 1; S.total += 1; S.score += 150;
      ribbon(); return;
    }
    m.dead = true;
    S.kills += 1; S.correct += 1; S.total += 1; S.combo += 1; S.best = Math.max(S.best, S.combo);
    comboCallout(S.combo);
    const gain = (m.boss ? 600 : 60) + S.wave * 5;
    S.score += gain; S.dust += m.boss ? 60 : 8;
    const [x, y] = at(m.d);
    const p = byName[m.form.pos];
    fx('boom');
    st.burst(x, y, { n: m.boss ? 40 : 16, colors: [p.light, '#fff', '#FFE08A'], speed: 240, grav: 200, size: 4 });
    st.pop(x, y - 20, `${posTag(m.form.pos)} +${gain}`, p.light);
    hud();
  };
  const leak = (m) => {
    m.dead = true;
    S.hearts -= 1; S.combo = 0; S.total += 1;
    fx('crack'); vibrate(120); st.shake(8); st.flash('no');
    const f = m.form;
    toast({ title: `${m.word}는 ${posTag(f.pos)}!`, body: `${f.x || WHY[f.pos]} — ${f.pos} 타워가 필요했어요`, kind: 'no', ms: 2400 });
    S.wrongs.push({ q: f.s || `<b>${safeHTML(m.word)}</b>`, mine: '성 통과', answer: f.pos, x: f.x || WHY[f.pos], options: towers.slice() });
    hud();
    if (S.hearts <= 0) end(false);
  };

  /* 굴리기 · 놓기 · 합치기 */
  $('twRoll').onclick = () => {
    if (S.over || S.dust < cost() || S.sel?.type === 'new') return;
    S.dust -= cost(); S.rolls += 1;
    const die = 1 + Math.floor(Math.random() * 6);
    const stars = die <= 2 ? 1 : die <= 4 ? 2 : 3;
    S.sel = { type: 'new', stars, pos: null };
    fx('reveal');
    msg(`🎲 <b>${die}</b> → <b>${'★'.repeat(stars)}</b> 타워! 아래에서 품사를 고르고 빈자리를 누르세요`);
    hud();
  };
  st.wrap.querySelectorAll('#twP button').forEach((b) => {
    b.onclick = () => {
      if (S.sel?.type !== 'new') { msg('먼저 🎲 굴리기!'); return; }
      fx('tap'); S.sel.pos = b.dataset.p;
      msg(`${'★'.repeat(S.sel.stars)} ${posTag(b.dataset.p)} 타워 — 놓을 빈자리(＋)를 누르세요`);
      hud();
    };
  });
  const tapSlot = (i) => {
    const t = slots[i];
    if (S.sel?.type === 'new') {
      if (t) { msg('빈자리(＋)에 놓아요'); return; }
      if (!S.sel.pos) { msg('먼저 아래에서 <b>품사</b>를 골라요'); fx('no'); return; }
      slots[i] = { pos: S.sel.pos, stars: S.sel.stars, cd: 0, pop: 0.3 };
      fx('land'); st.burst(L.slots[i][0], L.slots[i][1], { n: 12, colors: [byName[S.sel.pos].light, '#fff'], speed: 160, grav: 200 });
      S.sel = null; msg('좋아요! 같은 품사 · 같은 등급 타워 두 개를 차례로 누르면 합쳐져요'); hud(); return;
    }
    if (!t) { if (S.sel?.type === 'tower') { S.sel = null; } return; }
    if (S.sel?.type === 'tower') {
      const j = S.sel.i;
      const a = slots[j];
      if (j === i) { S.sel = null; msg('선택 취소'); return; }
      if (a && a.pos === t.pos && a.stars === t.stars && t.stars < 5) {
        slots[j] = null; t.stars += 1; t.pop = 0.4; S.sel = null;
        fx('perfect'); st.burst(L.slots[i][0], L.slots[i][1], { n: 24, colors: [byName[t.pos].light, '#FFE08A', '#fff'], speed: 220, grav: 160 });
        st.pop(L.slots[i][0], L.slots[i][1] - 30, `합체! ${'★'.repeat(t.stars)}`, '#FFE08A', true);
        msg(`${posTag(t.pos)} 타워 ${'★'.repeat(t.stars)}로 강해졌어요!`);
        return;
      }
      S.sel = { type: 'tower', i }; fx('tap');
      msg(a && a.pos === t.pos ? '등급(★)이 같아야 합쳐져요' : '품사와 등급이 같은 타워끼리만 합쳐져요'); return;
    }
    S.sel = { type: 'tower', i }; fx('tap');
    msg(`${posTag(t.pos)} ${'★'.repeat(t.stars)} — 합칠 타워를 누르세요`);
  };

  /* 몬스터 퀴즈 */
  const quiz = (m) => {
    if (S.quizCD > 0) { msg(`퀴즈는 ${Math.ceil(S.quizCD)}초 뒤에 다시!`); return; }
    S.focus = m; ribbon();
    const q = $('twQ');
    const f = m.form;
    const opts = shuffle(towers.slice()).slice(0, Math.min(4, towers.length));
    if (!opts.includes(f.pos)) opts[Math.floor(Math.random() * opts.length)] = f.pos;
    q.hidden = false; q.style.pointerEvents = 'auto';
    q.innerHTML = `<p>${f.s ? safeHTML(f.s) : `<b>${safeHTML(m.word)}</b>`}</p><h4><b>${safeHTML(m.word)}</b>의 품사는?</h4>
      <div>${opts.map((p) => `<button data-p="${p}" class="ck-${byName[p].code}">${posTag(p)}</button>`).join('')}</div>`;
    S.slowAll = true;
    q.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        q.hidden = true; S.slowAll = false; S.quizCD = 6;
        S.total += 1;
        const [x, y] = at(m.d);
        if (b.dataset.p === f.pos) {
          S.correct += 1; m.hp = Math.max(1, m.hp / 2); m.hit = 0.3; S.dust += 10; S.score += 30;
          fx('ok'); st.pop(x, y - 30, '정답! 체력 반 ✂️', '#7CF0A8', true); hud();
        } else {
          fx('no'); S.combo = 0;
          toast({ title: `${m.word}는 ${posTag(f.pos)}`, body: f.x || WHY[f.pos], kind: 'no', ms: 2200 });
          S.wrongs.push({ q: f.s || `<b>${safeHTML(m.word)}</b>`, mine: b.dataset.p, answer: f.pos, x: f.x || WHY[f.pos], options: towers.slice() });
        }
      };
    });
  };

  st.canvas.addEventListener('pointerdown', (e) => {
    if (S.over || st.paused || S.ready) return;
    const r = st.canvas.getBoundingClientRect();
    const x = e.clientX - r.left; const y = e.clientY - r.top;
    const k = L.slots.findIndex(([sx, sy]) => Math.hypot(sx - x, sy - y) < 30 * L.k);
    if (k >= 0) { tapSlot(k); hud(); return; }
    const m = mons.filter((z) => !z.dead).find((z) => { const [mx, my] = at(z.d); return Math.hypot(mx - x, my - y) < z.r * L.k + 14; });
    if (m) { quiz(m); return; }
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
      lines: [`👾 물리친 몬스터 ${S.kills} · 🏰 남은 하트 ${Math.max(0, S.hearts)}개`],
      wrongs: S.wrongs,
    });
    st.destroy(); finish(res);
  };

  /* 갱신 */
  const update = (dt0) => {
    if (S.over || S.ready) return;
    const dt = dt0 * S.speed * (S.slowAll ? 0.25 : 1);
    S.quizCD = Math.max(0, S.quizCD - dt0);
    // 웨이브
    if (S.spawnLeft > 0) {
      S.spawnT -= dt;
      if (S.spawnT <= 0) { S.spawnLeft -= 1; S.spawnT = Math.max(0.7, 1.4 - S.wave * 0.05); spawn(S.wave === WAVES && S.spawnLeft === 0); }
    } else if (S.wave < WAVES) {
      S.waveT -= dt;
      if (S.waveT <= 0) {
        S.wave += 1;
        S.spawnLeft = S.wave === WAVES ? 4 : Math.min(12, 3 + S.wave);
        S.spawnT = 0; S.waveT = 4;
        if (S.wave > 1) { S.dust += 25; S.score += 100; }
        fx('mission');
        st.pop(st.W / 2, L.top + L.h * 0.3, S.wave === WAVES ? '👑 마지막 웨이브 — 보스!' : `🌊 웨이브 ${S.wave}`, '#FFE08A', true);
        hud();
      }
    } else if (!mons.some((m) => !m.dead)) { end(true); return; }
    // 몬스터 이동 · 변신
    mons.forEach((m) => {
      if (m.dead) return;
      m.d += m.speed * dt * (m.slow > 0 ? 0.5 : 1);
      m.flash = Math.max(0, m.flash - dt); m.hit = Math.max(0, m.hit - dt); m.slow = Math.max(0, m.slow - dt);
      if (!m.boss && m.it.forms.length > 1) {
        m.morphT -= dt;
        if (m.morphT <= 0) {
          m.fi = (m.fi + 1) % m.it.forms.length; m.form = m.it.forms[m.fi]; m.morphT = 7; m.flash = 0.7;
          const [x, y] = at(m.d); st.pop(x, y - 34, '변신!', '#FFE08A'); fx('whoosh');
          if (S.focus === m || !S.focus) ribbon();
        }
      }
      if (m.d >= L.len) leak(m);
    });
    // 타워 공격
    slots.forEach((t, i) => {
      if (!t) return;
      t.cd -= dt; t.pop = Math.max(0, t.pop - dt);
      if (t.cd > 0) return;
      const [tx, ty] = L.slots[i];
      const tgt = mons.filter((m) => !m.dead && m.form.pos === t.pos).map((m) => ({ m, p: at(m.d) })).filter((o) => Math.hypot(o.p[0] - tx, o.p[1] - ty) < L.range).sort((a, b) => b.m.d - a.m.d)[0];
      if (!tgt) return;
      t.cd = 0.9 / (1 + 0.12 * t.stars);
      shots.push({ x: tx, y: ty, m: tgt.m, pos: t.pos, dmg: DMG[t.stars], t: 0 });
    });
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.t += dt * 4;
      if (s.t >= 1) {
        shots.splice(i, 1);
        if (s.m.dead) continue;
        s.m.hp -= s.dmg; s.m.hit = 0.12;
        if (s.m.hp <= 0) killed(s.m);
      }
    }
    for (let i = mons.length - 1; i >= 0; i--) if (mons[i].dead) { if (S.focus === mons[i]) S.focus = null; mons.splice(i, 1); }
    if (Math.floor(st.t * 4) !== S.rt) { S.rt = Math.floor(st.t * 4); ribbon(); }
  };

  /* 그리기 */
  const symOf = (pos) => ({ N: '○', V: '□', A: '( )', D: '< >', C: '△' })[byName[pos].code];
  const draw = (g, dt, t) => {
    const { W, H } = st;
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#1B1240'); gr.addColorStop(1, '#3A2780');
    g.fillStyle = gr; g.fillRect(-20, -20, W + 40, H + 40);
    for (let k = 0; k < 40; k++) { const x = (k * 97.3) % W; const y = (k * 53.7) % (H * 0.9); g.fillStyle = `rgba(255,255,255,${0.25 + 0.25 * Math.sin(t * 2 + k)})`; g.fillRect(x, y, 2, 2); }
    // 길
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = '#120B2E'; g.lineWidth = 42 * L.k; g.beginPath(); L.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    g.strokeStyle = '#7B68B8'; g.lineWidth = 34 * L.k; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 3; g.setLineDash([6, 12]); g.lineDashOffset = -t * 20; g.stroke(); g.setLineDash([]);
    // 성
    const [cx, cy] = L.pts[L.pts.length - 1];
    const by = Math.min(cy, L.bot + 6);
    g.fillStyle = '#E9D9A6'; g.strokeStyle = '#0D2144'; g.lineWidth = 3;
    roundRect(g, cx - 46, by - 34, 92, 40, 6); g.fill(); g.stroke();
    [-46, 30].forEach((ox) => { roundRect(g, cx + ox, by - 52, 16, 58, 4); g.fill(); g.stroke(); });
    g.fillStyle = '#FFD84D'; g.fillRect(cx - 6, by - 22, 12, 16);
    g.fillStyle = '#C9A84C'; g.beginPath(); g.moveTo(cx - 38, by - 66); g.lineTo(cx - 38, by - 52); g.stroke(); g.fillRect(cx - 38, by - 66, 14, 8);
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
      const s = (1 + tw.pop) * L.k;
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x, y + 20 * s, 22 * s, 6 * s, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = p.color; g.strokeStyle = sel ? '#FFE08A' : '#fff'; g.lineWidth = sel ? 5 : 3;
      roundRect(g, x - 22 * s, y - 24 * s, 44 * s, 44 * s, 12 * s); g.fill(); g.stroke();
      g.fillStyle = '#fff'; g.font = `${(p.code === 'A' || p.code === 'D' ? 17 : 22) * s}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(symOf(tw.pos), x, y - 4 * s);
      g.font = `${10 * s}px sans-serif`; g.fillStyle = '#FFE08A'; g.fillText('★'.repeat(tw.stars), x, y + 12 * s);
    });
    // 총알
    shots.forEach((s) => {
      if (s.m.dead) return;
      const [mx, my] = at(s.m.d);
      const x = s.x + (mx - s.x) * s.t; const y = s.y + (my - s.y) * s.t;
      g.fillStyle = byName[s.pos].light; g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
    });
    // 몬스터
    mons.forEach((m) => {
      if (m.dead) return;
      const [x, y0] = at(m.d);
      const r = m.r * L.k; const y = y0 + Math.sin(t * 8 + m.seed) * 2;
      g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x, y + r * 0.9, r * 0.9, r * 0.25, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = m.hit > 0 ? '#fff' : m.flash > 0 ? '#FFE08A' : m.boss ? '#5E3C8F' : '#8B7BC8';
      g.strokeStyle = '#1B1240'; g.lineWidth = 3;
      g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.lineTo(x + r, y + r * 0.7);
      for (let k = 0; k < 4; k++) g.lineTo(x + r - (k + 0.5) * (r / 2), y + r * (k % 2 ? 0.7 : 0.95));
      g.lineTo(x - r, y + r * 0.7); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#fff'; [-0.35, 0.35].forEach((o) => { g.beginPath(); g.arc(x + o * r, y - r * 0.15, r * 0.24, 0, Math.PI * 2); g.fill(); });
      g.fillStyle = '#1B1240'; [-0.35, 0.35].forEach((o) => { g.beginPath(); g.arc(x + o * r + 1.5, y - r * 0.12, r * 0.11, 0, Math.PI * 2); g.fill(); });
      if (m.boss) { g.fillStyle = '#FFD84D'; g.beginPath(); g.moveTo(x - r * 0.5, y - r * 0.85); g.lineTo(x - r * 0.3, y - r * 1.25); g.lineTo(x, y - r * 0.95); g.lineTo(x + r * 0.3, y - r * 1.25); g.lineTo(x + r * 0.5, y - r * 0.85); g.closePath(); g.fill(); g.stroke(); }
      // 단어 꼬리표
      const fs = (m.word.length > 14 ? 12 : m.word.length > 9 ? 13.5 : 15) * L.k;
      g.font = `${fs}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const w = g.measureText(m.word).width + 14;
      const ly = y - r - 14 * L.k - (m.boss ? 10 : 0);
      const lx = Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, x)); // 화면 밖으로 안 나가게
      g.fillStyle = S.focus === m ? '#FFE08A' : '#fff'; roundRect(g, lx - w / 2, ly - 11 * L.k, w, 22 * L.k, 8); g.fill();
      g.strokeStyle = '#1B1240'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#1B1240'; g.fillText(m.word, lx, ly + 1);
      // 체력
      const hw = r * 1.8;
      g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x - hw / 2, y + r + 4, hw, 5);
      g.fillStyle = '#7CF0A8'; g.fillRect(x - hw / 2, y + r + 4, hw * Math.max(0, m.hp / m.max), 5);
    });
    st.drawFx(dt);
  };

  st.loop(update, draw);
  if (import.meta.env.DEV) window.__tower = { S, mons, slots, L, at, st, tapSlot };
  await countdown(st.play);
  S.ready = false; st.noPause = false; t0.v = st.t;
  return done;
}
