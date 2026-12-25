// 🌉 ① 품사 징검다리 — 미션 품사의 돌만 톡톡 밟고 강을 건넌다 (돌 2·3개 줄 · 흔들 돌 · 🐸 개구리 방해 · ⭐❤ 보너스 · 🔥 피버)
// 내용: data/arcade/bridge.json (+ from 으로 연결한 기존 문제 은행) · 규칙 숫자도 같은 파일 (rows · changeEvery · hearts · rowSeconds)
import { loadGame } from '../common/data.js';
import { createStage, showIntro, countdown, fx, vibrate, fitText, roundRect } from '../common/stage.js';
import { byName, posTag } from '../common/pos.js';
import { toast } from '../common/toast.js';
import { showResult } from '../common/result.js';
import { spiritEl, setMood, loadSpiritSet, SPIRITS } from '../common/spirits.js';
import { comboCallout } from '../../fx/fx.js';
import { loadPoses } from '../../board/charart.js';
import { safeHTML } from '../common/bank.js';

const ID = 'bridge';
/** 품사별 기본 해설 (단어 칸에 x 가 없을 때) — 교재 말투 */
const WHY = {
  명사: '사람 · 사물 · 생각의 이름 → ○ 명사',
  동사: '움직임이나 상태, "~하다" → □ 동사',
  형용사: '"어떤?" 명사를 꾸며 줌 → ( 형용사 )',
  부사: '"언제 · 어디서 · 어떻게" 동사 · 형용사를 꾸밈 → < 부사 >',
  접속사: '말과 말을 이어 줌 → △ 접속사',
};
/** 미션 배너 아래 작은 힌트 */
const ASK = { 명사: '누가? 무엇? — 이름', 동사: '~하다 — 움직임 · 상태', 형용사: '어떤? — 명사를 꾸며요', 부사: '언제 · 어디서 · 어떻게?', 접속사: '말과 말을 이어 줘요' };
const ROW_SEC = { 1: [6, 3], 2: [5, 2.5], 3: [8, 4.5] };

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const plainText = (s) => String(s || '').replace(/<[^>]+>/g, '');

/** 난이도에 맞는 단어 모음 (품사별) — 초등 d1 · 중등 d2(+d1) · 고등 d3(+d2) */
function pools(words, lv) {
  const near = { 1: [[1], [2], [3]], 2: [[2, 1], [3]], 3: [[3], [2], [1]] }[lv] || [[2, 1], [3]];
  const by = {};
  Object.keys(WHY).forEach((pos) => {
    let out = [];
    for (const ds of near) {
      out = out.concat(words.filter((w) => w.pos === pos && ds.includes(w.d)));
      if (out.length >= 4) break;
    }
    by[pos] = out;
  });
  return by;
}
/** 같은 단어가 너무 자주 나오지 않게: 품사별 주머니에서 하나씩 뽑기 */
function bagger(by) {
  const bags = {};
  return (pos, avoid = '') => {
    const all = by[pos] || [];
    if (!all.length) return null;
    for (let k = 0; k < 3; k++) {
      if (!bags[pos]?.length) bags[pos] = shuffle(all.slice());
      const it = bags[pos].pop();
      if (it.text !== avoid || all.length === 1) return it;
    }
    return all[0];
  };
}

