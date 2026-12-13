// 🌉 ① 품사 징검다리 — 미션 품사의 돌만 밟고 강을 건넌다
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
    const good = draw1(m);
    const others = missions.filter((p) => p !== m && (by[p] || []).length);
    const wp = others[Math.floor(Math.random() * others.length)];
    const bad = draw1(wp, good.text);
    const stones = shuffle([{ it: good, ok: true }, { it: bad, ok: false }]);
    stones.forEach((s, k) => { s.side = k; s.jit = (Math.random() - 0.5) * 22; s.crack = 0; s.sink = 0; s.bob = Math.random() * 6; });
    return { m, stones, done: false, pick: -1 };
  };

  /* 소개 → 카운트다운 */
  const lead = SPIRITS.find((s) => s.id === 'whiri') ? 'whiri' : SPIRITS[0]?.id;
  const go = await showIntro(root, {
    game: ID, level: lv, spirit: lead,
    say: '미션 품사의 돌만 밟아! 틀린 돌은 풍덩~',
    rules: [
      `위에 나온 미션 품사의 돌을 톡! (${every}칸마다 미션이 바뀌어요)`,
      `틀린 돌을 밟거나 시간이 다 되면 풍덩 — 하트가 줄어요 (❤ ${maxHearts}개)`,
      `돌 ${N}줄을 건너 반대편 섬에 도착하면 성공!`,
    ],
    extra: lv === 1 ? '초등 모드: 단어 아래 한글 뜻과 그림이 나와요.' : lv === 3 ? '고등 모드: 문장 속 밑줄 단어의 품사를 보세요. 같은 단어도 자리에 따라 품사가 바뀌어요!' : '',
  });
  if (!go) return 'hub';

  /* 무대 */
  const st = createStage(root, {
    theme: ID, track: 'arcBridge',
    hud: `<div class="bg-hearts" id="bgH"></div><div class="bg-prog"><i id="bgP"></i><span id="bgPn"></span></div><b class="bg-score" id="bgS">0</b>`,
  });
  st.noPause = true;
  st.layer.innerHTML = `<div class="bg-mission" id="bgM"><div class="bg-msp"></div><div class="bg-mt"><b id="bgMt"></b><small id="bgMs"></small></div><div class="bg-dots" id="bgMd"></div><div class="bg-timer"><i id="bgT"></i></div></div>`;
  const $ = (id) => st.wrap.querySelector(`#${id}`);

  /* 그림 불러오기 (실패해도 게임은 된다) */
  let poses = null;
  try { poses = await loadPoses(profile.char); } catch { poses = null; }
  const spiritImgs = {};
  Promise.all(SPIRITS.map(async (s) => { try { spiritImgs[s.id] = await loadSpiritSet(s.id, 160); } catch { /* */ } }));

  /* 상태 */
  const rows = Array.from({ length: N }, (_, i) => makeRow(i));
  const S = {
    mode: 'ready', t: 0, row: -1, side: 0.5, // row = 지금 서 있는 줄 (-1 = 출발 섬)
    hearts: maxHearts, score: 0, combo: 0, best: 0, correct: 0, total: 0, wrongs: [],
    timer: 0, limit: sec0, cam: 0, start: 0, jump: null, banner: '', fire: 0,
  };
  const L = {}; // 화면 배치
  const layout = () => {
    const { W, H } = st;
    L.sw = Math.min(W * 0.43, 230);
    L.sh = lv === 3 ? 104 : lv === 1 ? 86 : 70;
    L.base = H * 0.8;
    L.gap = Math.max(lv === 3 ? 150 : 128, Math.min(230, (L.base - 120) / 2.25));
    L.xs = [W * 0.27, W * 0.73];
    L.ph = Math.min(96, H * 0.12);
  };
  st.onResize = layout;
  layout();
  const rowY = (i) => -(i + 1) * L.gap;
  const sy = (wy) => L.base + (wy - S.cam);
  const stoneX = (r, s) => L.xs[s.side] + s.jit * (st.W / 390);
  const pX = () => (S.row < 0 || S.row >= N ? st.W / 2 : stoneX(rows[S.row], rows[S.row].stones[S.side]));
  const pWY = () => (S.row < 0 ? 0 : S.row >= N ? rowY(N) - 30 : rowY(S.row));
  S.cam = pWY();

  /* HUD */
  const hud = () => {
    $('bgH').innerHTML = Array.from({ length: maxHearts }, (_, k) => `<i class="${k < S.hearts ? '' : 'off'}">${k < S.hearts ? '❤️' : '🤍'}</i>`).join('');
    const done = Math.min(N, S.row + 1 - (S.back ? 1 : 0));
    $('bgP').style.width = `${(done / N) * 100}%`;
    $('bgPn').textContent = `${done}/${N}`;
    $('bgS').textContent = S.score.toLocaleString();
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
    if (S.mode !== 'ready') { fx('mission'); setMood(bannerSp, 'joy', 800); }
  };
  const resetTimer = () => {
    const prog = Math.max(0, S.row + 1) / N;
    S.limit = sec0 + (sec1 - sec0) * prog;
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
      lines: [`⏱ 기록 ${Math.floor(secs / 60)}분 ${secs % 60}초 · ❤ 남은 하트 ${S.hearts}개`],
      wrongs: S.wrongs,
    });
    st.destroy();
    finish(res);
  };

  /* 맞힘 / 틀림 */
  const land = () => {
    const r = rows[S.row];
    const s = r.stones[S.side];
    r.done = true;
    S.correct += 1; S.total += 1; S.combo += 1; S.best = Math.max(S.best, S.combo);
    const frac = Math.max(0, S.timer / S.limit);
    const gain = 100 + Math.min(S.combo, 10) * 10 + Math.round(frac * 50);
    S.score += gain;
    const x = stoneX(r, s); const y = sy(rowY(S.row));
    const p = byName[r.m];
    fx('land'); fx('ok');
    st.burst(x, y, { n: 18, colors: ['#BFF4FF', '#fff', p.light], speed: 200, grav: 420, size: 4, up: 80 });
    st.pop(x, y - L.ph - 10, `+${gain}`, '#FFE08A');
    st.zoom();
    if (bannerSp) setMood(bannerSp, 'joy', 600);
    comboCallout(S.combo);
    hud();
    if (S.row === N - 1) { S.jump = { from: [x, rowY(S.row)], to: [st.W / 2, rowY(N) - 30], t: 0, d: 0.6, goal: true }; S.mode = 'jump'; fx('jump'); return; }
    S.mode = 'idle';
    resetTimer();
    banner();
  };
  const splash = (x, y, why) => {
    fx('splash'); vibrate(120);
    st.burst(x, y, { n: 26, colors: ['#E6FBFF', '#9BE7F5', '#fff'], speed: 260, grav: 600, size: 5, up: 200 });
    st.shake(9); st.flash('no');
    S.hearts -= 1; S.combo = 0;
    hud();
    S.mode = 'swim'; S.t = 0; S.why = why;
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
    const from = [pX(), pWY()];
    S.jump = { from, to: [stoneX(r, s), rowY(i)], t: 0, d: 0.38, row: i, side: k, ok: s.ok };
    S.mode = 'jump';
    fx('jump');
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
    else splash(pX(), sy(0) - 10, 'time');
  };

  st.canvas.addEventListener('pointerdown', (e) => {
    if (S.mode !== 'idle' || st.paused) return;
    const rc = st.canvas.getBoundingClientRect();
    const x = e.clientX - rc.left; const y = e.clientY - rc.top;
    const i = S.row + 1;
    if (i >= N) return;
    const r = rows[i];
    const yy = sy(rowY(i));
    const pad = 14;
    let hit = -1;
    r.stones.forEach((s, k) => {
      const sx = stoneX(r, s);
      if (Math.abs(x - sx) <= L.sw / 2 + pad && y >= yy - L.sh / 2 - pad - 20 && y <= yy + L.sh / 2 + pad) hit = k;
    });
    if (hit < 0) { // 가까운 쪽 돌 (손가락이 살짝 빗나가도)
      if (Math.abs(y - yy) < L.sh) hit = x < st.W / 2 ? r.stones.findIndex((s) => s.side === 0) : r.stones.findIndex((s) => s.side === 1);
    }
    if (hit >= 0) tapStone(hit);
  });

  /* 그리기 */
  const water = (g, t) => {
    const { W, H } = st;
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#1C9DB4'); gr.addColorStop(0.55, '#2BB5C9'); gr.addColorStop(1, '#23A3BA');
    g.fillStyle = gr; g.fillRect(-20, -20, W + 40, H + 40);
    // 물결 (화면이 올라가면 같이 흐름)
    g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 3; g.lineCap = 'round';
    const off = (-S.cam * 0.6) % 46;
    for (let y = -46 + off; y < H + 46; y += 46) {
      for (let x = ((Math.floor((y - off) / 46) % 2) * 60) - 40 + ((t * 18) % 120); x < W + 60; x += 120) {
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 12, y - 6, x + 24, y); g.quadraticCurveTo(x + 36, y + 6, x + 48, y); g.stroke();
      }
    }
    // 양쪽 강둑
    g.fillStyle = '#7ED36A'; g.fillRect(-20, -20, 30, H + 40); g.fillRect(W - 10, -20, 30, H + 40);
    g.fillStyle = '#5DB64F'; g.fillRect(6, -20, 6, H + 40); g.fillRect(W - 12, -20, 6, H + 40);
  };
  const island = (g, y, top) => {
    const { W } = st;
    g.fillStyle = 'rgba(255,255,255,.35)';
    g.beginPath(); g.ellipse(W / 2, y + (top ? 18 : -14), W * 0.62, 36, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#9BE06F';
    g.beginPath();
    if (top) { g.moveTo(-20, y + 10); g.quadraticCurveTo(W / 2, y - 40, W + 20, y + 10); g.lineTo(W + 20, y - 900); g.lineTo(-20, y - 900); }
    else { g.moveTo(-20, y - 10); g.quadraticCurveTo(W / 2, y + 40 - 70, W + 20, y - 10); g.lineTo(W + 20, y + 900); g.lineTo(-20, y + 900); }
    g.closePath(); g.fill();
    g.strokeStyle = '#4E9E3E'; g.lineWidth = 4; g.stroke();
    g.fillStyle = '#7CCB58';
    for (let k = 0; k < 9; k++) { const x = (k + 0.5) * (W / 9); g.beginPath(); g.ellipse(x, y + (top ? -30 : 30) - (k % 2) * 8, 14, 7, 0, 0, Math.PI * 2); g.fill(); }
  };
  const flag = (g, x, y, t) => {
    g.strokeStyle = '#5B3A1E'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 88); g.stroke();
    g.fillStyle = '#C9A84C'; g.strokeStyle = '#0D2144'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x, y - 88);
    const w = Math.sin(t * 5) * 5;
    g.quadraticCurveTo(x + 26, y - 92 + w, x + 52, y - 80); g.quadraticCurveTo(x + 26, y - 70 - w, x, y - 60); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#0D2144'; g.font = '16px Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GOAL', x + 24, y - 76);
  };
  const stone = (g, r, s, i, alpha, t) => {
    const x = stoneX(r, s);
    let y = sy(rowY(i)) + Math.sin(t * 1.6 + s.bob) * 2;
    const { sw, sh } = L;
    if (s.sink) y += s.sink * sh * 1.1;
    g.save();
    g.globalAlpha = alpha * (s.sink ? Math.max(0, 1 - s.sink) : 1);
    // 물 테
    g.fillStyle = 'rgba(255,255,255,.28)';
    g.beginPath(); g.ellipse(x, y + sh * 0.42, sw * 0.58, sh * 0.26, 0, 0, Math.PI * 2); g.fill();
    // 옆면 · 윗면
    roundRect(g, x - sw / 2, y - sh / 2 + 9, sw, sh, 24); g.fillStyle = '#5F6E7A'; g.fill();
    roundRect(g, x - sw / 2, y - sh / 2, sw, sh - 4, 24);
    const gr = g.createLinearGradient(0, y - sh / 2, 0, y + sh / 2);
    const passed = r.done;
    const p = byName[s.it.pos];
    gr.addColorStop(0, passed && s === r.stones[r.pick] ? '#FFFFFF' : '#FBF6EA'); gr.addColorStop(1, '#DCD2BF');
    g.fillStyle = gr; g.fill();
    g.lineWidth = 3; g.strokeStyle = passed && s === r.stones[r.pick] ? p.color : '#2E3D4A'; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.7)'; roundRect(g, x - sw / 2 + 12, y - sh / 2 + 6, sw * 0.35, 6, 3); g.fill();
    // 금 (틀린 돌)
    if (s.crack) {
      g.strokeStyle = '#2E3D4A'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(x - 6, y - sh / 2); g.lineTo(x + 8, y - 8); g.lineTo(x - 10, y + 6); g.lineTo(x + 4, y + sh / 2 - 6);
      g.moveTo(x + 8, y - 8); g.lineTo(x + sw * 0.25, y - 2); g.stroke();
    }
    // 글자
    const tw = sw - 22;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const it = s.it;
    if (it.s) sentence(g, it.s, x, y - (passed ? 6 : 0), tw, sh - 18);
    else {
      const hasIcon = lv === 1 && it.icon;
      const hasHint = lv === 1 && it.hint;
      const f = fitText(g, plainText(it.text), tw, { size: lv === 1 ? 26 : 25, minSize: 14, maxLines: 2 });
      let ty = y - (hasHint ? 10 : 0) + (hasIcon ? 8 : 0) - (passed ? 6 : 0);
      if (hasIcon) { g.font = '20px sans-serif'; g.fillText(it.icon, x, y - sh / 2 + 14); }
      g.font = `${f.size}px Jua, sans-serif`; g.fillStyle = '#1C2433';
      f.lines.forEach((l, k) => g.fillText(l, x, ty + (k - (f.lines.length - 1) / 2) * f.size * 1.05));
      if (hasHint) { g.font = '13px "Noto Sans KR", sans-serif'; g.fillStyle = '#5A6472'; g.fillText(it.hint, x, y + sh / 2 - 16); }
    }
    // 지나온 돌: 품사 꼬리표 (복습)
    if (passed) {
      const label = posTag(it.pos);
      g.font = '14px Jua, sans-serif';
      const w = g.measureText(label).width + 16;
      roundRect(g, x - w / 2, y + sh / 2 - 22, w, 20, 10); g.fillStyle = p.color; g.fill();
      g.fillStyle = '#fff'; g.fillText(label, x, y + sh / 2 - 12);
    }
    g.restore();
  };
  /** 고등 모드: 문장 카드 (밑줄 단어 강조) */
  const sentence = (g, s, x, y, maxW, maxH) => {
    const toks = tokens(s);
    let size = 17;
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
        g.fillStyle = '#1C2433'; g.fillText(t.w, cx, ly);
        if (t.u) { g.fillRect(cx, ly + size * 0.55, t.tw, 2); }
        cx += t.tw;
      });
    });
    g.textAlign = 'center';
  };
  const player = (g, x, y, t) => {
    let im = poses?.idle; let sx = 1; let syy = 1;
    if (S.mode === 'jump') im = S.jump.t / S.jump.d < 0.7 ? poses?.jump : poses?.land;
    if (S.mode === 'win') im = poses?.cheer || im;
    if (S.mode === 'idle') { const b = Math.sin(t * 3) * 0.03; sx = 1 + b; syy = 1 - b; }
    if (S.landT > 0) { sx = 1.12; syy = 0.88; }
    const h = L.ph;
    // 그림자
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(x, y + 2, h * 0.32, 7, 0, 0, Math.PI * 2); g.fill();
    if (!im) { // 그림을 못 불러왔을 때: 동그란 대신 그림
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
    const ty = y - h * 0.32 + bob; // 물 높이 (튜브)
    g.save();
    g.beginPath(); g.rect(x - h, ty - h * 2, h * 2, h * 2 + 4); g.clip();
    const im = poses?.cheer || poses?.idle;
    if (im) { const k = poses.k || 1; const dh = h * k; const dw = (im.width / im.height) * dh; g.drawImage(im, x - dw / 2, ty - dh * 0.6, dw, dh); }
    g.restore();
    // 튜브
    g.lineWidth = 11;
    for (let k = 0; k < 8; k++) { g.strokeStyle = k % 2 ? '#fff' : '#F0643C'; g.beginPath(); g.ellipse(x, ty, h * 0.36, h * 0.13, 0, (k / 8) * Math.PI * 2, ((k + 1) / 8) * Math.PI * 2); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(x, ty + 8, h * 0.55, 8, 0, 0, Math.PI * 2); g.fill();
  };

  /* 갱신 */
  const update = (dt, t) => {
    S.landT = Math.max(0, (S.landT || 0) - dt);
    rows.forEach((r) => r.stones.forEach((s) => { if (s.crack && s.crack < 1) s.crack = Math.min(1, s.crack + dt * 4); }));
    if (S.mode === 'idle') {
      S.timer -= dt;
      $('bgT').style.width = `${Math.max(0, S.timer / S.limit) * 100}%`;
      $('bgT').classList.toggle('hurry', S.timer < 1.5);
      if (S.timer <= 0) timeUp();
    } else if (S.mode === 'jump') {
      const J = S.jump;
      J.t += dt;
      if (J.t >= J.d) {
        if (J.goal) { S.row = N; S.mode = 'win'; S.landT = 0.15; fx('land'); end(true); return; }
        S.row = J.row; S.side = J.side;
        rows[J.row].pick = J.side;
        S.landT = 0.12;
        if (J.ok) land();
        else {
          const r = rows[J.row]; const s = r.stones[J.side];
          s.crack = 0.01; fx('crack');
          const good = r.stones.find((z) => z.ok).it;
          S.total += 1;
          wrongNote(s.it, r.m, s.it.pos);
          toast({ title: `${plainText(s.it.text)} → ${posTag(s.it.pos)}`, body: `${s.it.x || WHY[s.it.pos]} · 이번 정답 돌: ${plainText(good.text)}`, kind: 'no', ms: 2200 });
          S.mode = 'sink'; S.t = 0; S.back = true;
        }
      }
    } else if (S.mode === 'sink') {
      S.t += dt;
      const s = rows[S.row].stones[S.side];
      if (S.t > 0.25) s.sink = Math.min(1, (S.t - 0.25) * 2.4);
      if (S.t > 0.55) splash(pX(), sy(pWY()), 'fall');
    } else if (S.mode === 'swim') {
      S.t += dt;
      if (S.t > 1.1) {
        if (S.back) { // 틀린 돌에서 떨어졌으면 한 줄 뒤로
          rows[S.row].stones[S.side].sink = 0; rows[S.row].stones[S.side].crack = 0; rows[S.row].pick = -1;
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
    // 카메라
    let target = pWY();
    if (S.mode === 'jump') { const J = S.jump; target = J.from[1] + (J.to[1] - J.from[1]) * Math.min(1, J.t / J.d); }
    if (S.mode === 'win') target = rowY(N) + 60;
    S.cam += (target - S.cam) * Math.min(1, dt * 6);
  };

  const draw = (g, dt, t) => {
    water(g, t);
    const goalY = sy(rowY(N) + L.gap * 0.45);
    if (goalY > -60) { island(g, goalY, true); flag(g, st.W * 0.86, goalY - 18, t); }
    if (sy(0) < st.H + 120) island(g, sy(0) + 34, false);
    const cur = S.row + 1;
    for (let i = Math.max(0, cur - 3); i <= Math.min(N - 1, cur + 1); i++) {
      const r = rows[i];
      const a = i <= cur ? 1 : 0.5;
      r.stones.forEach((s) => stone(g, r, s, i, a, t));
    }
    // 정령 댄스 (도착)
    if (S.mode === 'win') {
      SPIRITS.forEach((sp, k) => { const im = spiritImgs[sp.id]; if (im) drawSpiritSimple(g, im, st.W * (0.14 + k * 0.18), goalY - 60 - (k % 2) * 26, 58, t, k); });
    }
    // 플레이어
    let px = pX(); let py = sy(pWY()) - L.sh * 0.08;
    if (S.mode === 'jump') {
      const J = S.jump; const k = Math.min(1, J.t / J.d);
      px = J.from[0] + (J.to[0] - J.from[0]) * k;
      py = sy(J.from[1] + (J.to[1] - J.from[1]) * k) - Math.sin(k * Math.PI) * 70 - L.sh * 0.08;
    }
    if (S.mode === 'win') { px = st.W / 2; py = sy(rowY(N) - 30) - Math.abs(Math.sin(t * 6)) * 18; }
    if (S.mode === 'sink' && S.row >= 0) py += rows[S.row].stones[S.side].sink * L.sh * 0.9;
    if (S.mode === 'swim') swimmer(g, px, sy(pWY()) + 10, t);
    else player(g, px, py, t);
    st.drawFx(dt);
  };

  /* 시작 */
  st.loop(update, draw);
  if (import.meta.env.DEV) window.__bridge = { S, rows, L, st, stoneX, sy, rowY }; // 개발용 (자동 점검 스크립트)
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
