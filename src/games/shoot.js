// 품사 사격장 — 지시된 품사가 적힌 과녁만 정확히 탭해서 맞힌다. 라운드마다 12초!
import { bagPick, openGame, rand, pick, shuffle, clamp, roundRect, loadImage, asset, charSprite } from './engine.js';
import BASE_DATA from '../../data/minigames.json';
import { tedSVG } from './runner-art.js';
import '../fx/legacy-run.css'; // 달리는 Ted 동작

// 5라운드 × 25초 — 라운드마다 품사가 바뀐다
const BASE_ROUNDS = [
  { target: '명사', pool: 'pos', sec: 25 },
  { target: '동사', pool: 'pos', sec: 25 },
  { target: '형용사', pool: 'pos', sec: 25 },
  { target: '부사', pool: 'pos', sec: 25 },
  { target: '부사구', pool: 'chunks', sec: 25 },
];
const PAUSE = 2.4; // 라운드 사이: 화면 가운데 큰 경고판이 깜빡이는 시간
const SNACK_NAME = { choco: '초코파이', cake: '오예스', cookie: '쿠키앤크림' };
const RING = ['#E0453A', '#fff', '#2E7BC4', '#fff', '#FFD43B'];

/** 💬 대화문 사격장 (학교별 L7·8 학습 앱): 위에 한글 문장 → 올라오는 영어 단어 과녁을 순서대로 쏴서 문장 완성 · 문장당 30초 */
export function playShootDialog({ sentences = [], convos = [], mode = 'words', round = 1, rounds = 2, sec = 30, prizeNote = '' } = {}) {
  return playShoot({ ext: { sentences, convos, mode, round, rounds, sec, prizeNote } });
}
// 💬 대화 순서 모드: 첫 대사는 주어지고, 나머지 대사 카드를 순서대로 쏜다 (헷갈리는 가짜 대사도 섞여 지나감)
const lineOf = (l) => `${l[0]}: ${l[1]}`;
function wrapText(g, text, maxW) {
  const out = []; let cur = '';
  text.split(' ').forEach((w) => { const t = cur ? `${cur} ${w}` : w; if (g.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; });
  if (cur) out.push(cur); return out;
}
const toks = (en) => en.split(/\s+/).map((w) => w.replace(/[.,!?]+$/g, '')).filter(Boolean);
/** 🎯 품사 레슨 사격장: 라운드마다 지시된 품사(1판) · 5품사 청크(2판)만 쏜다 — list: [{ target, pool: 'pos'|'chunks', sec }], bank: { pos, chunks, ko } */
export function playShootPos({ list = [], bank = {}, round = 1, rounds = 2, title = '🎯 품사 사격장', need = 5, prizeNote = '', hard = false } = {}) {
  return playShoot({ les: { rnd: list, bank, round, rounds, title, need, prizeNote, hard } });
}
export function playShoot({ ext = null, les = null } = {}) {
  const ROUNDS = les ? les.rnd : BASE_ROUNDS; const data = les ? les.bank : BASE_DATA;
  const ORDER = ext?.mode === 'order';
  const N = ext ? (ORDER ? ext.convos.length : ext.sentences.length) : 0;
  return openGame({
    id: 'shoot',
    rankId: ext || les ? false : undefined,
    rewardHTML: les ? (r) => `<span class="co">🎯 라운드 <b>${r.qOk}/${r.qN}</b> 통과</span>` : ext ? (r) => `<span class="co">💬 ${ORDER ? '대화' : '문장'} <b>${r.qOk}/${r.qN}</b> 완성</span>` : undefined,
    title: ext ? `💬 대화문 사격장 ${ext.round}/${ext.rounds}` : les ? `${les.title} ${les.round}/${les.rounds}` : '🎯 품사 사격장',
    subtitle: ext ? (ORDER ? `대화의 첫 마디를 보고 다음 대사를 순서대로 탕! · 대화 ${N}개` : `한글 문장을 보고 영어 단어 과녁을 순서대로 탕! · ${N}문장`) : (les && les.round > 1 ? '지시된 청크(구·절) 과녁만 탕!' : '지시된 품사 과녁만 탕!'),
    music: 'mgArena',
    howto: ext ? [
      ORDER ? '<span class="hk y">💬 첫 대사만 보여요</span> 지나가는 대사 카드를 <b>대화 순서대로</b> 쏘기' : '<span class="hk y">💬 위에 한글 문장</span> 영어 단어 과녁을 <b>문장 순서대로</b> 쏘기',
      ORDER ? '<span class="hk g">🃏 가짜 대사도 섞여요</span> 앞뒤 흐름이 맞는 말만!' : '<span class="hk g">✏️ 쏠 때마다</span> 한글 아래에 영어 문장이 만들어져요 · 헷갈리는 오답 과녁 조심!',
      `<span class="hk r">⏱ ${ORDER ? '대화' : '문장'}당 ${ext.sec}초</span> 순서가 틀리면 <b>-100 · -1초</b>`,
      '<span class="hk p">👨‍🏫 Ted 쌤</span> 쏘면 <b>아야! -250</b>',
      ext.prizeNote ? `<span class="hk b">🏆 상품</span> ${ext.prizeNote}` : '',
    ].filter(Boolean) : les ? [
      `<span class="hk y">🎯 위에 나온 ${les.rnd.some((R) => R.pool === 'chunks') ? '청크(구·절)' : '품사'}</span> 과녁만 탭! <b>${les.rnd.length}라운드 × ${les.rnd[0]?.sec || 25}초</b>`,
      `<span class="hk g">✅ 라운드 통과</span> 맞힌 수 − 틀린 수가 <b>${les.need}개 이상</b>`,
      '<span class="hk r">✘ 틀린 과녁</span> <b>-100점 · -1초</b>',
      '<span class="hk p">👨‍🏫 Ted 쌤</span> 쏘면 <b>아야! -250</b>',
      les.prizeNote ? `<span class="hk b">🏆 상품</span> ${les.prizeNote}` : '',
    ].filter(Boolean) : [
      '<span class="hk y">🎯 위에 나온 품사</span> 과녁만 탭! <b>5라운드 × 25초</b>',
      '<span class="hk r">✘ 틀린 과녁</span> <b>-200점 · -1초</b>',
      '<span class="hk g">🍫 빠른 과자 과녁</span> 맞히면 <b>과자 획득</b> (틀리면 -300)',
      '<span class="hk p">👨‍🏫 Ted 쌤</span> 쏘면 <b>아야! -250</b>',
    ],
    async setup(ctx) {
      const tedImg = await charSprite('ted').catch(() => null);
      const SNK = {};
      await Promise.all(Object.keys(SNACK_NAME).map(async (k) => { SNK[k] = await loadImage(asset(`snacks/${k}.svg`)).catch(() => null); }));
      // 과자 과녁은 초코파이 · 오예스 · 쿠키앤크림이 골고루 (주머니 뽑기)
      let snackBag = [];
      const nextSnack = () => { if (!snackBag.length) snackBag = shuffle(Object.keys(SNACK_NAME)); return snackBag.pop(); };
      const warn = document.createElement('div');
      warn.className = 'shoot-warn';
      ctx.layer.appendChild(warn);
      const S = { ted: { t: 5, mode: null, ouch: 0 }, pops: [], snacks: [], snackT: 4, round: -1, t: 0, left: 0, targets: [], spawnT: 0, score: 0, hits: 0, wrong: 0, combo: 0, best: 0, holes: [], gun: 0, aim: { x: 180, y: 300 }, finished: false, flash: 0, qOk: 0 };
      const banner = document.createElement('div');
      banner.className = 'mg-mission shoot-ban';
      ctx.layer.appendChild(banner);

      const rows = () => (ORDER ? [ctx.H * 0.43, ctx.H * 0.57, ctx.H * 0.71] : [ctx.H * 0.29, ctx.H * 0.45, ctx.H * 0.61]);
      const words = (R) => {
        if (R.pool === 'pos') return { good: data.pos[R.target], bad: Object.entries(data.pos).filter(([k]) => k !== R.target).flatMap(([, v]) => v) };
        return { good: data.chunks[R.target], bad: Object.entries(data.chunks).filter(([k]) => k !== R.target).flatMap(([, v]) => v) };
      };
      // 💬 대화문 모드: 문장 하나 = 한 라운드
      function dlgBanner(state = '') {
        const D = S.dlg; const T = D.tokens;
        if (ORDER) {
          const L = (t, cls = '') => { const [sp, ...rest] = t.split(': '); return `<li class="${cls}"><b class="sp ${sp}">${sp}</b>${rest.join(': ')}</li>`; };
          const done = T.slice(0, D.idx).map((t) => L(t, 'ok')).join('');
          const left = state === 'miss' ? T.slice(D.idx).map((t) => L(t, 'miss')).join('') : T.slice(D.idx).map(() => '<li class="blank"><b class="sp">?</b>______</li>').join('');
          banner.innerHTML = `<div class="dlg-top"><small>💬 ${S.round + 1}/${N}</small><span class="dlg-who">${D.who || ''} · ${D.ko}</span><em class="dlg-sec ${S.left <= 8 ? 'low' : ''}">${Math.max(0, Math.ceil(S.left))}초</em></div>
            <ol class="dlg-lines">${L(D.first, 'given')}${done}${left}</ol><div class="dlg-bar"><i style="width:${Math.max(0, S.left / (S.dlg.sec || ext.sec)) * 100}%"></i></div>`;
          return;
        }
        const built = T.slice(0, D.idx).map((w) => `<b>${w}</b>`).join(' ');
        const rest = state === 'miss' ? T.slice(D.idx).map((w) => `<s>${w}</s>`).join(' ') : T.slice(D.idx).map(() => '<i>___</i>').join(' ');
        banner.innerHTML = `<div class="dlg-top"><small>💬 ${S.round + 1}/${N}</small><span class="dlg-who">${D.who || ''}</span><em class="dlg-sec ${S.left <= 8 ? 'low' : ''}">${Math.max(0, Math.ceil(S.left))}초</em></div>
          <div class="dlg-ko">${D.ko}</div><div class="dlg-en ${state}">${built} ${rest}${D.idx >= T.length ? D.end : ''}</div><div class="dlg-bar"><i style="width:${Math.max(0, S.left / (S.dlg.sec || ext.sec)) * 100}%"></i></div>`;
      }
      function nextSentence() {
        S.round++;
        if (S.round >= N) return finish();
        const Q = ORDER ? ext.convos[S.round] : ext.sentences[S.round];
        S.dlg = ORDER ? { ko: Q.ko, who: Q.who, first: lineOf(Q.lines[0]), tokens: Q.lines.slice(1).map(lineOf), end: '', extra: (Q.x || []).map(lineOf), idx: 0, done: false }
          : { ko: Q.ko, who: Q.who, tokens: toks(Q.en), end: (Q.en.match(/[.!?]$/) || [''])[0], extra: Q.x || [], idx: 0, done: false };
        S.dlg.sec = ORDER ? ext.sec : ext.sec + Math.max(0, S.dlg.tokens.length - 9) * 4; // 긴 문장(10단어+)은 한 단어마다 +4초
        S.left = S.dlg.sec; S.targets = []; S.spawnT = 0; S.pause = 1.4;
        dlgBanner(); banner.classList.add('dlg');
        warn.innerHTML = ORDER ? `<div class="sw-in"><small>💬 대화 ${S.round + 1}/${N}</small><b>${Q.ko}</b><em>첫 마디 다음 대사를 순서대로 쏴요!</em></div>`
          : `<div class="sw-in"><small>💬 문장 ${S.round + 1}/${N}</small><b>${Q.ko}</b><em>영어 단어를 순서대로 쏴요!</em></div>`;
        warn.classList.remove('on'); void warn.offsetWidth; warn.classList.add('on');
        ctx.sfx('reveal');
      }
      function nextRound() {
        if (ext) return nextSentence();
        if (les && S.round >= 0 && (S.roundHits || 0) - (S.roundWrong || 0) >= les.need) S.qOk = (S.qOk || 0) + 1; // 🎯 레슨: 라운드 통과
        S.round++;
        if (S.round >= ROUNDS.length) return finish();
        const R = ROUNDS[S.round];
        S.left = R.sec; S.targets = []; S.spawnT = 0; S.roundHits = 0; S.roundWrong = 0; S.pause = PAUSE;
        banner.innerHTML = `<small>R${S.round + 1}/${ROUNDS.length}</small><b>「<span class="tg">${R.target}</span>」만!</b>`; // 맨 위 작은 띠 (크게는 가운데 경고판이 한 번 보여 줌)
        banner.classList.remove('pop'); void banner.offsetWidth; banner.classList.add('pop');
        // 화면 가운데: 주의 표지판처럼 크게 깜빡! (그동안 게임은 잠깐 멈춤)
        warn.innerHTML = `<div class="sw-in"><small>⚠ 과녁이 바뀌었어요 ⚠</small><b>「<span>${R.target}</span>」만</b><b>맞혀 봐요!</b>${R.pool === 'chunks' ? '<em>단어 하나가 아니라 덩어리(구·절)!</em>' : ''}</div>`;
        warn.classList.remove('on'); void warn.offsetWidth; warn.classList.add('on');
        ctx.sfx('reveal');
        S.snackT = rand(6, 10); // 과자 과녁은 라운드 시작하고 조금 뒤에
      }

      function spawn() {
        const R = ext ? { pool: 'pos' } : ROUNDS[S.round];
        let label; let good = false;
        const present = new Set(S.targets.filter((t) => t.alive).map((t) => t.label));
        if (ext) { // 다음에 쏠 단어는 자주 · 뒤에 올 단어 · 헷갈리는 오답을 섞어서
          const D = S.dlg; if (!D || D.done) return;
          const next = D.tokens[D.idx];
          const later = D.tokens.slice(D.idx + 1).filter((w) => w !== next && !present.has(w));
          const extra = D.extra.filter((w) => !present.has(w));
          const roll = Math.random();
          if (!present.has(next) && (roll < (ORDER ? 0.5 : 0.42) || !later.length)) label = next;
          else if (roll < (ORDER ? 0.75 : 0.57) && later.length) label = pick(later);
          else if (extra.length) label = pick(extra);
          else if (later.length) label = pick(later);
          else if (!present.has(next)) label = next;
          else return;
        } else {
          const W = words(R);
          good = Math.random() < 0.45;
          label = bagPick(`shoot${S.round}${good}`, good ? W.good : W.bad, (w) => present.has(w)); // 주머니 뽑기: 같은 단어 연달아 X
        }
        const r = R.pool === 'chunks' ? 36 : 31;
        const ry = rows();
        if (ORDER) { // 대사 카드: 넓은 카드가 줄마다 지나감 (42 → 70: 한 장이 지나가는 시간 약 18초 → 11초, 대사를 더 자주 볼 수 있게)
          const cw = Math.min(ctx.W - 24, 340); const ch = 58;
          const freeC = [0, 1, 2].filter((row) => { const dir = row % 2 ? -1 : 1; const x0 = dir > 0 ? -cw / 2 : ctx.W + cw / 2; return !S.targets.some((t) => t.alive && t.row === row && Math.abs(t.x - x0) < cw + 30); });
          if (!freeC.length) return;
          const row = pick(freeC); const dir = row % 2 ? -1 : 1;
          S.targets.push({ kind: 'card', row, label, good: false, x: dir > 0 ? -cw / 2 : ctx.W + cw / 2, y: ry[row], vx: 70 * dir, w: cw, h: ch, r: ch / 2, t: 0, alive: true });
          return;
        }
        const lvl = ext ? 0 : Math.min(6, S.round * 1.5); // 라운드마다 조금씩 빨라짐
        const sp = ext ? 48 : 60 + lvl * 12;
        // 줄마다 방향 고정(겹치지 않게) · 입구가 비어 있는 줄에만 등장
        const free = [0, 1, 2].filter((row) => {
          const dir = row % 2 ? -1 : 1;
          const x0 = dir > 0 ? -40 : ctx.W + 40;
          return !S.targets.some((t) => t.alive && t.kind === 'slide' && t.row === row && Math.abs(t.x - x0) < r * 2 + 34);
        });
        if (free.length && Math.random() < 0.72) {
          const row = pick(free);
          const dir = row % 2 ? -1 : 1;
          S.targets.push({ kind: 'slide', row, label, good, x: dir > 0 ? -40 : ctx.W + 40, y: ry[row], vx: sp * dir, r, t: 0, alive: true });
          return;
        }
        const pops = S.targets.filter((t) => t.alive && t.kind === 'pop');
        let x = null;
        for (let k = 0; k < 10 && x === null; k++) {
          const c = rand(50, ctx.W - 50);
          if (pops.every((t) => Math.abs(t.x - c) > r * 2 + 16)) x = c;
        }
        if (x === null) return;
        S.targets.push({ kind: 'pop', label, good, x, y: ctx.H * 0.8, base: ctx.H * 0.8, up: 0, life: ext ? 3.4 : (2.4 - lvl * 0.12) * (les?.hard ? 0.75 : 1), r, t: 0, alive: true });
      }

      function shoot(p) {
        if (S.finished || S.round < 0) return;
        S.gun = 0.15; S.flash = 0.06; S.aim = p;
        ctx.sfx('bounce');
        // 👨‍🏫 Ted 선생님을 쏘면: 아야! 깜짝 · 감점 (선생님이 과녁보다 앞에 있으니 먼저 판정)
        const td = S.ted;
        if (td.mode && !td.ouch && td.box && p.x > td.box.x0 && p.x < td.box.x1 && p.y > td.box.y0 && p.y < td.box.y1) {
          td.ouch = 1.1; S.combo = 0; if (td.mode === 'peek') td.dur = td.t + 1.3; /* 놀란 얼굴을 잠깐 보여 주고 쏙 들어감 */ S.wrong++; S.score -= 250; S.left = Math.max(0, S.left - 1);
          ctx.sfx('no'); ctx.shake(8, 0.3);
          S.pops.push({ x: clamp(p.x, 90, ctx.W - 90), y: p.y - 40, ok: false, big: '아야!! 😵', sub: '선생님은 쏘면 안 돼요! -250 · -1초', life: 1.3 });
          return;
        }
        const hit = [...S.targets].reverse().find((t) => t.alive && (t.kind === 'card' ? Math.abs(t.x - p.x) <= t.w / 2 && Math.abs(t.ty - p.y) <= t.h / 2 : (t.x - p.x) ** 2 + (t.ty - p.y) ** 2 <= t.r * t.r));
        if (!hit) {
          S.holes.push({ x: p.x, y: p.y, life: 1.2 });
          if (S.combo > 0) ctx.floatText('빗나감!', p.x, p.y - 20, '#6B5F8A', 15);
          S.combo = 0;
          return;
        }
        hit.alive = false;
        if (ext) {
          const D = S.dlg; if (!D || D.done) return;
          if (hit.label === D.tokens[D.idx]) {
            D.idx++; S.hits++; S.combo++; S.best = Math.max(S.best, S.combo);
            const pts = 100 + Math.min(10, S.combo) * 10; S.score += pts;
            ctx.burst(hit.x, hit.ty, 18, ['#FFD43B', '#fff', '#E0453A']); ctx.sfx('ok');
            S.pops.push({ x: clamp(hit.x, 80, ctx.W - 80), y: hit.ty - 34, ok: true, big: `+${pts}`, sub: '', life: 0.9 });
            if (D.idx >= D.tokens.length) { // ✅ 문장 완성!
              D.done = true; S.qOk++; S.qPts = (S.qPts || 0) + ((ORDER ? ext.convos : ext.sentences)[S.round]?.pts || 0); const bonus = 300 + Math.round(S.left) * 20; S.score += bonus;
              dlgBanner('ok'); ctx.callout(S.qOk >= 3 ? 'legend' : 'wow', `문장 완성! +${bonus}`); ctx.burst(ctx.W / 2, ctx.H * 0.3, 60, ['#FFD43B', '#8FE08A', '#fff']);
              S.targets = []; S.pause = 99; setTimeout(() => { if (!S.finished) nextSentence(); }, 1700);
            } else dlgBanner();
          } else {
            S.wrong++; S.combo = 0; S.score -= 100; S.left = Math.max(0, S.left - 1);
            ctx.shake(6); ctx.sfx('no');
            S.pops.push({ x: clamp(hit.x, 80, ctx.W - 80), y: hit.ty - 34, ok: false, big: '✘ -100 · -1초', sub: D.tokens.slice(D.idx).includes(hit.label) ? '아직 순서가 아니에요!' : '문장에 없는 단어!', life: 1.1 });
          }
          return;
        }
        if (hit.kind === 'snack') {
          if (hit.good) {
            S.hits++; S.combo++; S.best = Math.max(S.best, S.combo); S.score += 400; S.snacks.push(hit.snack);
            ctx.burst(hit.x, hit.ty, 30, ['#FFD43B', '#fff', '#E21E8C']);
            pop(hit, true, `🍫 +400`);
            ctx.callout('wow', `${SNACK_NAME[hit.snack]} 획득!`); ctx.sfx('perfect');
          } else {
            S.wrong++; S.combo = 0; S.left = Math.max(0, S.left - 3); S.score -= 300;
            ctx.shake(12, 0.4); ctx.sfx('no');
            pop(hit, false, '-300 · -3초');
          }
          return;
        }
        if (hit.good) {
          S.hits++; S.roundHits++; S.combo++; S.best = Math.max(S.best, S.combo);
          const pts = 100 + Math.min(10, S.combo) * 25;
          S.score += pts;
          ctx.burst(hit.x, hit.ty, 18, ['#FFD43B', '#fff', '#E0453A']);
          pop(hit, true, `+${pts}`);
          ctx.sfx('ok');
          ctx.comboCallout(S.combo, `${S.combo} 콤보!`);
        } else {
          S.wrong++; S.roundWrong = (S.roundWrong || 0) + 1; S.combo = 0; S.left = Math.max(0, S.left - 1);
          S.score -= 200; // 오답은 확실하게 감점 — 0점 아래로도 내려감 (정확하게 쏜 학생이 이득)
          ctx.shake(8); ctx.sfx('no');
          pop(hit, false, '-200 · -1초');
        }
      }

      // 맞힌 과녁 위에: 맞았는지 · 점수 · 한글 뜻 카드가 떠올랐다 사라짐
      function pop(t, ok, big) {
        const ko = (data.ko || {})[t.label];
        S.pops.push({ x: clamp(t.x, 80, ctx.W - 80), y: t.ty - 34, ok, big, sub: ko || '', life: 1.2, burst: 0 }); // 점수 + 한글 뜻만 (영어는 이미 팻말에 있으니까)
      }

      function finish() {
        if (S.finished) return;
        S.finished = true;
        if (ext) {
          const n = N;
          ctx.end({ score: Math.max(0, S.score), cleared: S.qOk >= Math.ceil(n / 2), coins: 0, snack: null, qOk: S.qOk, qN: n, qPts: S.qPts || 0,
            headline: S.qOk === n ? (ORDER ? '💬 대화 순서 완벽!' : '💬 대화문 명사수!') : S.qOk >= Math.ceil(n / 2) ? '💬 대화문 사격 성공!' : '조금만 더 정확하게!', legendAt: 4000,
            lines: [`명중 <b>${S.hits}</b> · 잘못 쏜 과녁 ${S.wrong}`, `최고 콤보 <b>${S.best}</b>`] });
          return;
        }
        if (les) {
          const n = ROUNDS.length; const ok = S.qOk || 0;
          ctx.end({ score: Math.max(0, S.score), cleared: ok >= Math.ceil(n / 2), coins: 0, snack: null, qOk: ok, qN: n,
            headline: ok === n ? '🎯 품사 명사수!' : ok >= Math.ceil(n / 2) ? '🎯 사격 성공!' : '조금만 더 정확하게!', legendAt: 4000,
            lines: [`라운드 통과 <b>${ok}/${n}</b> · 명중 <b>${S.hits}</b> · 잘못 쏜 과녁 ${S.wrong}`, `최고 콤보 <b>${S.best}</b>`] });
          return;
        }
        // 과자 과녁을 맞혔으면 그 과자, 아니면 55발 이상 명중 시 오예스
        // 맞힌 과자 과녁은 모두 상품 (초코파이 · 오예스 · 쿠키앤크림)
        const snacks = S.snacks.slice();
        ctx.end({
          score: Math.max(0, S.score), cleared: S.hits >= 20, coins: Math.max(0, Math.min(30, Math.round((S.hits - S.wrong) * 0.8))), /* 코인(전체 점수)도 오답만큼 깎임 */ snack: snacks[0] || null, snacks,
          headline: S.hits >= 35 ? '명사수 등장!' : S.hits >= 20 ? '사격 성공!' : '조금만 더 정확하게!', legendAt: 5500,
          lines: [`명중 <b>${S.hits}</b> · 잘못 쏜 과녁 ${S.wrong} · 🍫 과자 과녁 <b>${S.snacks.length}</b>개`, `최고 콤보 <b>${S.best}</b> · <b>20발</b> 명중하면 성공`],
        });
      }

      const SPOT = { // 모서리 빼꼼 위치: 기준점(가장자리) · 안쪽 방향 · 기울기
        L: (W, H) => ({ ax: 0, ay: H * 0.36, dx: 1, dy: 0, tilt: 0.25 }), L2: (W, H) => ({ ax: 0, ay: H * 0.6, dx: 1, dy: 0, tilt: -0.2 }),
        R: (W, H) => ({ ax: W, ay: H * 0.4, dx: -1, dy: 0, tilt: -0.25 }), R2: (W, H) => ({ ax: W, ay: H * 0.62, dx: -1, dy: 0, tilt: 0.2 }),
        TL: (W, H) => ({ ax: W * 0.16, ay: 40, dx: 0.3, dy: 1, tilt: 0 }), TR: (W, H) => ({ ax: W * 0.84, ay: 40, dx: -0.3, dy: 1, tilt: 0 }),
        BL: (W, H) => ({ ax: 30, ay: H * 0.8 + 26, dx: 0.35, dy: -1, tilt: 0 }), BR: (W, H) => ({ ax: W - 30, ay: H * 0.8 + 26, dx: -0.35, dy: -1, tilt: 0 }),
      };
      const runner = document.createElement('div');
      runner.className = 'rg-p ted tr';
      runner.innerHTML = tedSVG(); // 임시 → 아래에서 새 Ted 그림으로 바꿈 (다리 · 팔 부품 이름이 같아서 같은 달리기 동작이 그대로 적용)
      fetch(asset('characters/ted.svg')).then((r) => r.text()).then((t) => { runner.innerHTML = t.replace(/<ellipse[^>]*fill="rgba\([^)]*\)"\s*\/>/, ''); }).catch(() => {});
      runner.style.display = 'none';
      ctx.layer.appendChild(runner);
      function drawTed(g, W, H) {
        const td = S.ted; td.box = null;
        if (td.mode !== 'run') runner.style.display = 'none';
        if (!td.mode || !tedImg) return;
        const ink = '#2B2350';
        const face = (fx, fy, sc) => { // 맞았을 때: 핑글핑글 눈 · 반창고 · 별
          if (!td.ouch) return;
          g.strokeStyle = ink; g.lineWidth = 2.5;
          [-9, 9].forEach((dx) => { g.beginPath(); for (let a = 0; a < 12; a += 0.5) g.lineTo(fx + (dx + Math.cos(a + td.ouch * 20) * a * 0.55) * sc, fy + Math.sin(a + td.ouch * 20) * a * 0.55 * sc); g.stroke(); });
          g.font = `400 ${28 * sc}px Jua, sans-serif`; g.textAlign = 'center'; g.fillText('💫', fx, fy - 44 * sc);
        };
        const bubble = (x, y) => {
          if (td.ouch) return;
          g.font = "400 14px Jua, sans-serif"; const tw = g.measureText(td.say).width + 16; const sx = clamp(x, tw / 2 + 4, W - tw / 2 - 4);
          roundRect(g, sx - tw / 2, y - 12, tw, 24, 12); g.fillStyle = '#FFF4D6'; g.fill(); g.lineWidth = 2; g.strokeStyle = ink; g.stroke();
          g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(td.say, sx, y);
        };
        if (td.mode === 'run') {
          // 진짜로 다리를 휘저으며 뛰는 Ted (DOM 그림 · 청크런과 같은 달리기 동작)
          const PW = 84; const ih = PW * 146 / 105; const iw = PW;
          const y = td.y;
          const scl = ctx.scale || 1;
          runner.style.display = '';
          runner.style.width = `${PW * scl}px`;
          runner.style.transformOrigin = '50% 100%';
          runner.style.zIndex = 4;
          runner.style.transform = `translate(${(td.x - PW / 2) * scl}px,${(y - ih * 0.95) * scl}px) scaleX(${td.dir})${td.ouch ? ` rotate(${Math.sin(td.ouch * 40) * 14}deg)` : ''}`;
          // 발밑 먼지
          g.fillStyle = 'rgba(255,255,255,.5)'; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(td.x - td.dir * (24 + k * 14), td.y - 2 - k * 2, 6 - k * 1.5, 0, 7); g.fill(); }
          face(td.x + td.dir * 10, y - ih * 0.78, 1);
          td.box = { x0: td.x - iw / 2 - 4, x1: td.x + iw / 2 + 4, y0: y - ih, y1: y };
          bubble(td.x, y - ih - 18);
          return;
        }
        const sp = SPOT[td.spot](W, H);
        const L = Math.hypot(sp.dx, sp.dy); const dx = sp.dx / L; const dy = sp.dy / L;
        const k = Math.min(1, Math.min(td.t, td.dur - td.t) / 0.3); // 쏙 나왔다 쏙 들어감
        const ih = 150; const iw = ih * (tedImg.width / tedImg.height); const reach = ih * 0.6;
        const ang = Math.atan2(dx, -dy) + sp.tilt * k + (td.ouch ? Math.sin(td.ouch * 40) * 0.15 : 0);
        const ox = sp.ax + dx * (k * reach - ih); const oy = sp.ay + dy * (k * reach - ih);
        g.save();
        g.beginPath(); if (td.spot[0] === 'B') g.rect(0, 0, W, sp.ay); else if (td.spot[0] === 'T') g.rect(0, sp.ay, W, H); else g.rect(0, 0, W, H); g.clip();
        g.translate(ox, oy); g.rotate(ang); g.drawImage(tedImg, -iw / 2, -ih, iw, ih);
        g.restore();
        const hx = ox + Math.sin(ang) * ih * 0.8; const hy = oy - Math.cos(ang) * ih * 0.8;
        face(hx, hy, 1);
        td.box = k > 0.3 ? { x0: hx - 38, x1: hx + 38, y0: hy - 42, y1: hy + 40 } : null;
        if (k > 0.85) bubble(hx - dx * 10 + (td.spot[0] === 'L' ? 60 : td.spot[0] === 'R' ? -60 : 0), hy + (dy > 0.5 ? 64 : -62));
      }

      window.__SHOOT = () => S.targets; window.__SHOOTS = S; // 테스트용
      return {
        start() { nextRound(); },
        update(dt) {
          if (S.finished || S.round < 0) return;
          if (S.pause > 0) { S.pause -= dt; ctx.hud(`⏸ 준비! · 🎯 ${S.hits} · <b>${S.score}</b>`); return; }
          if (ext && S.dlg) { const before = Math.ceil(S.left); if (Math.ceil(S.left - dt) !== before || S.left - dt <= 8) S.dlgTick = true; }
          ctx.input.taps.forEach(shoot);
          S.t += dt;
          S.left -= dt;
          S.gun = Math.max(0, S.gun - dt);
          S.flash = Math.max(0, S.flash - dt);
          if (ext && S.left <= 0) { // ⏰ 시간 끝: 정답 문장을 보여 주고 다음 문장
            const D = S.dlg; D.done = true; dlgBanner('miss'); ctx.floatText('⏰ TIME!', ctx.W / 2, ctx.H * 0.45, '#D9822B', 30); ctx.sfx('no');
            S.targets = []; S.pause = 99; setTimeout(() => { if (!S.finished) nextSentence(); }, 2600); return;
          }
          if (ext && S.dlgTick) { S.dlgTick = false; dlgBanner(); }
          if (S.left <= 0) { ctx.floatText('TIME!', ctx.W / 2, ctx.H * 0.45, '#D9822B', 30); nextRound(); return; }
          // 🍫 과자 과녁: 가끔 아주 빠르게 지나간다 (정답이면 과자 획득, 오답이면 크게 감점)
          S.snackT -= dt;
          if (!ext && !les && S.snackT <= 0) {
            S.snackT = rand(11, 16); // 과자 과녁은 가끔만 (예전 6~9초마다)
            const R = ROUNDS[S.round]; const Wd = words(R);
            const good = Math.random() < 0.5;
            const dir = Math.random() < 0.5 ? 1 : -1;
            S.targets.push({ kind: 'snack', snack: nextSnack(), label: pick(good ? Wd.good : Wd.bad), good, x: dir > 0 ? -50 : ctx.W + 50, y: Math.random() < 0.45 ? ctx.H * 0.45 - 4 : ctx.H * 0.16 + 6, vx: dir * (300 + Math.min(6, S.round) * 25), r: R.pool === 'chunks' ? 28 : 24, t: 0, alive: true });
            ctx.floatText('🍫 과자 과녁이 온다!', ctx.W / 2, S.targets[S.targets.length - 1].y - 50, '#FFD43B', 18);
          }
          // 👨‍🏫 Ted: 여러 모서리에서 빼꼼 · 가끔 화면을 가로질러 뛰어감 (과녁을 가리며 방해)
          { const td = S.ted;
            if (td.mode) {
              td.t += dt; if (td.ouch) td.ouch = Math.max(0, td.ouch - dt);
              if (td.mode === 'peek') { if (td.t > td.dur) { td.mode = null; td.next = rand(5, 9); } }
              else { td.x += td.vx * (td.ouch ? 1.8 : 1) * dt; if (td.x < -120 || td.x > ctx.W + 120) { td.mode = null; td.next = rand(5, 9); } }
            } else {
              td.next = (td.next ?? 5) - dt;
              if (td.next <= 0) {
                td.t = 0; td.ouch = 0;
                if (Math.random() < 0.42) { // 가로로 쭉 뛰어 지나가기
                  const dir = Math.random() < 0.5 ? 1 : -1; const ry = rows();
                  td.mode = 'run'; td.dir = dir; td.x = dir > 0 ? -100 : ctx.W + 100; td.y = pick(ry) + 30; td.vx = dir * rand(170, 230);
                  td.say = pick(['비켜 비켜~', '지나갑니다!', '나 쏘지 마~', '바쁘다 바빠!']);
                } else { // 모서리 빼꼼
                  td.mode = 'peek'; td.dur = 2.6; td.spot = pick(['L', 'R', 'TL', 'TR', 'BL', 'BR', 'L2', 'R2']);
                  td.say = pick(['잘 쏘네~', '집중!', '오~ 명사수?', '품사 먼저!', '나 쏘지 마~', '뜻도 생각해!']);
                }
              }
            } }
          S.pops.forEach((q) => { q.life -= dt; }); S.pops = S.pops.filter((q) => q.life > 0);
          S.spawnT -= dt;
          const alive = S.targets.filter((t) => t.alive).length;
          if (S.spawnT <= 0 && alive < (ORDER ? 4 : ext ? 8 : 6)) { spawn(); S.spawnT = ORDER ? 1.1 : ext ? 0.5 : Math.max(0.45, 0.78 - S.round * 0.08) * (les?.hard ? 0.8 : 1); }
          S.targets.forEach((t) => {
            t.t += dt;
            if (t.kind === 'snack') { t.x += t.vx * dt; t.ty = t.y + Math.sin(t.t * 7) * 16; /* 더 빠르고 작고, 위아래로 출렁 */ if (t.x < -70 || t.x > ctx.W + 70) t.alive = false; }
            else if (t.kind === 'card') { t.x += t.vx * dt; t.ty = t.y + Math.sin(t.t * 2.5) * 2; if (t.x < -t.w / 2 - 30 || t.x > ctx.W + t.w / 2 + 30) t.alive = false; }
            else if (t.kind === 'slide') { t.x += t.vx * dt; t.ty = t.y + Math.sin(t.t * 4) * 3; if (t.x < -60 || t.x > ctx.W + 60) t.alive = false; }
            else {
              t.life -= dt;
              t.up = t.life > 0.4 ? Math.min(1, t.up + dt * 4) : Math.max(0, t.up - dt * 4);
              t.ty = t.base - t.up * 70;
              if (t.life <= 0) t.alive = false;
            }
            if (t.alive === false && !t.gone) t.gone = true;
          });
          S.targets = S.targets.filter((t) => t.alive);
          S.holes.forEach((h) => { h.life -= dt; });
          S.holes = S.holes.filter((h) => h.life > 0);
          ctx.hud(ext ? `💬 ${S.round + 1}/${N} · <b>${S.score}</b>${S.combo > 1 ? ` <i>🔥${S.combo}</i>` : ''}` : `⏱ <b>${Math.max(0, Math.ceil(S.left))}</b>초 · 🎯 ${S.hits} · <b>${S.score}</b>${S.combo > 1 ? ` <i>🔥${S.combo}</i>` : ''}`);
        },
        draw(g) {
          const { W, H } = ctx;
          // 사격장 부스
          const bg = g.createLinearGradient(0, 0, 0, H);
          bg.addColorStop(0, '#2B2350'); bg.addColorStop(1, '#5A3E8A');
          g.fillStyle = bg; g.fillRect(0, 0, W, H);
          for (let x = 0; x < W; x += 40) { g.fillStyle = (x / 40) % 2 ? '#E0453A' : '#fff'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 40, 0); g.lineTo(x + 20, 34); g.fill(); }
          for (let k = 0; k < 9; k++) { g.fillStyle = Math.floor(S.t * 4 + k) % 2 ? '#FFD43B' : '#FFF6B8'; g.beginPath(); g.arc(20 + k * (W - 40) / 8, 42, 4, 0, 7); g.fill(); }
          rows().forEach((y) => { roundRect(g, 0, y + 30, W, 12, 3); g.fillStyle = '#B07A4F'; g.fill(); g.fillStyle = '#8A5A35'; g.fillRect(0, y + 40, W, 4); });
          g.fillStyle = '#B07A4F'; g.fillRect(0, H * 0.8 + 26, W, H);
          // 과녁
          S.targets.forEach((t) => {
            const y = t.ty ?? t.y;
            if (t.kind === 'card') { // 🃏 대사 카드
              const [sp, ...rest] = t.label.split(': '); const txt = rest.join(': ');
              roundRect(g, t.x - t.w / 2, y - t.h / 2, t.w, t.h, 14); g.fillStyle = '#FFFBF0'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#2B2350'; g.stroke();
              g.fillStyle = sp === 'G' ? '#E21E8C' : '#2E7BC4'; g.beginPath(); g.arc(t.x - t.w / 2 + 20, y, 13, 0, 7); g.fill();
              g.fillStyle = '#fff'; g.font = "400 15px Jua, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(sp, t.x - t.w / 2 + 20, y + 1);
              g.font = "700 13px 'Noto Sans KR', sans-serif"; g.textAlign = 'left'; g.fillStyle = '#2B2350';
              const ls = wrapText(g, txt, t.w - 52).slice(0, 3); const lh = 16;
              ls.forEach((ln, k) => g.fillText(ln, t.x - t.w / 2 + 40, y + (k - (ls.length - 1) / 2) * lh));
              return;
            }
            if (t.kind === 'snack') {
              // 줄에 매달린 과자 + 반짝이는 테두리
              g.strokeStyle = '#FFD43B'; g.lineWidth = 2; g.beginPath(); g.moveTo(t.x + t.r * 0.7, y); g.lineTo(t.x + t.r + 18, y + 22); g.stroke();
              const im = SNK[t.snack]; if (im) g.drawImage(im, t.x + t.r - 6, y + 16, 62, 38);
              g.strokeStyle = `rgba(255,212,59,${0.5 + 0.5 * Math.sin(S.t * 18)})`; g.lineWidth = 5; g.beginPath(); g.arc(t.x, y, t.r + 6, 0, 7); g.stroke();
            }
            if (t.kind === 'pop') { g.fillStyle = '#6B4F2A'; g.fillRect(t.x - 4, y, 8, H * 0.8 + 30 - y); }
            else { g.fillStyle = '#6B4F2A'; g.fillRect(t.x - 3, y + t.r - 4, 6, 14); }
            RING.forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(t.x, y, t.r * (1 - i * 0.18), 0, 7); g.fill(); });
            g.lineWidth = 3; g.strokeStyle = '#2B2350'; g.beginPath(); g.arc(t.x, y, t.r, 0, 7); g.stroke();
            // 글자판
            g.font = `400 ${t.label.length > 9 ? 12 : 15}px Jua, 'Noto Sans KR', sans-serif`;
            const tw = Math.max(t.r * 1.6, g.measureText(t.label).width + 14);
            roundRect(g, t.x - tw / 2, y - 12, tw, 24, 12);
            g.fillStyle = '#FFFBF0'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#2B2350'; g.stroke();
            g.fillStyle = '#2B2350'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t.label, t.x, y + 1);
          });
          // 과자 과녁 줄
          g.fillStyle = 'rgba(255,212,59,.25)'; g.fillRect(0, H * 0.16 + 6 - 1, W, 2);
          // 👨‍🏫 Ted (빼꼼 / 가로질러 달리기) — 과녁보다 앞에 그려서 살짝 가림
          drawTed(g, W, H);
          // 맞힌 과녁의 뜻 카드
          S.pops.forEach((q) => {
            const L0 = q.big.startsWith('아야') ? 1.3 : 1.2;
            const u = 1 - q.life / L0; const y = Math.max(78, q.y - u * 34);
            const sc = u < 0.12 ? 0.4 + (u / 0.12) * 0.8 : u < 0.22 ? 1.2 - ((u - 0.12) / 0.1) * 0.2 : 1; // 펑! 터지듯
            g.save(); g.globalAlpha = Math.min(1, q.life * 2.5); g.translate(clamp(q.x, 70, W - 70), y); g.scale(sc, sc);
            if (u < 0.25) { g.strokeStyle = q.ok ? 'rgba(255,212,59,.9)' : 'rgba(255,107,107,.8)'; g.lineWidth = 3; for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; const r1 = 26 + u * 120; g.beginPath(); g.moveTo(Math.cos(a) * r1, Math.sin(a) * r1 * 0.7); g.lineTo(Math.cos(a) * (r1 + 10), Math.sin(a) * (r1 + 10) * 0.7); g.stroke(); } }
            g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
            const two = !!q.sub;
            g.font = "400 22px Jua, 'Noto Sans KR', sans-serif"; g.lineWidth = 6; g.strokeStyle = '#2B2350'; g.strokeText(q.big, 0, two ? -14 : 0); g.fillStyle = q.ok ? '#8FE08A' : '#FF8F8F'; g.fillText(q.big, 0, two ? -14 : 0);
            if (two) { g.font = "400 20px Jua, 'Noto Sans KR', sans-serif"; g.lineWidth = 6; g.strokeStyle = '#2B2350'; g.strokeText(q.sub, 0, 12); g.fillStyle = '#FFF4D6'; g.fillText(q.sub, 0, 12); }
            g.restore();
          });

          // 총알 자국
          S.holes.forEach((h) => { g.globalAlpha = Math.min(1, h.life); g.fillStyle = '#2B2350'; g.beginPath(); g.arc(h.x, h.y, 4, 0, 7); g.fill(); g.globalAlpha = 1; });
          // 조준선
          const a = S.aim;
          g.strokeStyle = 'rgba(255,212,59,.9)'; g.lineWidth = 2.5;
          g.beginPath(); g.arc(a.x, a.y, 14, 0, 7); g.moveTo(a.x - 22, a.y); g.lineTo(a.x - 8, a.y); g.moveTo(a.x + 8, a.y); g.lineTo(a.x + 22, a.y); g.moveTo(a.x, a.y - 22); g.lineTo(a.x, a.y - 8); g.moveTo(a.x, a.y + 8); g.lineTo(a.x, a.y + 22); g.stroke();
          // 뒷모습 사수 (날씬하고 귀여운 꼬마) — 소총 개머리판은 오른쪽 어깨, 왼손은 총 앞부분, 오른손 검지는 방아쇠
          {
            const rec = S.gun * 22;
            const ink = '#2B2350';
            const cx = W / 2 + clamp((a.x - W / 2) * 0.1, -22, 22);
            const hy = H - 62 + rec; // 머리 중심 (화면 아래로 더 내려 과녁을 가리지 않게)
            const by = H + 10 + rec;
            const shX = cx + 22; const shY = hy + 40; // 개머리판이 닿는 오른쪽 어깨
            const ang = clamp(Math.atan2(a.y - shY, a.x - shX), -Math.PI + 0.35, -0.35);
            const ux = Math.cos(ang); const uy = Math.sin(ang);
            const nx = -uy; const ny = ux;
            const GK = 0.66; // 총 길이를 짧게 (과녁 가림 방지)
            const at = (d, o = 0) => [shX + ux * d * GK + nx * o, shY + uy * d * GK + ny * o];
            const poly = (pts, fill, lw = 2.2) => { g.fillStyle = fill; g.beginPath(); g.moveTo(...pts[0]); pts.slice(1).forEach((q) => g.lineTo(...q)); g.closePath(); g.fill(); g.lineWidth = lw; g.strokeStyle = ink; g.stroke(); };
            const bar = (d0, d1, o0, o1, fill) => poly([at(d0, o0), at(d1, o0), at(d1, o1), at(d0, o1)], fill);
            g.lineCap = 'round'; g.lineJoin = 'round';
            // 몸 (날씬한 바람막이 점퍼) + 줄무늬 + 목
            g.fillStyle = '#F2C9A0'; g.fillRect(cx - 8, hy + 26, 16, 14);
            g.fillStyle = '#4FA3E8'; g.strokeStyle = ink; g.lineWidth = 2.5;
            g.beginPath(); g.moveTo(cx - 46, by); g.quadraticCurveTo(cx - 44, hy + 50, cx - 24, hy + 38); g.lineTo(cx + 24, hy + 38); g.quadraticCurveTo(cx + 44, hy + 50, cx + 46, by); g.closePath(); g.fill(); g.stroke();
            g.fillStyle = '#FFD43B'; g.fillRect(cx - 45, hy + 74, 90, 6);
            g.strokeStyle = 'rgba(43,35,80,.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx, hy + 40); g.lineTo(cx, by); g.stroke();
            // 가방끈
            g.strokeStyle = '#E0453A'; g.lineWidth = 6; g.beginPath(); g.moveTo(cx - 20, hy + 40); g.lineTo(cx - 24, by); g.moveTo(cx + 18, hy + 40); g.lineTo(cx + 20, by); g.stroke();
            const arm = (from, elbow, to) => {
              g.strokeStyle = ink; g.lineWidth = 14; g.beginPath(); g.moveTo(...from); g.lineTo(...elbow); g.lineTo(...to); g.stroke();
              g.strokeStyle = '#4FA3E8'; g.lineWidth = 9; g.beginPath(); g.moveTo(...from); g.lineTo(...elbow); g.lineTo(...to); g.stroke();
            };
            const fore = at(90, 1); // 왼손: 총열 덮개
            const trig = at(36, 7); // 오른손: 방아쇠
            arm([cx - 30, hy + 46], [cx - 46, hy + 8], fore);
            // ---- 소총 (멜빵 · 개머리판 · 손잡이 · 방아쇠 울 · 탄창 · 몸통 · 조준경 · 총열 덮개 · 총열 · 가늠쇠) ----
            g.strokeStyle = '#8A5A35'; g.lineWidth = 3; g.beginPath(); g.moveTo(...at(-6, 9)); g.quadraticCurveTo(...at(50, 26), ...at(110, 7)); g.stroke(); // 멜빵
            poly([at(-22, -9), at(18, -6), at(18, 7), at(4, 12), at(-22, 11)], '#A8743F'); // 개머리판 (나무)
            bar(-24, -19, -9, 11, '#2B2350'); // 개머리판 끝 고무
            poly([at(28, 6), at(36, 6), at(32, 19), at(25, 18)], '#3A3550'); // 권총 손잡이
            { const [qx, qy] = at(40, 10); g.strokeStyle = ink; g.lineWidth = 2.2; g.beginPath(); g.ellipse(qx, qy, 6, 4, ang, 0, 7); g.stroke(); } // 방아쇠 울
            poly([at(48, 6), at(58, 6), at(62, 24), at(52, 25)], '#3A3550'); // 탄창 (살짝 휘어짐)
            bar(18, 74, -6, 6, '#55507A'); // 몸통
            bar(30, 66, -14, -8, '#2B2350'); // 조준경
            bar(28, 32, -15, -6, '#2B2350'); bar(64, 68, -15, -6, '#2B2350');
            { const [lx, ly] = at(30, -11); g.fillStyle = '#8FD8FF'; g.beginPath(); g.arc(lx, ly, 3, 0, 7); g.fill(); }
            bar(74, 126, -5, 5, '#6B6590'); // 총열 덮개
            for (let k = 0; k < 4; k++) { const [vx, vy] = at(82 + k * 11, 0); g.fillStyle = '#2B2350'; g.beginPath(); g.arc(vx, vy, 1.8, 0, 7); g.fill(); }
            bar(126, 170, -2.2, 2.2, '#3A3550'); // 총열
            bar(166, 172, -3.5, 3.5, '#2B2350'); // 소염기
            poly([at(118, -5), at(122, -5), at(121, -11)], '#2B2350', 1.5); // 가늠쇠
            if (S.flash > 0) { const [fx, fy] = at(184, 0); g.fillStyle = '#FFD43B'; g.beginPath(); g.arc(fx, fy, 13, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(fx, fy, 6, 0, 7); g.fill(); }
            // 오른팔
            arm([cx + 30, hy + 46], [cx + 46, hy + 30], trig);
            // ---- 뒤통수 (큰 머리 = 귀엽게) ----
            const hx = cx - 4; const hr = 33;
            g.fillStyle = '#F2C9A0'; g.strokeStyle = ink; g.lineWidth = 2.5;
            [-1, 1].forEach((side) => { g.beginPath(); g.ellipse(hx + side * (hr - 1), hy + 6, 7, 10, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#F4A9A0'; g.beginPath(); g.ellipse(hx + side * (hr - 1), hy + 6, 3, 5, 0, 0, 7); g.fill(); g.fillStyle = '#F2C9A0'; });
            g.fillStyle = '#4A3326'; g.beginPath(); g.arc(hx, hy, hr, 0, 7); g.fill(); g.stroke();
            // 뒷머리 결 + 삐친 머리카락
            g.strokeStyle = '#2F1F16'; g.lineWidth = 2;
            [-16, -6, 4, 14].forEach((dx) => { g.beginPath(); g.moveTo(hx + dx, hy + 6); g.quadraticCurveTo(hx + dx + 3, hy + 20, hx + dx - 1, hy + 30); g.stroke(); });
            g.fillStyle = '#4A3326'; g.strokeStyle = ink; g.lineWidth = 2;
            poly([[hx - 6, hy + 30], [hx - 2, hy + 40], [hx + 3, hy + 31]], '#4A3326', 2);
            // 거꾸로 쓴 모자: 정수리 + 뒤쪽 조절 고리 구멍 사이로 머리카락
            g.fillStyle = '#E0453A'; g.strokeStyle = ink; g.lineWidth = 2.5;
            g.beginPath(); g.arc(hx, hy - 2, hr + 1, Math.PI * 1.03, Math.PI * 1.97); g.quadraticCurveTo(hx, hy + 8, hx - hr - 1, hy - 2 + Math.sin(Math.PI * 0.03) * hr); g.closePath(); g.fill(); g.stroke();
            g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(hx, hy - hr - 1); g.lineTo(hx, hy + 2); g.stroke();
            g.fillStyle = '#4A3326'; g.strokeStyle = ink; g.lineWidth = 2; g.beginPath(); g.ellipse(hx, hy + 1, 9, 6, 0, Math.PI, 0); g.fill(); g.stroke();
            g.fillStyle = '#fff'; g.fillRect(hx - 12, hy + 1, 24, 4); g.strokeRect(hx - 12, hy + 1, 24, 4);
            g.fillStyle = '#FFD43B'; g.beginPath(); g.arc(hx, hy - hr - 1, 4, 0, 7); g.fill(); g.stroke();
            // 손: 왼손은 총 앞을 감싸 쥐고, 오른손 검지는 방아쇠에
            const hand = ([x, y], r = 7.5) => { g.fillStyle = '#F2C9A0'; g.strokeStyle = ink; g.lineWidth = 2.2; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); };
            hand(fore); hand(trig);
            { const [kx, ky] = at(40, 9); g.strokeStyle = '#F2C9A0'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(...trig); g.lineTo(kx, ky); g.stroke(); g.strokeStyle = ink; g.lineWidth = 1; g.stroke(); }
            g.lineCap = 'butt'; g.lineJoin = 'miter';
          }
          if (S.flash > 0) { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, 0, W, H); }
        },
      };
    },
  });
}