/** 문장(밑줄 단어 포함)을 낱말 조각으로: [{w, u}] */
function tokens(s) {
  const out = [];
  let prevRaw = '';
  String(s).split(/(<u>.*?<\/u>)/).forEach((part) => {
    const u = /^<u>/.test(part);
    const glueFirst = !u && /^[,.!?;:'’)]/.test(part); // 밑줄 바로 뒤 쉼표 · 마침표는 앞 낱말에 붙여서
    plainText(part).split(/\s+/).filter(Boolean).forEach((w, k) => out.push({ w, u, glue: k === 0 && (glueFirst || (u && out.length && !/\s$/.test(prevRaw))) }));
    prevRaw = plainText(part);
  });
  return out;
}

export async function play({ root, profile }) {
  const lv = profile.level || 2;
  const { lists, settings } = await loadGame(ID);
  const N = settings.rows || 30;
  const every = settings.changeEvery || 3;
  const maxHearts = settings.hearts || 3;
  const [sec0, sec1] = settings.rowSeconds?.[lv] || ROW_SEC[lv] || ROW_SEC[2];
  const by = pools(lists.words, lv);
  let missions = (lv === 3 ? settings.missionsHigh : settings.missions) || ['명사', '동사', '형용사', '부사'];
  missions = missions.filter((m) => (by[m] || []).length >= 2);
  if (missions.length < 2) missions = Object.keys(WHY).filter((m) => (by[m] || []).length >= 2);
  const draw1 = bagger(by);
  /** 짧은 단어(문장 아닌 것)를 먼저 찾기 — 돌 3개 줄은 칸이 좁아서 */
  const drawShort = (pos, avoid) => { let it = null; for (let k = 0; k < 6; k++) { it = draw1(pos, avoid); if (it && !it.s) return it; } return it; };
  const P3 = { 1: 0.3, 2: 0.42, 3: 0.38 }[lv] || 0.4; // 돌 3개 줄이 나올 확률
  const FROG = lv === 1 ? 6 : 5; // 몇 줄마다 개구리

  /* 미션 순서: 같은 품사가 연달아 나오지 않게 */
  const missionOf = [];
  let prev = '';
  for (let i = 0; i < N; i += every) {
    const cand = missions.filter((m) => m !== prev);
    prev = cand[Math.floor(Math.random() * cand.length)];
    for (let k = 0; k < every && i + k < N; k++) missionOf.push(prev);
  }
  const makeRow = (i) => {
    const m = missionOf[i];
    let three = i >= 4 && Math.random() < P3;
    const good = three ? drawShort(m) : draw1(m);
    const others = shuffle(missions.filter((p) => p !== m && (by[p] || []).length));
    const bads = [];
    for (let k = 0; k < (three ? 2 : 1); k++) {
      const wp = others[k % others.length];
      const it = three ? drawShort(wp, good.text) : draw1(wp, good.text);
      if (it && !bads.some((b) => b.text === it.text)) bads.push(it);
    }
    if (three && (bads.length < 2 || good.s || bads.some((b) => b.s))) { three = false; bads.length = 1; if (bads[0]?.s && !good.s) bads[0] = draw1(bads[0].pos, good.text); }
    const stones = shuffle([{ it: good, ok: true }, ...bads.map((b) => ({ it: b, ok: false }))]);
    stones.forEach((s, k) => { s.side = k; s.jit = (Math.random() - 0.5) * (three ? 6 : 20); s.crack = 0; s.sink = 0; s.dip = 0; s.bob = Math.random() * 6; });
    const r = { m, stones, done: false, pick: -1 };
    if (i >= 3 && i % FROG === 2) r.frog = { state: 'rest', side: Math.random() < 0.5 ? 0 : 1, t: 1 + Math.random() * 0.6, k: 0 };
    if (lv >= 2 && i >= Math.floor(N * 0.6) && !r.frog) r.drift = { a: 0.045, f: 1.2 + Math.random() * 0.6, ph: Math.random() * 6 };
    const rr = Math.random();
    if (i >= 2 && rr < 0.16) r.bonus = 'star';
    else if (i >= 6 && rr < 0.26) r.bonus = 'heart';
    return r;
  };

  /* 소개 → 카운트다운 */
  const lead = SPIRITS.find((s) => s.id === 'whiri') ? 'whiri' : SPIRITS[0]?.id;
  const go = await showIntro(root, {
    game: ID, level: lv, spirit: lead,
    say: '미션 품사의 돌만 톡톡톡! 빨리 건널수록 점수가 커져!',
    rulesHTML: true,
    rules: [
      `<b class="ai-hl">미션 품사의 돌만 밟아요!</b> 화면 왼쪽 · 가운데 · 오른쪽 아무 데나 톡! 점프 중에 다음 칸을 미리 눌러도 돼요. (${every}칸마다 미션이 바뀌어요)`,
      '가끔 <b>돌이 3개</b>인 줄이 나와요. 뒤로 갈수록 돌이 <b>흔들흔들</b> 움직여요.',
      '<b class="ai-hl ng">🐸 개구리 조심!</b> 개구리가 강을 가로질러 뛰는 동안 뛰면 꽝! 부딪혀요. 개구리가 쉴 때 건너요.',
      `틀린 돌이나 시간 초과는 풍덩 — 하트 ❤ ${maxHearts}개. 공중의 ⭐ · ❤는 맞는 돌을 밟으면 얻어요.`,
      '<b class="ai-hl">🔥 10연속 정답이면 FEVER!</b> 점수 2배!',
    ],
    extra: lv === 1 ? `돌 ${N}줄 · 초등 모드: 단어 아래 한글 뜻과 그림이 나와요.` : lv === 3 ? `돌 ${N}줄 · 고등 모드: 문장 속 밑줄 단어의 품사를 보세요. 같은 단어도 자리에 따라 품사가 바뀌어요!` : `돌 ${N}줄을 건너 반대편 섬까지!`,
  });
  if (!go) return 'hub';

  /* 무대 */
  const st = createStage(root, {
    theme: ID, track: 'arcBridge',
    hud: `<div class="bg-hearts" id="bgH"></div><div class="bg-prog"><i id="bgP"></i><span id="bgPn"></span></div><b class="bg-score" id="bgS">0</b>`,
  });
  st.noPause = true;
  st.layer.innerHTML = `<div class="bg-mission" id="bgM"><div class="bg-msp"></div><div class="bg-mt"><b id="bgMt"></b><small id="bgMs"></small></div><div class="bg-dots" id="bgMd"></div><div class="bg-timer"><i id="bgT"></i></div></div><div class="bg-fever" id="bgF" hidden>🔥 FEVER ×2</div>`;
  const $ = (id) => st.wrap.querySelector(`#${id}`);

  /* 그림 불러오기 (실패해도 게임은 된다) */
  let poses = null;
  try { poses = await loadPoses(profile.char); } catch { poses = null; }
  const spiritImgs = {};
  Promise.all(SPIRITS.map(async (s) => { try { spiritImgs[s.id] = await loadSpiritSet(s.id, 160); } catch { /* */ } }));

  /* 상태 */
  const rows = Array.from({ length: N }, (_, i) => makeRow(i));
  const S = {
    mode: 'ready', t: 0, row: -1, side: 0, // row = 지금 서 있는 줄 (-1 = 출발 섬)
    hearts: maxHearts, score: 0, combo: 0, best: 0, correct: 0, total: 0, wrongs: [],
    timer: 0, limit: sec0, cam: 0, start: 0, jump: null, banner: '', fire: 0, queue: null, rip: [], trail: [], fish: 4, bonks: 0,
  };
  const L = {}; // 화면 배치
  const layout = () => {
    const { W, H } = st;
    L.bank = Math.max(22, W * 0.07);
    L.sw = Math.min(W * 0.4, 220);
    L.sw3 = Math.min(W * 0.285, 160);
    L.sh = lv === 3 ? 108 : lv === 1 ? 92 : 80;
    L.base = H * 0.8;
    L.gap = Math.max(lv === 3 ? 154 : 136, Math.min(230, (L.base - 120) / 2.25));
    L.xs = [W * 0.285, W * 0.715];
    L.xs3 = [W * 0.2, W * 0.5, W * 0.8];
    L.ph = Math.min(96, H * 0.12);
  };
  st.onResize = layout;
  layout();
  const rowY = (i) => -(i + 1) * L.gap;
  const sy = (wy) => L.base + (wy - S.cam);
  const swOf = (r) => (r.stones.length === 3 ? L.sw3 : L.sw);
  const driftX = (r) => (r.drift ? Math.sin(st.t * r.drift.f + r.drift.ph) * r.drift.a * st.W : 0);
  const stoneX = (r, s) => (r.stones.length === 3 ? L.xs3 : L.xs)[s.side] + s.jit * (st.W / 390) + driftX(r);
  const pX = () => (S.row < 0 || S.row >= N ? st.W / 2 : stoneX(rows[S.row], rows[S.row].stones[S.side]));
  const pWY = () => (S.row < 0 ? 0 : S.row >= N ? rowY(N) - 30 : rowY(S.row));
  const frogX = (f) => { const a = L.bank * 0.55; const b = st.W - L.bank * 0.55; if (f.state !== 'hop') return f.side ? b : a; const k = f.k; return f.side ? b + (a - b) * k : a + (b - a) * k; };
  S.cam = pWY();

  /* HUD */
  const hud = () => {
    $('bgH').innerHTML = Array.from({ length: maxHearts }, (_, k) => `<i class="${k < S.hearts ? '' : 'off'}">${k < S.hearts ? '❤️' : '🤍'}</i>`).join('');
    const done = Math.max(0, Math.min(N, S.row + 1 - (S.back ? 1 : 0)));
    $('bgP').style.width = `${(done / N) * 100}%`;
    $('bgPn').textContent = `${done}/${N}`;
    $('bgS').textContent = S.score.toLocaleString();
    const fever = S.combo >= 10;
    $('bgF').hidden = !fever; $('bgM').classList.toggle('fever', fever);
  };
  let bannerSp = null;
  const banner = () => {
    const i = Math.min(N - 1, S.row + 1);
    const m = rows[i].m;
    const k = i % every;
    $('bgMd').innerHTML = Array.from({ length: Math.min(every, N - (i - k)) }, (_, j) => `<i class="${j < k ? 'on' : j === k ? 'now' : ''}"></i>`).join('');
    if (S.banner === m) return;
    S.banner = m;
    const p = byName[m];
    const el = $('bgM');
    el.style.setProperty('--pc', p.color);
    el.style.setProperty('--pl', p.pale);
    $('bgMt').textContent = `${posTag(m)}만 밟아라!`;
    $('bgMs').textContent = ASK[m];
    const box = el.querySelector('.bg-msp');
    box.innerHTML = '';
    bannerSp = spiritEl(p.spirit, { size: 58 });
    box.appendChild(bannerSp);
    el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
    if (S.mode !== 'ready') { fx('mission'); setMood(bannerSp, 'joy', 800); st.pop(st.W / 2, 150, `미션 체인지! ${posTag(m)}`, p.light, true); }
  };
  const resetTimer = () => {
    const prog = Math.max(0, S.row + 1) / N;
    S.limit = sec0 + (sec1 - sec0) * prog + (rows[S.row + 1]?.frog ? 1.6 : 0) + (rows[S.row + 1]?.stones.length === 3 ? 0.6 : 0);
    S.timer = S.limit;
  };
  hud(); banner(); resetTimer();

  /* 결과로 */
  let finish;
  const done = new Promise((r) => { finish = r; });
  st.onQuit = () => { st.destroy(); finish('hub'); };
  st.onRestart = () => { st.destroy(); finish('again'); };

  const wrongNote = (it, mine, answer) => {
    S.wrongs.push({
      q: it.s ? it.s : `<b>${safeHTML(it.text)}</b>${it.hint ? ` (${safeHTML(it.hint)})` : ''}`,
      mine, answer, x: it.x || WHY[answer], options: missions.slice(),
    });
  };

  const end = async (cleared) => {
    S.mode = cleared ? 'win' : 'over';
    st.noPause = true;
    const secs = Math.round(st.t - S.start);
    if (cleared) {
      $('bgMt').textContent = '🏝️ 반대편 섬 도착!';
      $('bgMs').textContent = '품사 정령들이 축하하고 있어요';
      $('bgMd').innerHTML = '';
      S.score += S.hearts * 300;
      fx('win');
      st.pop(st.W / 2, st.H * 0.3, `❤ ×${S.hearts} 보너스 +${S.hearts * 300}`, '#FFE08A', true);
      hud();
    }
    await new Promise((r) => setTimeout(r, cleared ? 2600 : 1200));
    const acc = S.total ? S.correct / S.total : 0;
    const res = await showResult({
      game: ID, level: lv, score: S.score, correct: S.correct, total: S.total, bestCombo: S.best, seconds: secs,
      cleared, ratio: cleared ? acc : acc * ((S.row + 1) / N),
      headline: cleared ? '반대편 섬 도착! 🏝️' : `${S.row + 1}줄까지 건넜어요`,
      lines: [`⏱ 기록 ${Math.floor(secs / 60)}분 ${secs % 60}초 · ❤ 남은 하트 ${S.hearts}개 · 🐸 개구리와 꽝 ${S.bonks}번`],
      wrongs: S.wrongs,
    });
    st.destroy();
    finish(res);
  };

  /* 맞힘 / 틀림 */
  const ripple = (x, wy, big) => { S.rip.push({ x, wy, t: 0, big }); };
  const land = () => {
    const r = rows[S.row];
    const s = r.stones[S.side];
    r.done = true;
    s.dip = 1;
    S.correct += 1; S.total += 1; S.combo += 1; S.best = Math.max(S.best, S.combo);
    const used = S.limit - S.timer;
    const frac = Math.max(0, S.timer / S.limit);
    const fever = S.combo >= 10;
    let gain = 100 + Math.min(S.combo, 10) * 10 + Math.round(frac * 50);
    const quick = used < 1.1;
    if (quick) gain += 30;
    if (fever) gain *= 2;
    S.score += gain;
    const x = stoneX(r, s); const y = sy(rowY(S.row));
    const p = byName[r.m];
    fx('land'); fx('ok');
    ripple(x, rowY(S.row), false);
    st.burst(x, y, { n: fever ? 30 : 18, colors: fever ? ['#FFE08A', '#FF9EC4', '#9BE7F5', '#B9A2FF'] : ['#BFF4FF', '#fff', p.light], speed: 220, grav: 420, size: 4, up: 90 });
    st.pop(x, y - L.ph - 10, `${quick ? '⚡ ' : ''}+${gain}`, fever ? '#FF9EC4' : '#FFE08A');
    if (S.combo === 10) { st.pop(st.W / 2, st.H * 0.42, '🔥 FEVER! 점수 ×2', '#FF9E5E', true); fx('perfect'); st.flash?.('ok'); }
    if (r.bonus) {
      const bx = st.W / 2; const by2 = y - L.sh * 0.95;
      if (r.bonus === 'star') { S.score += 200; fx('coin'); st.pop(bx, by2 - 10, '⭐ +200', '#FFE08A', true); st.burst(bx, by2, { n: 20, colors: ['#FFE08A', '#fff'], speed: 200, grav: 200 }); }
      else if (S.hearts < maxHearts) { S.hearts += 1; fx('heart'); st.pop(bx, by2 - 10, '❤ +1', '#FF9EC4', true); st.burst(bx, by2, { n: 20, colors: ['#FF9EC4', '#fff'], speed: 200, grav: 200 }); }
      else { S.score += 100; fx('coin'); st.pop(bx, by2 - 10, '❤ 가득! +100', '#FF9EC4'); }
      r.bonus = null;
    }
    st.zoom();
    if (bannerSp) setMood(bannerSp, 'joy', 600);
    comboCallout(S.combo);
    hud();
    if (S.row === N - 1) { S.jump = { from: [x, rowY(S.row)], to: [st.W / 2, rowY(N) - 30], t: 0, d: 0.6, goal: true }; S.mode = 'jump'; fx('jump'); return; }
    S.mode = 'idle';
    resetTimer();
    banner();
    if (S.queue && S.queue.row === S.row + 1) { const q = S.queue.col; S.queue = null; tapStone(q); } else S.queue = null;
  };
  const splash = (x, y) => {
    fx('splash'); vibrate(120);
    st.burst(x, y, { n: 30, colors: ['#E6FBFF', '#9BE7F5', '#fff'], speed: 280, grav: 600, size: 5, up: 220 });
    ripple(x, y - L.base + S.cam, true);
    st.shake(9); st.flash('no');
    S.hearts -= 1; S.combo = 0; S.queue = null;
    hud();
    S.mode = 'swim'; S.t = 0;
  };
  const respawn = () => {
    const i = S.row + 1;
    if (i < N) rows[i] = makeRow(i);
    if (S.row >= 0) { const s = rows[S.row].stones[S.side]; s.sink = 0; s.crack = 0; }
    if (S.hearts <= 0) { end(false); return; }
    fx('heart');
    S.mode = 'idle';
    resetTimer();
  };

  const tapStone = (k) => {
    const i = S.row + 1;
    const r = rows[i];
    const s = r.stones[k];
    if (!s) return;
    const from = [pX(), pWY()];
    S.jump = { from, to: [stoneX(r, s), rowY(i)], t: 0, d: 0.3, row: i, side: k, ok: s.ok };
    S.mode = 'jump';
    fx('jump');
  };
  const bonk = () => { // 🐸 개구리가 뛰는 중에 뛰면 꽝 → 제자리로
    const J = S.jump;
    S.mode = 'bonk'; S.bk = { from: J.from, x: J.from[0] + (J.to[0] - J.from[0]) * 0.45, t: 0 };
    S.combo = 0; S.score = Math.max(0, S.score - 30); S.bonks += 1; S.queue = null;
    fx('bonk'); fx('croak'); vibrate(60); st.shake(5);
    st.pop(st.W / 2, sy(rowY(J.row)) - 70, '개굴! 🐸 꽝! 쉴 때 건너요', '#9BF07C', true);
    hud();
  };
  const timeUp = () => {
    const i = S.row + 1;
    const r = rows[i];
    const good = r.stones.find((s) => s.ok).it;
    S.total += 1;
    wrongNote(good, '시간 초과', r.m);
    toast({ title: `⏰ 시간 초과! 정답 돌: ${plainText(good.text)}`, body: good.x || WHY[r.m], kind: 'no', ms: 2200 });
    fx('timeup');
    if (S.row >= 0) { rows[S.row].stones[S.side].crack = 0.01; S.mode = 'sink'; S.t = 0; }
    else splash(pX(), sy(0) - 10);
  };

  const colOf = (r, x) => { const n = r.stones.length; let best = 0; let bd = 1e9; r.stones.forEach((s, k) => { const d = Math.abs(stoneX(r, s) - x); if (d < bd) { bd = d; best = k; } }); return n ? best : -1; };
  st.canvas.addEventListener('pointerdown', (e) => {
    if (st.paused) return;
    const rc = st.canvas.getBoundingClientRect();
    const x = e.clientX - rc.left; const y = e.clientY - rc.top;
    if (S.mode === 'jump' && S.jump && !S.jump.goal && S.jump.ok) { // 점프 중 미리 누르기 → 착지하자마자 다음 칸
      const ni = S.jump.row + 1;
      if (ni < N) S.queue = { row: ni, col: colOf(rows[ni], x) };
      return;
    }
    if (S.mode !== 'idle') return;
    const i = S.row + 1;
    if (i >= N) return;
    if (y > sy(pWY()) + 20) return; // 내 발밑보다 아래는 무시
    tapStone(colOf(rows[i], x));
  });

  /* ---------- 그리기 ---------- */
  const rnd = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const water = (g, t) => {
    const { W, H } = st;
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#0B7E9A'); gr.addColorStop(0.5, '#1FAFC4'); gr.addColorStop(1, '#168FAA');
    g.fillStyle = gr; g.fillRect(-20, -20, W + 40, H + 40);
    // 반짝이는 빛 무늬 (물속 햇빛)
    for (let k = 0; k < 14; k++) {
      const x = ((rnd(k) * W + t * (8 + rnd(k + 3) * 10)) % (W + 120)) - 60;
      const y = ((rnd(k + 9) * H * 1.3 - S.cam * 0.35) % (H + 80) + H + 80) % (H + 80) - 40;
      g.fillStyle = `rgba(255,255,255,${0.05 + 0.04 * Math.sin(t * 2 + k)})`;
      g.beginPath(); g.ellipse(x, y, 46 + rnd(k + 5) * 30, 12 + rnd(k + 7) * 6, 0.2, 0, Math.PI * 2); g.fill();
    }
    // 물결
    g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 2.5; g.lineCap = 'round';
    const off = (-S.cam * 0.6) % 52;
    for (let y = -52 + off; y < H + 52; y += 52) {
      for (let x = ((Math.floor((y - off) / 52) % 2) * 70) - 40 + ((t * 16) % 140); x < W + 70; x += 140) {
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10, y - 5, x + 20, y); g.quadraticCurveTo(x + 30, y + 5, x + 40, y); g.stroke();
      }
    }
    // 물고기 그림자
    for (let k = 0; k < S.fish; k++) {
      const sp = 22 + rnd(k + 20) * 18; const dir = k % 2 ? 1 : -1;
      let x = (rnd(k + 30) * W + dir * t * sp) % (W + 80); if (x < 0) x += W + 80; x -= 40;
      const y = ((rnd(k + 40) * H - S.cam * 0.5) % H + H) % H;
      g.save(); g.translate(x, y); g.scale(dir, 1); g.fillStyle = 'rgba(8,60,80,.28)';
      g.beginPath(); g.ellipse(0, 0, 16, 6, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(-14, 0); g.lineTo(-24, -6 + Math.sin(t * 10 + k) * 2); g.lineTo(-24, 6 + Math.sin(t * 10 + k) * 2); g.closePath(); g.fill(); g.restore();
    }
  };
  /** 연잎 (줄 사이 물 위 · 세상 좌표에 붙어 있음) */
  const lilies = (g, t) => {
    const i0 = Math.max(-2, S.row - 4); const i1 = Math.min(N + 1, S.row + 4);
    for (let i = i0; i <= i1; i++) {
      const wy = rowY(i) + L.gap * 0.5; const y = sy(wy);
      if (y < -40 || y > st.H + 40) continue;
      for (let k = 0; k < 2; k++) {
        if (rnd(i * 7 + k) < 0.35) continue;
        const x = L.bank + 18 + rnd(i * 13 + k) * (st.W - L.bank * 2 - 36);
        const r = 13 + rnd(i * 3 + k) * 9; const a = rnd(i + k * 5) * 6 + Math.sin(t * 0.8 + i) * 0.08;
        g.fillStyle = '#3FA45B'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, a + 0.35, a + Math.PI * 2 - 0.05); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(20,80,40,.5)'; g.lineWidth = 1.5; g.stroke();
        g.fillStyle = 'rgba(180,240,170,.35)'; g.beginPath(); g.ellipse(x - r * 0.3, y - r * 0.3, r * 0.35, r * 0.18, -0.6, 0, Math.PI * 2); g.fill();
        if (rnd(i * 11 + k) > 0.6) { g.fillStyle = '#FF9EC4'; for (let q = 0; q < 5; q++) { const qa = (q / 5) * Math.PI * 2 + t * 0.2; g.beginPath(); g.ellipse(x + Math.cos(qa) * 4, y + Math.sin(qa) * 4, 4, 2.2, qa, 0, Math.PI * 2); g.fill(); } g.fillStyle = '#FFE08A'; g.beginPath(); g.arc(x, y, 2.4, 0, Math.PI * 2); g.fill(); }
      }
    }
  };
  /** 양쪽 강둑: 꽃 · 갈대 · 조약돌 (세상 좌표에 붙어서 같이 내려감) */
  const banks = (g, t) => {
    const { W, H } = st; const bw = L.bank;
    [0, 1].forEach((side) => {
      g.beginPath();
      const edge = (y) => bw + Math.sin((y - sy(0)) * 0.035) * 4;
      if (!side) { g.moveTo(-10, -10); for (let y = -10; y <= H + 10; y += 10) g.lineTo(edge(y), y); g.lineTo(-10, H + 10); }
      else { g.moveTo(W + 10, -10); for (let y = -10; y <= H + 10; y += 10) g.lineTo(W - edge(y), y); g.lineTo(W + 10, H + 10); }
      g.closePath();
      g.fillStyle = '#EAD9A8'; g.fill(); // 모래 테
      g.save(); g.translate(side ? 5 : -5, 0); g.fillStyle = '#6CC65A'; g.fill(); g.restore();
    });
    const step = 46; const top = S.cam - L.base - step; const k0 = Math.floor(top / step);
    for (let k = k0; k < k0 + Math.ceil(H / step) + 3; k++) {
      [0, 1].forEach((side) => {
        const n = k * 2 + side; const y = sy(k * step) + rnd(n) * 20; const x = side ? W - bw * (0.25 + rnd(n + 1) * 0.35) : bw * (0.25 + rnd(n + 1) * 0.35);
        const kind = rnd(n + 2);
        if (kind < 0.35) { g.fillStyle = ['#FF9EC4', '#FFE08A', '#fff', '#B9A2FF'][Math.floor(rnd(n + 3) * 4)]; for (let q = 0; q < 4; q++) { g.beginPath(); g.arc(x + Math.cos(q * 1.57) * 3, y + Math.sin(q * 1.57) * 3, 2.6, 0, Math.PI * 2); g.fill(); } g.fillStyle = '#E8A04F'; g.beginPath(); g.arc(x, y, 1.8, 0, Math.PI * 2); g.fill(); }
        else if (kind < 0.6) { const sw = Math.sin(t * 1.5 + n) * 2; g.strokeStyle = '#3F8A3A'; g.lineWidth = 2; for (let q = -1; q <= 1; q++) { g.beginPath(); g.moveTo(x + q * 3, y + 6); g.quadraticCurveTo(x + q * 4, y - 6, x + q * 5 + sw, y - 16); g.stroke(); } g.fillStyle = '#8A5A34'; g.beginPath(); g.ellipse(x + sw, y - 16, 2.5, 5, 0, 0, Math.PI * 2); g.fill(); }
        else if (kind < 0.75) { g.fillStyle = '#9AA4AE'; g.beginPath(); g.ellipse(x, y, 6, 4, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(x - 2, y - 1.5, 2.5, 1.2, 0, 0, Math.PI * 2); g.fill(); }
        else { g.fillStyle = '#4FAE4A'; g.beginPath(); g.arc(x - 4, y, 6, 0, Math.PI * 2); g.arc(x + 4, y, 6, 0, Math.PI * 2); g.arc(x, y - 4, 6, 0, Math.PI * 2); g.fill(); }
      });
    }
  };
  const island = (g, y, top, t) => {
    const { W } = st;
    g.fillStyle = 'rgba(255,255,255,.35)';
    g.beginPath(); g.ellipse(W / 2, y + (top ? 18 : -14), W * 0.62, 36, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#EAD9A8';
    g.beginPath();
    if (top) { g.moveTo(-20, y + 16); g.quadraticCurveTo(W / 2, y - 34, W + 20, y + 16); g.lineTo(W + 20, y - 900); g.lineTo(-20, y - 900); }
    else { g.moveTo(-20, y - 16); g.quadraticCurveTo(W / 2, y + 34 - 70, W + 20, y - 16); g.lineTo(W + 20, y + 900); g.lineTo(-20, y + 900); }
    g.closePath(); g.fill();
    g.fillStyle = '#8FD86A';
    g.beginPath();
    if (top) { g.moveTo(-20, y + 6); g.quadraticCurveTo(W / 2, y - 44, W + 20, y + 6); g.lineTo(W + 20, y - 900); g.lineTo(-20, y - 900); }
    else { g.moveTo(-20, y - 6); g.quadraticCurveTo(W / 2, y + 44 - 70, W + 20, y - 6); g.lineTo(W + 20, y + 900); g.lineTo(-20, y + 900); }
    g.closePath(); g.fill(); g.strokeStyle = '#4E9E3E'; g.lineWidth = 3; g.stroke();
    for (let k = 0; k < 9; k++) { const x = (k + 0.5) * (W / 9); g.fillStyle = k % 2 ? '#7CCB58' : '#6ABF4B'; g.beginPath(); g.ellipse(x, y + (top ? -34 : 30) - (k % 2) * 8, 15, 8, 0, 0, Math.PI * 2); g.fill(); }
    if (top) { // 도착 섬: 야자수 두 그루
      [[0.14, 1], [0.32, -1]].forEach(([fx0, d]) => {
        const x = W * fx0; const by0 = y - 40;
        g.strokeStyle = '#8A5A34'; g.lineWidth = 6; g.beginPath(); g.moveTo(x, by0); g.quadraticCurveTo(x + d * 8, by0 - 40, x + d * 4, by0 - 72); g.stroke();
        for (let q = 0; q < 5; q++) { const a = -Math.PI / 2 + (q - 2) * 0.62 + Math.sin(t * 1.4 + q) * 0.06; g.fillStyle = q % 2 ? '#3FA45B' : '#4FBF6A'; g.beginPath(); g.ellipse(x + d * 4 + Math.cos(a) * 20, by0 - 72 + Math.sin(a) * 12 + 6, 22, 7, a, 0, Math.PI * 2); g.fill(); }
      });
    }
  };
  const flag = (g, x, y, t) => {
    g.strokeStyle = '#5B3A1E'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 88); g.stroke();
    g.fillStyle = '#C9A84C'; g.strokeStyle = '#0D2144'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x, y - 88);
    const w = Math.sin(t * 5) * 5;
    g.quadraticCurveTo(x + 26, y - 92 + w, x + 52, y - 80); g.quadraticCurveTo(x + 26, y - 70 - w, x, y - 60); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#0D2144'; g.font = '16px Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GOAL', x + 24, y - 76);
  };
  const ripples = (g, dt) => {
    for (let k = S.rip.length - 1; k >= 0; k--) {
      const R = S.rip[k]; R.t += dt; const life = R.big ? 1.1 : 0.8;
      if (R.t > life) { S.rip.splice(k, 1); continue; }
      const y = sy(R.wy) + L.sh * 0.42; const a = 1 - R.t / life;
      [0, 0.25].forEach((d) => { const q = Math.max(0, R.t - d); const rr = (R.big ? 30 : L.sw * 0.4) + q * (R.big ? 120 : 90); g.strokeStyle = `rgba(255,255,255,${a * 0.6})`; g.lineWidth = 3; g.beginPath(); g.ellipse(R.x, y, rr, rr * 0.3, 0, 0, Math.PI * 2); g.stroke(); });
    }
  };
  const stone = (g, r, s, i, alpha, t, isNext) => {
    const x = stoneX(r, s);
    let y = sy(rowY(i)) + Math.sin(t * 1.6 + s.bob) * 2 + s.dip * 7;
    const sw = swOf(r); const { sh } = L;
    if (s.sink) y += s.sink * sh * 1.1;
    g.save();
    g.globalAlpha = alpha * (s.sink ? Math.max(0, 1 - s.sink) : 1);
    const pulse = isNext ? 0.5 + 0.5 * Math.sin(t * 5) : 0;
    // 물 테 · 그림자
    g.fillStyle = 'rgba(255,255,255,.3)';
    g.beginPath(); g.ellipse(x, y + sh * 0.44, sw * 0.6, sh * 0.24, 0, 0, Math.PI * 2); g.fill();
    if (isNext) { g.fillStyle = `rgba(255,236,150,${0.18 + pulse * 0.2})`; roundRect(g, x - sw / 2 - 7, y - sh / 2 - 7, sw + 14, sh + 18, 30); g.fill(); }
    // 옆면 · 윗면
    roundRect(g, x - sw / 2, y - sh / 2 + 10, sw, sh, 26); g.fillStyle = '#4E5D69'; g.fill();
    roundRect(g, x - sw / 2, y - sh / 2, sw, sh - 4, 26);
    const passed = r.done;
    const mine = passed && s === r.stones[r.pick];
    const gr = g.createLinearGradient(0, y - sh / 2, 0, y + sh / 2);
    gr.addColorStop(0, mine ? '#FFFFFF' : '#FFFCF3'); gr.addColorStop(1, '#E3D8C3');
    g.fillStyle = gr; g.fill();
    const p = byName[s.it.pos];
    g.lineWidth = isNext ? 3.5 : 3; g.strokeStyle = mine ? p.color : isNext ? `rgba(201,150,40,${0.7 + pulse * 0.3})` : '#2E3D4A'; g.stroke();
    // 이끼 · 반짝 · 점무늬
    g.fillStyle = 'rgba(95,170,80,.55)'; g.beginPath(); g.ellipse(x - sw / 2 + 16, y + sh / 2 - 12, 12, 6, 0.3, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.75)'; roundRect(g, x - sw / 2 + 14, y - sh / 2 + 6, sw * 0.32, 6, 3); g.fill();
    g.fillStyle = 'rgba(120,105,80,.18)'; [[0.36, -0.2], [0.4, 0.22], [-0.3, 0.28]].forEach(([a, b]) => { g.beginPath(); g.arc(x + a * sw, y + b * sh, 2.4, 0, Math.PI * 2); g.fill(); });
    // 금 (틀린 돌)
    if (s.crack) {
      g.strokeStyle = '#2E3D4A'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(x - 6, y - sh / 2); g.lineTo(x + 8, y - 8); g.lineTo(x - 10, y + 6); g.lineTo(x + 4, y + sh / 2 - 6);
      g.moveTo(x + 8, y - 8); g.lineTo(x + sw * 0.25, y - 2); g.stroke();
    }
    // 글자 (크게 · 진하게)
    const tw = sw - 18;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const it = s.it;
    if (it.s) sentence(g, it.s, x, y - (passed ? 7 : 0), tw, sh - 20);
    else {
      const hasIcon = lv === 1 && it.icon;
      const hasHint = lv === 1 && it.hint;
      const big = r.stones.length === 3 ? 26 : 32;
      const f = fitText(g, plainText(it.text), tw, { size: lv === 1 ? big - 2 : big, minSize: 14, maxLines: 2 });
      const ty = y - (hasHint ? 10 : 0) + (hasIcon ? 9 : 0) - (passed ? 7 : 0);
      if (hasIcon) { g.font = '22px sans-serif'; g.fillText(it.icon, x, y - sh / 2 + 16); }
      g.font = `${f.size}px Jua, sans-serif`;
      g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineJoin = 'round';
      f.lines.forEach((l, k) => { const yy = ty + (k - (f.lines.length - 1) / 2) * f.size * 1.05; g.strokeText(l, x, yy); g.fillStyle = '#141B29'; g.fillText(l, x, yy); });
      if (hasHint) { g.font = '13px "Noto Sans KR", sans-serif'; g.fillStyle = '#4A5260'; g.fillText(it.hint, x, y + sh / 2 - 17); }
    }
    // 지나온 돌: 품사 꼬리표 (복습)
    if (passed) {
      const label = posTag(it.pos);
      g.font = '14px Jua, sans-serif';
      const w = g.measureText(label).width + 16;
      roundRect(g, x - w / 2, y + sh / 2 - 23, w, 20, 10); g.fillStyle = p.color; g.fill();
      g.fillStyle = '#fff'; g.fillText(label, x, y + sh / 2 - 13);
    }
    g.restore();
  };
  /** 고등 모드: 문장 카드 (밑줄 단어 강조) */
  const sentence = (g, s, x, y, maxW, maxH) => {
    const toks = tokens(s);
    let size = 19;
    let lines;
    for (; size >= 12; size -= 1) {
      g.font = `${size}px "Noto Sans KR", sans-serif`;
      lines = [[]]; let w = 0;
      const sp = g.measureText(' ').width;
      toks.forEach((t) => {
        g.font = `${t.u ? '900 ' : ''}${size}px "Noto Sans KR", sans-serif`;
        const tw = g.measureText(t.w).width;
        const gap = w && !t.glue ? sp : 0;
        if (w && !t.glue && w + gap + tw > maxW) { lines.push([]); w = 0; }
        lines[lines.length - 1].push({ ...t, tw }); w += (w && !t.glue ? sp : 0) + tw;
      });
      if (lines.length * size * 1.3 <= maxH) break;
    }
    const lh = size * 1.3;
    lines.forEach((ln, k) => {
      g.font = `${size}px "Noto Sans KR", sans-serif`;
      const sp = g.measureText(' ').width;
      const total = ln.reduce((a, t, j) => a + t.tw + (j && !t.glue ? sp : 0), 0);
      let cx = x - total / 2;
      const ly = y + (k - (lines.length - 1) / 2) * lh;
      ln.forEach((t, j) => {
        if (j && !t.glue) cx += sp;
        g.font = `${t.u ? '900 ' : ''}${size}px "Noto Sans KR", sans-serif`;
        g.textAlign = 'left';
        if (t.u) { g.fillStyle = '#FFE58A'; g.fillRect(cx - 2, ly - size * 0.62, t.tw + 4, size * 1.2); }
        g.fillStyle = '#141B29'; g.fillText(t.w, cx, ly);
        if (t.u) { g.fillRect(cx, ly + size * 0.55, t.tw, 2); }
        cx += t.tw;
      });
    });
    g.textAlign = 'center';
  };
  /** 공중 보너스 (⭐ · ❤) — 맞는 돌을 밟으면 얻음 */
  const bonusIcon = (g, r, i, t) => {
    if (!r.bonus || r.done) return;
    const x = st.W / 2; const y = sy(rowY(i)) - L.sh * 0.95 + Math.sin(t * 3 + i) * 5;
    g.fillStyle = r.bonus === 'star' ? 'rgba(255,224,138,.35)' : 'rgba(255,158,196,.35)';
    g.beginPath(); g.arc(x, y, 17 + Math.sin(t * 6) * 2, 0, Math.PI * 2); g.fill();
    g.font = '24px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(r.bonus === 'star' ? '⭐' : '❤️', x, y);
  };
  /** 🐸 개구리: 강둑에서 쉬다가(웅크림 = 곧 뜀!) 강을 가로질러 펄쩍 */
  const frog = (g, r, i, t) => {
    const f = r.frog; if (!f) return;
    const x = frogX(f); let y = sy(rowY(i)) - 6;
    let sq = 1;
    if (f.state === 'hop') y -= Math.sin(f.k * Math.PI) * (L.sh * 0.9 + 40);
    if (f.state === 'crouch') sq = 0.78 + Math.sin(t * 30) * 0.04;
    const dir = f.state === 'hop' ? (f.side ? -1 : 1) : (f.side ? -1 : 1);
    const z = 1.05;
    g.save(); g.translate(x, y);
    g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(0, (f.state === 'hop' ? Math.sin(f.k * Math.PI) * (L.sh * 0.9 + 40) : 0) + 12, 16, 5, 0, 0, Math.PI * 2); g.fill();
    g.scale(dir * z, sq * z);
    g.strokeStyle = '#1F5A2A'; g.lineWidth = 2.5;
    // 다리
    g.fillStyle = '#5DBB4A';
    if (f.state === 'hop') { g.beginPath(); g.ellipse(-14, 10, 14, 4, -0.4, 0, Math.PI * 2); g.fill(); g.stroke(); }
    else { g.beginPath(); g.ellipse(-10, 9, 9, 6, 0, 0, Math.PI * 2); g.fill(); g.stroke(); }
    // 몸
    g.fillStyle = '#6FD15A'; g.beginPath(); g.ellipse(0, 0, 17, 13, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#E9F7C8'; g.beginPath(); g.ellipse(4, 5, 10, 6, 0, 0, Math.PI * 2); g.fill();
    // 눈
    [[-4, -12], [8, -12]].forEach(([ex, ey]) => { g.fillStyle = '#6FD15A'; g.beginPath(); g.arc(ex, ey, 6, 0, Math.PI * 2); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(ex, ey, 4, 0, Math.PI * 2); g.fill(); g.fillStyle = '#122'; g.beginPath(); g.arc(ex + 1, ey, 2, 0, Math.PI * 2); g.fill(); });
    g.strokeStyle = '#1F5A2A'; g.beginPath(); g.arc(6, 1, 5, 0.2, Math.PI - 0.6); g.stroke();
    g.fillStyle = 'rgba(255,120,140,.5)'; g.beginPath(); g.arc(12, 2, 2.5, 0, Math.PI * 2); g.fill();
    g.restore();
    // 곧 뛴다! (웅크림) · 쉬는 중
    const next = i === S.row + 1;
    if (next && f.state === 'crouch') { g.font = '22px Jua, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#FF5A5A'; g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeText('❗', x, y - 34); g.fillText('❗', x, y - 34); }
    if (next && f.state === 'hop') { g.globalAlpha = 0.18 + 0.1 * Math.sin(t * 20); g.fillStyle = '#FF5A5A'; g.fillRect(L.bank, sy(rowY(i)) - L.sh / 2 - 10, st.W - L.bank * 2, L.sh + 20); g.globalAlpha = 1; }
  };
  const player = (g, x, y, t) => {
    let im = poses?.idle; let sx = 1; let syy = 1;
    if (S.mode === 'jump') { const k = S.jump.t / S.jump.d; im = k < 0.7 ? poses?.jump : poses?.land; sx = k < 0.5 ? 0.9 : 1; syy = k < 0.5 ? 1.12 : 1; }
    if (S.mode === 'bonk') im = poses?.land || im;
    if (S.mode === 'win') im = poses?.cheer || im;
    if (S.mode === 'idle') { const b = Math.sin(t * 3) * 0.03; sx = 1 + b; syy = 1 - b; }
    if (S.landT > 0) { sx = 1.16; syy = 0.84; }
    const h = L.ph;
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(x, y + 2, h * 0.32, 7, 0, 0, Math.PI * 2); g.fill();
    if (S.mode === 'bonk') { g.font = '22px sans-serif'; g.textAlign = 'center'; g.fillText('💫', x + Math.sin(t * 12) * 10, y - h - 6); }
    if (!im) {
      g.fillStyle = '#FFD84D'; g.strokeStyle = '#0D2144'; g.lineWidth = 3;
      g.beginPath(); g.arc(x, y - h * 0.4, h * 0.3, 0, Math.PI * 2); g.fill(); g.stroke();
      return;
    }
    const k = poses.k || 1;
    const dh = h * k; const dw = (im.width / im.height) * dh;
    g.save(); g.translate(x, y); g.scale(sx, syy);
    g.drawImage(im, -dw / 2, -dh + 4, dw, dh);
    g.restore();
  };
  const swimmer = (g, x, y, t) => {
    const bob = Math.sin(t * 6) * 3;
    const h = L.ph;
    const ty = y - h * 0.32 + bob;
    g.save();
    g.beginPath(); g.rect(x - h, ty - h * 2, h * 2, h * 2 + 4); g.clip();
    const im = poses?.cheer || poses?.idle;
    if (im) { const k = poses.k || 1; const dh = h * k; const dw = (im.width / im.height) * dh; g.drawImage(im, x - dw / 2, ty - dh * 0.6, dw, dh); }
    g.restore();
    g.lineWidth = 11;
    for (let k = 0; k < 8; k++) { g.strokeStyle = k % 2 ? '#fff' : '#F0643C'; g.beginPath(); g.ellipse(x, ty, h * 0.36, h * 0.13, 0, (k / 8) * Math.PI * 2, ((k + 1) / 8) * Math.PI * 2); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(x, ty + 8, h * 0.55, 8, 0, 0, Math.PI * 2); g.fill();
  };

  /* 갱신 */
  const update = (dt) => {
    S.landT = Math.max(0, (S.landT || 0) - dt);
    rows.forEach((r) => r.stones.forEach((s) => { if (s.crack && s.crack < 1) s.crack = Math.min(1, s.crack + dt * 4); if (s.dip) s.dip = Math.max(0, s.dip - dt * 4); }));
    // 개구리
    for (let i = Math.max(0, S.row - 1); i <= Math.min(N - 1, S.row + 3); i++) {
      const f = rows[i].frog; if (!f || S.mode === 'ready') continue;
      f.t -= dt;
      if (f.state === 'rest' && f.t <= 0) { f.state = 'crouch'; f.t = lv === 1 ? 0.6 : 0.45; if (i === S.row + 1) fx('croak'); }
      else if (f.state === 'crouch' && f.t <= 0) { f.state = 'hop'; f.t = f.d = lv === 1 ? 0.95 : 0.8; f.k = 0; fx('hop'); }
      else if (f.state === 'hop') { f.k = 1 - Math.max(0, f.t) / f.d; if (f.t <= 0) { f.state = 'rest'; f.side = 1 - f.side; f.k = 0; f.t = (lv === 1 ? 1.6 : 1.1) + Math.random() * 0.9; if (i === S.row + 1) ripple(frogX(f), rowY(i), false); } }
    }
    if (S.mode === 'idle') {
      S.timer -= dt;
      $('bgT').style.width = `${Math.max(0, S.timer / S.limit) * 100}%`;
      $('bgT').classList.toggle('hurry', S.timer < 1.5);
      if (S.timer <= 0) timeUp();
    } else if (S.mode === 'jump') {
      const J = S.jump;
      J.t += dt;
      if (!J.goal) J.to[0] = stoneX(rows[J.row], rows[J.row].stones[J.side]); // 흔들리는 돌 따라가기
      if (!J.goal && rows[J.row].frog?.state === 'hop' && J.t < J.d * 0.85) { bonk(); return; }
      if (S.combo >= 10) S.trail.push({ x: J.from[0] + (J.to[0] - J.from[0]) * (J.t / J.d), wy: J.from[1] + (J.to[1] - J.from[1]) * (J.t / J.d), lift: Math.sin((J.t / J.d) * Math.PI) * 70, t: 0 });
      if (J.t >= J.d) {
        if (J.goal) { S.row = N; S.mode = 'win'; S.landT = 0.15; fx('land'); end(true); return; }
        S.row = J.row; S.side = J.side;
        rows[J.row].pick = J.side;
        S.landT = 0.12;
        if (J.ok) land();
        else {
          const r = rows[J.row]; const s = r.stones[J.side];
          s.crack = 0.01; s.dip = 1; fx('crack'); S.queue = null;
          const good = r.stones.find((z) => z.ok).it;
          S.total += 1;
          wrongNote(s.it, r.m, s.it.pos);
          toast({ title: `${plainText(s.it.text)} → ${posTag(s.it.pos)}`, body: `${s.it.x || WHY[s.it.pos]} · 이번 정답 돌: ${plainText(good.text)}`, kind: 'no', ms: 2200 });
          S.mode = 'sink'; S.t = 0; S.back = true;
        }
      }
    } else if (S.mode === 'bonk') {
      S.bk.t += dt;
      if (S.bk.t >= 0.55) { S.mode = 'idle'; S.landT = 0.12; }
    } else if (S.mode === 'sink') {
      S.t += dt;
      const s = rows[S.row].stones[S.side];
      if (S.t > 0.25 && !s.sink) st.burst(pX(), sy(pWY()), { n: 14, colors: ['#8A96A2', '#C9C2B2', '#5F6E7A'], speed: 160, grav: 500, size: 5 });
      if (S.t > 0.25) s.sink = Math.min(1, (S.t - 0.25) * 2.4);
      if (S.t > 0.55) splash(pX(), sy(pWY()));
    } else if (S.mode === 'swim') {
      S.t += dt;
      if (S.t > 1.1) {
        if (S.back) {
          rows[S.row].stones[S.side].sink = 0; rows[S.row].stones[S.side].crack = 0; rows[S.row].pick = -1; rows[S.row].done = false;
          S.row -= 1; S.side = S.row >= 0 ? rows[S.row].pick : 0; S.back = false;
        }
        respawn();
      }
    } else if (S.mode === 'win') {
      S.fire -= dt;
      if (S.fire <= 0) {
        S.fire = 0.28;
        const cs = ['#C8372D', '#1F5FB8', '#E4801A', '#6A3FA0', '#2E8B57', '#FFE08A'];
        st.burst(st.W * (0.15 + Math.random() * 0.7), st.H * (0.12 + Math.random() * 0.3), { n: 26, colors: [cs[Math.floor(Math.random() * 6)], '#fff'], speed: 260, grav: 140, size: 4, life: 1.1 });
        fx('boom');
      }
    }
    S.trail.forEach((p) => { p.t += dt; }); S.trail = S.trail.filter((p) => p.t < 0.45);
    // 카메라
    let target = pWY();
    if (S.mode === 'jump') { const J = S.jump; target = J.from[1] + (J.to[1] - J.from[1]) * Math.min(1, J.t / J.d); }
    if (S.mode === 'win') target = rowY(N) + 60;
    S.cam += (target - S.cam) * Math.min(1, dt * 7);
  };

  const draw = (g, dt, t) => {
    water(g, t);
    lilies(g, t);
    ripples(g, dt);
    banks(g, t);
    const goalY = sy(rowY(N) + L.gap * 0.45);
    if (goalY > -60) { island(g, goalY, true, t); flag(g, st.W * 0.86, goalY - 18, t); }
    if (sy(0) < st.H + 120) island(g, sy(0) + 34, false, t);
    const cur = S.row + 1;
    for (let i = Math.max(0, cur - 3); i <= Math.min(N - 1, cur + 1); i++) {
      const r = rows[i];
      const a = i < cur ? 0.88 : i === cur ? 1 : 0.42;
      r.stones.forEach((s) => stone(g, r, s, i, a, t, i === cur && (S.mode === 'idle' || S.mode === 'jump' || S.mode === 'bonk')));
      if (i >= cur) bonusIcon(g, r, i, t);
    }
    for (let i = Math.max(0, cur - 1); i <= Math.min(N - 1, cur + 1); i++) frog(g, rows[i], i, t);
    // 정령 댄스 (도착)
    if (S.mode === 'win') {
      SPIRITS.forEach((sp, k) => { const im = spiritImgs[sp.id]; if (im) drawSpiritSimple(g, im, st.W * (0.14 + k * 0.18), goalY - 60 - (k % 2) * 26, 58, t, k); });
    }
    // 피버 꼬리
    S.trail.forEach((p, k) => { const a = 1 - p.t / 0.45; g.fillStyle = `hsla(${(k * 40 + t * 300) % 360},90%,70%,${a * 0.8})`; g.beginPath(); g.arc(p.x, sy(p.wy) - p.lift - L.ph * 0.4, 7 * a + 2, 0, Math.PI * 2); g.fill(); });
    // 플레이어
    let px = pX(); let py = sy(pWY()) - L.sh * 0.08;
    if (S.mode === 'jump') {
      const J = S.jump; const k = Math.min(1, J.t / J.d);
      px = J.from[0] + (J.to[0] - J.from[0]) * k;
      py = sy(J.from[1] + (J.to[1] - J.from[1]) * k) - Math.sin(k * Math.PI) * 70 - L.sh * 0.08;
    }
    if (S.mode === 'bonk') { // 개구리에 부딪혀 튕겨 돌아옴
      const k = Math.min(1, S.bk.t / 0.55); const out = k < 0.4 ? k / 0.4 : 1 - (k - 0.4) / 0.6;
      px = S.bk.from[0] + (S.bk.x - S.bk.from[0]) * out;
      py = sy(S.bk.from[1] - out * L.gap * 0.4) - Math.sin(out * Math.PI * 0.5) * 60 - L.sh * 0.08;
    }
    if (S.mode === 'win') { px = st.W / 2; py = sy(rowY(N) - 30) - Math.abs(Math.sin(t * 6)) * 18; }
    if (S.mode === 'sink' && S.row >= 0) py += rows[S.row].stones[S.side].sink * L.sh * 0.9;
    if (S.mode === 'swim') swimmer(g, px, sy(pWY()) + 10, t);
    else player(g, px, py, t);
    st.drawFx(dt);
  };

  /* 시작 */
  st.loop(update, draw);
  if (import.meta.env.DEV) window.__bridge = { S, rows, L, st, stoneX, sy, rowY, tapStone, pWY }; // 개발용 (자동 점검 스크립트)
  await countdown(st.play);
  S.mode = 'idle'; S.start = st.t;
  st.noPause = false;
  resetTimer();
  return done;
}

/** 캔버스 정령 (가볍게 통통) */
function drawSpiritSimple(g, imgs, x, y, size, t, k) {
  const h = Math.abs(Math.sin(t * 6 + k));
  const im = imgs.joy || imgs.idle;
  g.save(); g.translate(x, y - h * 22); g.rotate(Math.sin(t * 6 + k) * 0.2);
  g.drawImage(im, -size / 2, -size * 0.9, size, size);
  g.restore();
}
