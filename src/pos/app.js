// 🔤 영문법 기초 · 언어의 이해 고 — Chapter 1 품사 · Chapter 2 문장 성분 학습 앱 (고등)
//  문항은 모두 학습지(교사용 정답본) 내용 — 학습지 순서 그대로:
//  1단계 8품사(1-1 · 연습①) → 2단계 청크와 구 · 절(1-2 · 1-3 · 1-4) → 3단계 5품사 청크독해(1-2 시범 · 연습②)
//  → 4단계 관사 → 5단계 문장 성분 → 6단계 문장의 5형식 (Ch3) → 7단계 고등 직독직해 (Ch4) · 학습지 핵심 50문제 (동사 · 빈 컵 단계는 뺌)
//  8문제마다 게임 한 판 — 🥁 드럼 → 🎯 사격 → 🏎️ 카트 순서로 1회차 · 2회차(고난도) · 마지막 두 구간은 고난도 5문제씩
//  ?mode=game = 게임만 · ?mode=quiz = 퀴즈만 (둘 다 체험용 · 기록 안 함)
import chars from '../../data/characters.json';
import { playDrumLesson } from '../games/drum.js';
import { playKartLesson } from '../games/kart.js';
import { playShootPos } from '../games/shoot.js';
import { shuffle } from '../games/engine.js';
import { sfx, setMuted, isMuted } from '../quiz/sound.js';
import { syncMute, unlockAudio, callout, comboCallout, bgm, bgmStop, crewDance } from '../fx/fx.js';
import { fillFaces, charURL } from '../board/charart.js';
import { setPlayer, submitScore, getRanking, rankTableHTML, callApi, queueSend, flushPending, pendingInfo } from '../rank/rank.js';
import config from '../../data/config.json';

/** C = { id, demo, data, tab, hero: { kick, h1, sub } } */
export function startPosApp(C) {
const data = C.data; const ID = C.id;
const Q = new URLSearchParams(location.search);
const DEMO = Q.get('try') === C.demo;
const MODE = ['game', 'quiz'].includes(Q.get('mode')) ? Q.get('mode') : '';
const REC = !DEMO && !MODE; // 순위 · 시트 기록은 정식 학습에서만
const KEY = `${ID}.${DEMO ? 'demo' : MODE || 'save'}.v3`;
const MUSIC = 'jgHop';
const GAME_Q_SEC = 60; const PASS_CUT = 90;
const STAGES = data.stages;
const STAGE_AT = STAGES.reduce((a, st) => [...a, a[a.length - 1] + st.items.length], [0]);
const N_ITEMS = STAGE_AT[STAGE_AT.length - 1];
const CIRC = '①②③④⑤';
// 🎯 배점 (문제 유형 × 난이도)
const PTS = { pick: [100, 150, 200], mc: [150, 200, 250, 300], grid: [150, 200, 250, 300], multi: [200, 250, 300], split: [300, 400, 500], compose: [400, 500, 600] };
const LAB = ['★ 기본', '★★ 중', '🔥 고난도', '🔥 최상'];
const TNAME = { pick: '🔤 품사', mc: '🧠 개념', grid: '🧩 품사 + 단위', multi: '⚡ 연속 풀기', split: '✂️ 청크 나누기', compose: '✍️ 영작' };
const words = (it) => it.ch.flatMap(([, t]) => t.split(' '));
const secOf = (it) => ({ pick: 25, mc: 40, grid: it.rows?.length > 2 ? 50 : 40 }[it.t] || (it.t === 'multi' ? 15 + it.rows.length * (it.short ? 8 : 12) : it.t === 'split' ? 40 + words(it).length * 3 : 40 + it.ch.length * 15));
const PRIZE = {
  total: '🏆 <b>총점 1~3위</b> 특별 상품!',
  games: '🥁 <b>드럼 합계</b> · 🏎️ <b>카트 합계</b> 각각 <b>1~5위</b> 초코파이 · 오예스!',
  perfect: `💯 <b>${N_ITEMS}문제를 하나도 안 틀리면</b> 초코파이 + 오예스 + 오예스 쿠키앤크림 <b>3종 세트!</b>`,
};
// 📚 구간: 8문제 → 게임 → 8문제 → 게임 … · 마지막 두 구간은 고난도 5문제 (총 문제 수가 바뀌어도 같은 규칙)
const SEC_N = 8; const SEC_LAST = 5;
const SECTIONS = (() => {
  const front = Math.max(0, N_ITEMS - SEC_LAST * 2); const a = [];
  for (let i = 0; i < front; i += SEC_N) a.push(Math.min(SEC_N, front - i));
  return [...a, Math.min(SEC_LAST, N_ITEMS - front), Math.max(0, N_ITEMS - front - SEC_LAST)].filter((n) => n > 0);
})();
const SEC_AT = SECTIONS.reduce((a, n) => [...a, a[a.length - 1] + n], [0]);
const HARD_AT = SEC_AT[Math.max(0, SECTIONS.length - 2)]; // 여기부터 고난도 구간
// 🎮 게임: 구간 사이마다 🥁 드럼 → 🎯 사격 → 🏎️ 카트 순서로 한 판씩 · 1회차 → 2회차(고난도) → 3회차 …
const ORDER = ['drum', 'shoot', 'kart'];
const GSPEC = {
  drum: [{ song: 1, about: '8품사 표 · 연습① 단어' }, { song: 'kpop', encore: true, about: '품사 · 청크 · 관사 함정 · 고난도' }],
  shoot: [{ about: '8품사 단어' }, { about: '5품사 청크 (구 · 절) · 고난도' }],
  kart: [{ about: '단어 · 구 · 절 → 어떤 청크?' }, { about: 'Try 함정 · 연습④ 형식 · 연습⑥ 끊어 읽기 · 고난도' }],
};
const GAMES = MODE === 'quiz' ? [] : SEC_AT.slice(1, -1).map((at, k) => {
  const kind = ORDER[k % ORDER.length]; const round = Math.floor(k / ORDER.length) + 1; const dr = Math.min(round, 2); // dr = 쓰는 문제 묶음 (1 · 2)
  return { at, kind, round, dr, hard: round >= 2, ...GSPEC[kind][dr - 1] };
});
const GICON = { drum: '🥁', kart: '🏎️', shoot: '🎯' };
const GNAME = { drum: '품사 드럼', kart: '청크 카트', shoot: '품사 사격장' };
const GROUNDS = Object.fromEntries(ORDER.map((x) => [x, GAMES.filter((g) => g.kind === x).length || 1]));
const KHOW = ['<b>단어 · 구 · 절 → 어떤 청크?</b> 4문제', '<b>Try 함정 뼈대</b> 1문제 + <b>연습④ 몇 형식?</b> 2문제 + <b>연습⑥ 진짜 동사 ○ · 주어 /</b> 2문제'];
const DRUM_Q = 3;
const N_DRUM = GAMES.filter((g) => g.kind === 'drum').length || 2;
const SHOOT_N = (r) => (data.shootRounds[r - 1] || []).length;
const planQ = (g) => ({ drum: DRUM_Q, shoot: SHOOT_N(g.dr), kart: (data.kart[g.dr - 1] || []).length + 4 }[g.kind]);
const SHOOT_TOT = GAMES.filter((g) => g.kind === 'shoot').reduce((a, g) => a + SHOOT_N(g.dr), 0);
const N_KART = GAMES.filter((g) => g.kind === 'kart').length;
const KART_Q = GAMES.filter((g) => g.kind === 'kart').reduce((a, g) => a + (data.kart[g.dr - 1] || []).length, 0);

const app = document.getElementById('app');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const muteBtn = document.getElementById('mute');
muteBtn.textContent = isMuted() ? '🔇' : '🔊';
muteBtn.onclick = () => { setMuted(!isMuted()); syncMute(); muteBtn.textContent = isMuted() ? '🔇' : '🔊'; };

/* ---------------- 5품사 청크 기호 (학습지 1-2) ---------------- */
const CONJ = /^(when|while|although|though|because|since|if|unless|before|after|as soon as|whereas|whether)\b/i;
/** 청크 → 기호 HTML: 명사 밑줄 · 동사 ○ · (형용사) · <부사> · △접속사 · 주어 뒤 / */
function chunkHTML(ch, sl = []) {
  return ch.map(([k, t], i) => {
    const m = t.match(/^(.*?)([.,!?]?)$/); const body = esc(m[1]); const p = m[2];
    const inner = k === 'ad' && CONJ.test(t) ? `△${body}` : body;
    const sym = { n: `<span class="ck n">${inner}</span>`, v: `<span class="ck v">${inner}</span>`, a: `<span class="ck a">(${inner})</span>`, ad: `<span class="ck ad">&lt;${inner}&gt;</span>`, c: `<span class="ck c">△${inner}</span>` }[k];
    return `${sym}${p}${sl.includes(i) ? ' <b class="ck-sl">/</b>' : ''}`;
  }).join(' ');
}
const LEGEND = '<div class="ck-leg"><span class="ck n">명사</span><span class="ck v">동사</span><span class="ck a">(형용사)</span><span class="ck ad">&lt;부사&gt;</span><span class="ck c">△접속사</span><span><b class="ck-sl">/</b> 주어 끊기</span></div>';

/* ---------------- 저장 ---------------- */
let S = null;
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* 저장 불가 */ } };

/** 새 판: 문제는 학습지 순서 그대로 · 게임 문제 배치 */
function newRun(name, char) {
  const items = STAGES.flatMap((st, si) => st.items.map((_, k) => ({ st: si, k })));
  const drum = data.drumQ.map((list) => shuffle(list.map((_, i) => i)).slice(0, DRUM_Q));
  const lanes = shuffle(data.lanes.map((_, i) => i));
  S = { v: 6, name, char, items, i: 0, score: 0, ok: 0, stOk: STAGES.map(() => 0), streak: 0, best: 0, wrongs: [], drum, lanes: [lanes.slice(0, 4), lanes.slice(4, 8)], games: [], seen: [], startedAt: Date.now(), finished: false };
  save();
}

/* ---------------- 배경 ---------------- */
(function background() {
  const bg = document.querySelector('.jg-bg'); if (!bg) return;
  const ids = ['ted', ...chars.players.map((p) => p.id)];
  bg.innerHTML = ids.map((id, k) => `<img src="${charURL(id)}" alt="" style="--x:${(k * 37) % 92}%;--d:${14 + (k % 5) * 3}s;--dl:${-k * 2.3}s;--s:${0.7 + (k % 3) * 0.18}">`).join('')
    + ['🔤', '🥁', '🏎️', '✂️', '⭐', '🎯', '🪑'].map((e, k) => `<i style="--x:${(k * 13 + 5) % 95}%;--d:${10 + k * 2}s;--dl:${-k * 1.7}s">${e}</i>`).join('');
}());

/* ---------------- 화면: 처음 ---------------- */
function heroHTML() {
  return `<div class="jg-hero card">
      <div class="hero-faces"><img class="face" data-face="ted" alt=""><span class="bubble">${MODE === 'game' ? '게임만 골라서 해 봐요! 🎮' : MODE === 'quiz' ? '퀴즈만 차례로 풀어 봐요! 📝' : '자리를 알면 문장이 보인다! 🔥'}</span></div>
      <div class="kick">${C.hero.kick}${MODE ? ` · <b>${MODE === 'game' ? '🎮 게임만 체험' : '📝 퀴즈만 체험'}</b>` : ''}</div>
      <h1>${C.hero.h1}</h1>
      <p class="sub">${C.hero.sub}</p>
      <div class="hero-plan">
        ${MODE === 'game' ? '' : STAGES.map((st) => `<div><i>${st.icon}</i><b>${esc(st.name)}</b><small>${st.items.length}문제 · ${esc(st.sub)}</small></div>`).join('')}
        ${MODE === 'quiz' ? '' : `<div><i>🎮</i><b>게임 ${GAMES.length}판</b><small>${SEC_N}문제마다 한 판 · 🥁 드럼 → 🎯 사격 → 🏎️ 카트 순서 · 2회차는 🔥 고난도</small></div>`}
      </div>
    </div>`;
}
function title() {
  bgm(MUSIC);
  if (MODE) return modeHome();
  const sv = load();
  const can = sv && !sv.finished && sv.v === 6 && sv.items?.length === N_ITEMS;
  app.innerHTML = `${heroHTML()}
    <div class="prize card"><h3>🎁 상품 안내</h3><ul><li>${PRIZE.total}</li><li>${PRIZE.games}</li><li>${PRIZE.perfect}</li></ul></div>
    <div class="btns">
      ${can ? `<button class="primary big" id="cont">▶ 이어하기 · ${esc(sv.name)} (${sv.i}/${N_ITEMS})</button>` : ''}
      <button class="${can ? 'ghost big' : 'primary big'}" id="new">${can ? '처음부터 새로 하기' : '시작하기 ▶'}</button>
      ${sv && sv.finished ? '<button class="ghost big" id="last">🏆 지난 결과 · 순위 보기</button>' : ''}
    </div>`;
  if (DEMO) demoPanel();
  fillFaces(app);
  app.querySelector('#new').onclick = () => { unlockAudio(); if (can && !confirm('지금까지 푼 기록이 지워져요. 새로 시작할까요?')) return; profile(); };
  if (can) app.querySelector('#cont').onclick = () => { unlockAudio(); S = sv; setPlayer(S.name); next(); };
  if (sv && sv.finished) app.querySelector('#last').onclick = () => { S = sv; setPlayer(S.name); result(); };
}

/** 🎮 게임만 · 📝 퀴즈만 체험 첫 화면 (기록 안 됨) */
function modeHome() {
  const sv = load();
  if (!S) S = sv && sv.v === 6 && sv.items?.length === N_ITEMS ? sv : null;
  if (!S) newRun('체험', chars.players[0].id);
  setPlayer(S.name);
  const list = MODE === 'game'
    ? GAMES.map((g, k) => `<button class="mh-b ${S.games[k] ? 'done' : ''}" data-j="${k}"><i>${GICON[g.kind]}</i><b>${GNAME[g.kind]} ${g.round}회차</b><small>${esc(g.about)}${S.games[k] ? ` · ✅ +${(S.games[k].pts || 0).toLocaleString()}` : ''}</small></button>`).join('')
    : STAGES.map((st, si) => `<button class="mh-b" data-s="${si}"><i>${st.icon}</i><b>${esc(st.name)}</b><small>${st.items.length}문제 · ${esc(st.sub)}</small></button>`).join('');
  app.innerHTML = `${heroHTML()}
    <div class="card mode-home"><h3>${MODE === 'game' ? '🎮 해 볼 게임을 고르세요' : '📝 단계를 고르세요'}</h3>
      <p class="muted sm">체험용이에요 — 순위표 · 구글 시트에 기록되지 않아요.${MODE === 'game' ? ' 게임 속 퀴즈도 모두 학습지 내용이에요.' : ' 퀴즈 사이 게임은 빠져요.'}</p>
      <div class="mh-list">${list}</div>
      <button class="primary big" id="seq">${MODE === 'game' ? '▶ 첫 게임부터 차례로' : `▶ ${S.i > 0 && S.i < N_ITEMS ? `이어 풀기 (${S.i}/${N_ITEMS})` : '1단계부터 차례로'}`}</button>
      ${S.i > 0 || S.games.length ? '<button class="ghost big" id="reset">🔄 처음부터 다시</button>' : ''}</div>`;
  fillFaces(app);
  app.querySelectorAll('.mh-b').forEach((b) => {
    b.onclick = () => {
      unlockAudio();
      if (b.dataset.j != null) return gameGate(+b.dataset.j);
      S.i = STAGE_AT[+b.dataset.s]; S.seen = S.seen.filter((x) => x !== +b.dataset.s); save(); next();
    };
  });
  app.querySelector('#seq').onclick = () => {
    unlockAudio();
    if (MODE === 'game') { const k = GAMES.findIndex((_, j) => !S.games[j]); return gameGate(k < 0 ? 0 : k); }
    if (S.i >= N_ITEMS) S.i = 0;
    next();
  };
  const rs = app.querySelector('#reset'); if (rs) rs.onclick = () => { newRun('체험', S.char); modeHome(); };
}

/** 👩‍🏫 체험 패널: 단계 · 게임 · 결과로 바로 가기 (기록 안 됨) */
function demoPanel() {
  const box = document.createElement('div');
  box.className = 'card demo';
  const base = location.pathname;
  box.innerHTML = `<h3>👩‍🏫 선생님 체험 모드</h3><p>순위표 · 구글 시트에 <b>기록되지 않아요</b>. 바로 가고 싶은 곳을 누르세요.</p>
    <div class="demo-btns">${STAGES.map((st, si) => `<button data-s="${si}">${st.icon} ${esc(st.name)}</button>`).join('')}
    ${GAMES.map((g, k) => `<button data-j="${k}">${GICON[g.kind]} ${GNAME[g.kind]} ${g.round}회차</button>`).join('')}
    <button data-j="pass">🎉 결과 · PASS</button><button data-j="np">💪 결과 · NOT PASS</button></div>
    <p class="demo-links">🔗 <a href="${base}?mode=game">🎮 게임만 체험 링크</a> · <a href="${base}?mode=quiz">📝 퀴즈만 체험 링크</a></p>
    <div class="demo-chk"><button id="chk">🔌 구글 시트 연결 확인</button><p id="chkMsg"></p></div>`;
  app.prepend(box);
  box.querySelector('#chk').onclick = async () => {
    const m = box.querySelector('#chkMsg'); m.textContent = '확인 중… (최대 20초)';
    if (!config.rankApi) { m.innerHTML = '❌ data/config.json에 rankApi 주소가 없어요'; return; }
    const P0 = pendingInfo();
    const n = P0.list.filter((x) => /^reportLesson|^submitScore/.test(x.fn)).length;
    try { await callApi('reportLessonStep', []); m.innerHTML = '✅ 최신 버전이에요'; } catch (e) {
      const msg = String((e && e.message) || e);
      if (/unknown fn/.test(msg) || /TypeError/.test(msg) && !/\btab\b/.test(msg)) m.innerHTML = '❌ <b>배포된 Apps Script가 옛 버전이에요.</b><br>배포 → 배포 관리 → ✏️ 편집 → 버전: <b>새 버전</b> → 배포';
      else if (/TypeError|undefined/.test(msg)) m.innerHTML = '✅ <b>연결 정상 · 최신 버전</b>이에요. 학생 기록이 시트에 남아요.';
      else m.innerHTML = `⚠️ 시트에 연결하지 못했어요 (${esc(msg).slice(0, 80)})<br>인터넷 연결 또는 배포 설정(액세스: 모든 사용자)을 확인하세요.`;
    }
    m.innerHTML += `<br>📮 이 기기에 못 보낸 기록 <b>${n}개</b>`;
    await flushPending(); m.innerHTML += `<br>${pendingInfo().list.length ? `⚠️ 아직 ${pendingInfo().list.length}개를 못 보냈어요` : '✅ 남은 기록 없음'}`;
  };
  const blank = (g) => ({ kind: g.kind, raw: 0, pts: 0, qOk: 0, qN: planQ(g), laneOk: 0 });
  box.querySelectorAll('[data-s],[data-j]').forEach((b) => {
    b.onclick = () => {
      unlockAudio(); newRun('체험(선생님)', 'bboy'); setPlayer(S.name);
      const s = b.dataset.s; const j = b.dataset.j;
      if (s != null) {
        S.i = STAGE_AT[+s];
        S.games = GAMES.map((g) => (g.at <= S.i ? blank(g) : null));
        save(); return next();
      }
      if (j === 'pass' || j === 'np') {
        const good = j === 'pass';
        const stOk = good ? STAGES.map((st, si) => st.items.length - (si % 3 === 1 ? 1 : 0)) : STAGES.map((st) => Math.round(st.items.length * 0.7));
        Object.assign(S, { i: N_ITEMS, ok: stOk.reduce((x, y) => x + y, 0), stOk, score: good ? 68000 : 42000, best: 22, wrongs: good ? [{ st: 1, k: 4 }, { st: 4, k: 2 }] : [{ st: 0, k: 5 }, { st: 1, k: 4 }, { st: 2, k: 2 }, { st: 3, k: 1 }], seen: STAGES.map((_, x) => x) });
        S.games = GAMES.map((g) => { const qN = { drum: DRUM_Q, kart: (data.kart[g.dr - 1] || []).length, shoot: SHOOT_N(g.dr) }[g.kind]; return { kind: g.kind, raw: g.kind === 'drum' ? 250000 : 2500, pts: 1, qOk: good ? qN : 3, qN, laneOk: g.kind === 'kart' ? (good ? 4 : 2) : 0 }; });
        save(); return result();
      }
      const k = +j; S.i = GAMES[k].at; S.seen = STAGES.map((_, x) => x).filter((x) => STAGE_AT[x] < S.i);
      S.games = GAMES.map((g, x) => (x < k ? blank(g) : null));
      save(); gameGate(k);
    };
  });
}

function profile() {
  let char = chars.players[0].id;
  app.innerHTML = `<div class="card prof"><h2>✏️ 이름과 캐릭터</h2>
    <label class="fld">이름 (순위표에 올라가요 · 이름만)<input id="nm" maxlength="10" placeholder="예: 민준" autocomplete="off"></label>
    <div class="fld">함께할 캐릭터 <small>카트 레이스에 나와요</small><div class="chars">${chars.players.map((p, k) => `<button class="ch ${k ? '' : 'on'}" data-c="${p.id}"><img src="${charURL(p.id)}" alt=""><span>${esc(p.name)}</span></button>`).join('')}</div></div>
    <button class="primary big" id="go">다음 ▶</button></div>`;
  app.querySelectorAll('.ch').forEach((b) => { b.onclick = () => { char = b.dataset.c; app.querySelectorAll('.ch').forEach((x) => x.classList.toggle('on', x === b)); sfx('tap'); }; });
  app.querySelector('#go').onclick = () => {
    const name = app.querySelector('#nm').value.trim();
    if (!name) { app.querySelector('#nm').focus(); app.querySelector('#nm').classList.add('shake'); return; }
    newRun(name, char); setPlayer(name); guide();
  };
}

function guide() {
  const after = (si) => GAMES.filter((g) => g.at > STAGE_AT[si] && g.at <= STAGE_AT[si + 1]).map((g) => `${g.at}번 뒤 ${GICON[g.kind]} <b>${GNAME[g.kind]} ${g.round}회차</b> (${esc(g.about)})`).join(' · ');
  app.innerHTML = `<div class="card guide"><h2>📋 이렇게 진행돼요 <small>학습지 순서 그대로!</small></h2>
    <p class="rhythm">📚 <b>${SECTIONS.join(' → ')}</b>문제씩 풀고 → 사이사이 🎮 게임 한 판 (🥁 → 🎯 → 🏎️ 순서 · 2회차 🔥 고난도) · 마지막 ${SEC_LAST}문제 × 2 구간은 <b>🔥 고난도</b></p>
    <ol class="steps">
      ${STAGES.map((st, si) => `<li><b>${st.icon} ${esc(st.name)} ${st.items.length}문제</b> — ${esc(st.sub)}${after(si) ? `<br><small>🎮 ${after(si)}</small>` : ''}</li>`).join('')}
      <li><b>🏆 마지막</b> — 게임 속 퀴즈까지 합친 정답률 <em>${PASS_CUT}% 이상이면 PASS!</em> · 총점 · 드럼 · 카트 · 사격 순위</li>
    </ol>
    <div class="score-rule"><b>배점</b> (★ 기본 / ★★ 중 / 🔥 고난도)<br>
      🔤 품사 100~200 · 🧠 개념 · 🧩 품사+단위 150~300 · ⚡ 연속 풀기 200~300 (맞힌 만큼)<br>✂️ 청크 나누기 300~500 · ✍️ 영작 400~600 (맞힌 청크만큼)<br>
      🥁 드럼 퀴즈 500 · 🏎️ 카트 퀴즈 400 · 레인 200 · 🎯 라운드 통과 · 연속 정답 보너스</div>
    ${LEGEND}
    <div class="prize"><h3>🎁 상품</h3><ul><li>${PRIZE.total}</li><li>${PRIZE.games}</li><li>${PRIZE.perfect}</li></ul></div>
    <button class="primary big" id="go">🚀 출발!</button></div>`;
  app.querySelector('#go').onclick = () => { unlockAudio(); next(); };
}

/* ---------------- 진행 ---------------- */
const stageOf = (i) => Math.max(0, STAGE_AT.findIndex((a, k) => i >= a && i < STAGE_AT[k + 1]));
function next() {
  if (MODE !== 'game') {
    const g = GAMES.find((x, k) => S.i >= x.at && !S.games[k]);
    if (g) return gameGate(GAMES.indexOf(g));
  }
  if (S.i >= N_ITEMS) return result();
  const st = stageOf(S.i);
  if (!(S.seen || []).includes(st)) return stageIntro(st);
  question();
}

const TIPS = [
  '<ul><li>🔤 <b>뼈대 4품사</b>(명 · 동 · 형 · 부) vs <b>도우미 4품사</b>(대 · 전 · 접 · 감) · 관사는 형용사</li><li>꼬리(접미사)를 보면 품사가 보인다 · 뜻이 아니라 <b>자리</b>가 품사를 정한다</li><li>⚠️ however · nevertheless = 부사 / despite · instead of = 전치사</li></ul>',
  `<ul><li>① 동사 ○ 먼저 → 주어 뒤 / · 앞 꾸밈은 명사와 함께 밑줄 · 뒤 꾸밈만 ( ) · 보어 형용사 ( ) · 부사절 &lt;△ &gt;</li><li>✂️ 단어 사이를 눌러 칸막이 <b>|</b> 를 넣어요 — 동사(조동사 · not 포함)는 한 덩어리</li></ul>${LEGEND}`,
  `<ul><li>구 = 두 단어 이상 · 주어+동사 ✕ / 절 = 주어+동사 ○ · 접속사가 이끎 · 동사는 절이 될 수 없다</li><li>품사 + 단위 = 청크 이름 (명사구 · 형용사절 · 부사구 …)</li><li>꾸미는 말이 명사 → ( 형용사구 ) · 동사 · 형용사 · 문장 → &lt; 부사구 &gt;</li></ul>${LEGEND}`,
  '<ul><li>관사는 형용사 — 명사와 함께 큰 밑줄</li><li>a / an = 첫 <b>소리</b> · the = 바로 그 · 하나뿐 · 최상급 · 악기</li><li>X = 셀 수 없는 명사 · 운동 · 식사 · 과목 · 언어 · by + 교통 · 본래 목적</li></ul>',
  '<ul><li>품사 = 신분 · 성분 = 자리 — 동사(V) → 주어(S) → O 또는 C → 나머지 M</li><li>"=" 가 되면 보어(C) · 누구를 · 무엇을이면 목적어(O)</li><li>보어 자리엔 명사 · 형용사만 — 부사 ✕</li></ul>',
  '<ul><li>수식어 ( ) &lt; &gt; 를 걷어내면 뼈대는 딱 다섯 가지 — S V · S V C · S V O · S V O O · S V O C</li><li>2형식 동사 + 형용사 · 4형식 → 3형식 to / for / of · 5형식 보어 모양은 동사가 정한다</li><li>⚠️ 목적어 뒤 for · to + 명사 = 수식어 → 3형식!</li></ul>',
  '<ul><li>📖 고등 모드 3단계: ① 진짜 동사 ○ → ② 그 앞이 주어 / → ③ 뒤꾸밈 ( ) · 부사 &lt; &gt;</li><li>to V · V-ing · p.p. 는 <b>가짜 동사</b> — 시제를 가진 동사만 진짜</li><li>주어가 길어지는 4가지: 뒤 꾸밈 · 동명사 · to부정사 · 명사절 · 가주어 It</li></ul>',
];
function stageIntro(st) {
  const T = STAGES[st];
  app.innerHTML = `${topHTML()}<div class="card gate stage">
    <div class="g-ico">${T.icon}</div><div class="kick">STAGE ${st + 1} / ${STAGES.length}</div>
    <h2>${esc(T.name)}</h2><p>${esc(T.sub)}</p>
    ${TIPS[st] || ''}
    <button class="primary big" id="go">${T.icon} ${st + 1}단계 시작!</button></div>`;
  sfx('reveal');
  app.querySelector('#go').onclick = () => { S.seen = [...(S.seen || []), st]; save(); next(); };
}

function topHTML() {
  const pct = (S.i / N_ITEMS) * 100;
  const marks = GAMES.map((g, k) => `<i class="gm ${S.games[k] ? 'done' : ''}" style="left:${(g.at / N_ITEMS) * 100}%">${GICON[g.kind]}</i>`).join('');
  const st = stageOf(Math.min(S.i, N_ITEMS - 1));
  return `<div class="jg-top card">
    <div class="who"><img src="${charURL(S.char)}" alt=""><b>${esc(S.name)}</b><span class="sc">⭐ ${S.score.toLocaleString()}</span>${S.streak >= 2 ? `<span class="st">🔥 ${S.streak}연속</span>` : ''}</div>
    <div class="track"><div class="fill" style="width:${pct}%"></div>${marks}<img class="runner" src="${charURL(S.char)}" alt="" style="left:${pct}%"></div>
    <div class="cnt">${STAGES[st].icon} ${st + 1}단계 · ${S.i}/${N_ITEMS} · 🏁</div></div>`;
}

// 채점: 대소문자 · 문장부호 무시, 줄임말은 풀어서 (didn't = did not)
const norm = (s) => String(s || '').toLowerCase().replace(/[’`]/g, "'").replace(/\bcan't\b/g, 'can not').replace(/\bcannot\b/g, 'can not').replace(/\bwon't\b/g, 'will not').replace(/n't\b/g, ' not')
  .replace(/[.!?,]+/g, '').replace(/\s+/g, ' ').trim();

let qTimer = null;
function question() {
  const it = S.items[S.i]; const q = STAGES[it.st].items[it.k];
  const lv = Math.min((q.d || 2) - 1, PTS[q.t].length - 1);
  const base = PTS[q.t][lv];
  const SEC = secOf(q);
  const sx = Math.max(0, SEC_AT.findIndex((a, k) => S.i >= a && S.i < SEC_AT[k + 1]));
  const hardZ = S.i >= HARD_AT && SECTIONS.length > 2;
  const head = `<div class="qhead ${hardZ ? 'hard' : ''}"><b class="qnum">문제 ${S.i + 1}<small> / ${N_ITEMS}</small></b><span class="qsecn">${hardZ ? '🔥 고난도 ' : '📚 '}구간 ${sx + 1} · <b>${S.i - SEC_AT[sx] + 1}</b>/${SECTIONS[sx]}</span></div>
    <div class="qtag"><span class="l stg${it.st}">${STAGES[it.st].icon} ${it.st + 1}단계</span>${q.part ? `<span class="pt-part">📄 ${esc(q.part)}</span>` : ''}<span class="lv lv${Math.min(lv, 2) + 1}">${LAB[lv]}</span><span class="pt">${base}점</span></div>`;
  let body = ''; let prompt = '';
  // 🧭 화면 순서: ❓ 문제(발문) → 📖 제시문(문장 · 예문 · 지문) → 💡 참고(문제 아님) → ✅ 답하는 곳(보기)
  const SK = { sen: '📖 문장', ex: '📖 예문', pas: '📖 지문' };
  const askHTML = `<div class="qask"><span class="qlbl">❓ 문제</span><p>${q.q}</p></div>`;
  const senHTML = q.s ? `<div class="sbox ${q.sk || 'sen'}"><span class="slbl">${SK[q.sk] || '📖 문장'}</span><div class="sen">${q.s}</div></div>` : '';
  const tipHTML = q.tip ? `<p class="qtip"><b>💡 참고</b> ${q.tip}</p>` : '';
  const olbl = (t) => `<div class="olbl"><span>✏️ 여기서 답하세요</span>${t}</div>`;
  const bar = (id, txt) => `<div class="qbar"><button class="primary big" id="${id}"${id === 'gok' || id === 'mok' ? ' disabled' : ''}>${txt}</button></div>`;
  if (q.t === 'pick' || q.t === 'mc') {
    prompt = askHTML + senHTML + tipHTML;
    body = olbl(`알맞은 것 <b>하나</b>를 누르면 바로 채점돼요`) + (q.t === 'pick'
      ? `<div class="opts p8">${q.o.map((o, k) => `<button class="opt" data-k="${k}">${esc(o)}</button>`).join('')}</div>`
      : `<div class="opts col">${q.o.map((o, k) => `<button class="opt" data-k="${k}"><b>${CIRC[k]}</b> ${o}</button>`).join('')}</div>`);
  } else if (q.t === 'grid') {
    const RL = q.rl || ['품사', '단위'];
    prompt = askHTML + senHTML + tipHTML;
    body = olbl(`<b>${RL.length}줄</b> 모두 하나씩 고르고 [확인] — ${RL.map((x) => `<b>${esc(x)}</b>`).join(' → ')}`)
      + q.rows.map((row, r) => `<div class="grow" style="--n:${row.length}"><small>${esc(RL[r])}</small>${row.map((o, k) => `<button class="gsel" data-r="${r}" data-k="${k}">${esc(o)}</button>`).join('')}</div>`).join('')
      + bar('gok', `☝️ 줄마다 하나씩 고르세요 (0/${q.rows.length})`);
  } else if (q.t === 'multi') {
    prompt = askHTML + senHTML + tipHTML;
    body = olbl(`<b>${q.rows.length}줄</b> 모두 — 줄마다 하나씩 고르고 [확인]`)
      + `<div class="multi ${q.short ? 'short' : ''}">${q.rows.map((row, r) => `<div class="mrow"><div class="mw"><i class="mno">${r + 1}</i>${row.w}</div><div class="mopts" style="--n:${(row.o || q.opts).length}">${(row.o || q.opts).map((o, k) => `<button class="msel" data-r="${r}" data-k="${k}">${esc(o)}</button>`).join('')}</div></div>`).join('')}</div>
      ${bar('mok', `☝️ 줄마다 하나씩 고르세요 (0/${q.rows.length})`)}`;
  } else if (q.t === 'split') {
    const W = words(q);
    prompt = askHTML + tipHTML;
    body = olbl('단어 사이를 눌러 칸막이 <b>|</b> 를 넣으세요 (다시 누르면 지워져요)') + `<div class="split">${W.map((w, k) => `<span class="w">${esc(w)}</span>${k < W.length - 1 ? `<button class="gap" data-g="${k}" aria-label="칸막이"></button>` : ''}`).join('')}</div>
      <p class="qtip"><b>💡 해석 (참고)</b> ${esc(q.ko)}</p>${bar('sok', '✅ 다 나눴어요 · 확인')}`;
  } else {
    prompt = askHTML + tipHTML + (q.given ? `<p class="qtip"><b>📄 학습지 힌트</b> ( ${q.given.map(esc).join(', ')} )</p>` : '');
    const hintRow = (n) => `<div class="chint">${(q.hint ? q.hint[n] : q.ch[n][1].split(' ').map(() => null)).map((h) => (h ? `<b>${esc(h.replace(/[?.]$/, ''))}</b>` : '<i></i>')).join('')}</div>`;
    body = olbl('왼쪽 한글 청크를 보고, 오른쪽 칸에 영어로 쓰세요') + `<div class="comp">${q.ch.map(([k], n) => `<div class="crow"><span class="cko ck-${k}">${esc(q.ko[n])}</span><div class="cin"><input data-n="${n}" autocomplete="off" autocapitalize="off" spellcheck="false">${hintRow(n)}</div></div>`).join('')}</div>
      <p class="muted sm">▢ 한 칸 = 단어 하나 · <b class="hl">노란 힌트</b> = 학습지에 주어진 단어 (알맞은 형태로) · 문장 끝 ${esc(q.end || '.')} 는 안 써도 돼요</p>${bar('cok', '✅ 다 썼어요 · 확인')}`;
  }
  app.innerHTML = `${topHTML()}<div class="card qcard">${head}<div class="wtimer"><b id="qsec">${SEC}</b><div class="wbar"><i id="qbi"></i></div></div>${prompt}<div class="ans">${body}</div><div id="fb"></div></div>`;
  window.scrollTo(0, 0);
  let over = false;
  const t0 = performance.now();
  clearInterval(qTimer);
  qTimer = setInterval(() => {
    const left = Math.max(0, SEC - (performance.now() - t0) / 1000);
    const sec = app.querySelector('#qsec'); const bi = app.querySelector('#qbi'); if (!sec) return clearInterval(qTimer);
    sec.textContent = Math.ceil(left); sec.classList.toggle('low', left <= 10); bi.style.width = `${(left / SEC) * 100}%`; bi.classList.toggle('low', left <= 10);
    if (left <= 0) { clearInterval(qTimer); submit(true); }
  }, 100);
  const finish = (ok, frac, fbHTML) => { if (over) return; over = true; clearInterval(qTimer); app.querySelectorAll('button:not(#nx), input').forEach((x) => { x.disabled = true; }); grade(it, q, ok, frac, base, fbHTML); };
  let submit = () => {};
  if (q.t === 'pick' || q.t === 'mc') {
    const show = (pick) => { app.querySelectorAll('.opt').forEach((x) => { if (+x.dataset.k === q.a) x.classList.add('right'); else if (+x.dataset.k === pick) x.classList.add('wrong'); }); };
    app.querySelectorAll('.opt').forEach((b) => { b.onclick = () => { const k = +b.dataset.k; show(k); finish(k === q.a, k === q.a ? 1 : 0, ''); }; });
    submit = () => { show(-1); finish(false, 0, '⏰'); };
  } else if (q.t === 'grid' || q.t === 'multi') {
    const G = q.t === 'grid'; const SEL = G ? '.gsel' : '.msel'; const OK = G ? '#gok' : '#mok';
    const ans = G ? q.a : q.rows.map((r) => r.a); const sel = ans.map(() => null);
    app.querySelectorAll(SEL).forEach((b) => { b.onclick = () => { const r = +b.dataset.r; sel[r] = +b.dataset.k; app.querySelectorAll(`${SEL}[data-r="${r}"]`).forEach((x) => x.classList.toggle('on', x === b)); sfx('tap');
      const okB = app.querySelector(OK); const n = sel.filter((v) => v !== null).length; okB.disabled = n < sel.length; okB.textContent = n < sel.length ? `☝️ 줄마다 하나씩 고르세요 (${n}/${sel.length})` : '✅ 다 골랐어요 · 확인'; }; });
    submit = (late) => {
      app.querySelectorAll(SEL).forEach((x) => { const r = +x.dataset.r; const k = +x.dataset.k; if (k === ans[r]) x.classList.add('right'); else if (k === sel[r]) x.classList.add('wrong'); });
      const n = sel.filter((v, r) => v === ans[r]).length; finish(n === ans.length, n / ans.length, late ? '⏰' : '');
    };
    app.querySelector(OK).onclick = () => submit(false);
  } else if (q.t === 'split') {
    const on = new Set();
    app.querySelectorAll('.gap').forEach((b) => { b.onclick = () => { const g = +b.dataset.g; if (on.has(g)) on.delete(g); else on.add(g); b.classList.toggle('on', on.has(g)); sfx('tap'); }; });
    const ans = new Set(); let c = -1; q.ch.slice(0, -1).forEach(([, t]) => { c += t.split(' ').length; ans.add(c); });
    submit = (late) => {
      app.querySelectorAll('.gap').forEach((b) => { const g = +b.dataset.g; b.classList.toggle('miss', ans.has(g) && !on.has(g)); b.classList.toggle('bad', !ans.has(g) && on.has(g)); b.classList.toggle('good', ans.has(g) && on.has(g)); });
      const right = [...ans].filter((g) => on.has(g)).length; const wrong = [...on].filter((g) => !ans.has(g)).length;
      const ok = right === ans.size && wrong === 0;
      finish(ok, Math.max(0, (right - wrong) / ans.size), late ? '⏰' : '');
    };
    app.querySelector('#sok').onclick = () => submit(false);
  } else {
    const ins = [...app.querySelectorAll('.comp input')];
    setTimeout(() => ins[0]?.focus(), 50);
    ins.forEach((inp, n) => { inp.onkeydown = (e) => { if (e.key === 'Enter') { if (n < ins.length - 1) ins[n + 1].focus(); else submit(false); } }; });
    submit = (late) => {
      let n = 0;
      ins.forEach((inp, k) => { const good = norm(inp.value) === norm(q.ch[k][1]); if (good) n++; inp.classList.add(good ? 'right' : 'wrong'); if (!good) inp.parentNode.insertAdjacentHTML('beforeend', `<small class="cans">→ ${esc(q.ch[k][1])}</small>`); });
      finish(n === ins.length, n / ins.length, late ? '⏰' : '');
    };
    app.querySelector('#cok').onclick = () => submit(false);
  }
}

function grade(it, q, ok, frac, base, late) {
  let pts = 0;
  const partial = ['split', 'compose', 'multi'].includes(q.t) ? Math.round(base * frac * 0.6) : 0; // 다 맞히지 못해도 맞힌 만큼 조금
  if (ok) {
    S.streak++; S.best = Math.max(S.best, S.streak); S.ok++; S.stOk[it.st]++;
    pts = base + Math.min(10, S.streak) * 10;
    if (!comboCallout(S.streak, `${S.streak}연속 정답!`)) sfx('ok');
  } else {
    S.streak = 0; S.wrongs.push({ st: it.st, k: it.k }); sfx('no'); pts = partial;
  }
  S.score += pts; S.itemPts = (S.itemPts || 0) + pts;
  S.i++; save();
  let ansHTML = '';
  if (q.t === 'pick' || q.t === 'mc') ansHTML = `${q.t === 'pick' ? esc(q.o[q.a]) : `${CIRC[q.a]} ${q.o[q.a]}`}`;
  else if (q.t === 'grid') ansHTML = q.rows.map((row, r) => esc(row[q.a[r]])).join(' · ');
  const chunk = q.ch ? `<div class="ck-ans">${chunkHTML(q.ch, q.sl || [])}</div>${q.t === 'split' ? `<div class="fb-s">${esc(q.ko)}</div>` : ''}` : '';
  const fb = app.querySelector('#fb');
  fb.innerHTML = `<div class="fb ${ok ? 'ok' : 'no'}"><div class="fb-h">${ok ? `⭕ 정답! <b>+${pts}</b>` : `${late ? '⏰ 시간 끝!' : '❌ 아쉬워요!'}${ansHTML ? ` 정답은 <b>${ansHTML}</b>` : ''}${pts ? ` <small>(맞힌 만큼 +${pts})</small>` : ''}`}</div>
    ${chunk}${q.x ? `<div class="fb-s">${q.x}</div>` : ''}</div>`;
  const gk = GAMES.findIndex((g, k) => S.i >= g.at && !S.games[k]);
  const nxL = gk >= 0 ? `🎮 게임 시간! ${GICON[GAMES[gk].kind]} ▶` : S.i >= N_ITEMS ? '🏆 결과 보기 ▶' : STAGE_AT.includes(S.i) ? `${STAGES[stageOf(S.i)].icon} 다음 단계로 ▶` : `다음 문제 (${S.i + 1}번) ▶`;
  let qb = app.querySelector('.qbar'); if (!qb) { qb = document.createElement('div'); qb.className = 'qbar'; }
  app.querySelector('.qcard').appendChild(qb); // 피드백 아래 맨 끝으로
  qb.classList.add('done'); qb.innerHTML = `<button class="primary big ${ok ? 'ok' : 'no'}" id="nx">${nxL}</button>`;
  const b = qb.querySelector('#nx'); b.onclick = next;
  fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  if (ok && !q.ch && q.t !== 'multi') setTimeout(() => { if (app.contains(b)) next(); }, 1600); else b.focus();
}

/* ---------------- 🎮 게임 ---------------- */
function gameGate(k) {
  const g = GAMES[k];
  const info = {
    drum: `<p>떨어지는 <b>영어 · 한글 단어</b>를 박자에 맞춰 그 <b>품사 버튼</b>으로 쿵! — 맞히면 노트가 <b>품사 이름</b>으로 바뀌어요<br>중간 퀴즈 ${DRUM_Q}번 — <b>${esc(g.about)}</b></p>
      <ul>${g.hard ? '<li>🔥 <b>2회차 고난도</b> — 🎧 K-POP 곡 · 노트가 더 빠르고 많아요 · 꼬리로 속이는 단어 (friendly · alternative · nevertheless …)</li><li>🎤 다 치면 <b>앙코르</b> — 🤘 록 · 🎸 펑키 중 골라 한 곡 더 (점수 추가)</li>' : ''}<li>⏱ 한 문제 <b>1분</b> (푸는 동안 연주는 잠깐 멈춤)</li><li>⭕ 정답이면 <b>🥁 드럼 솔로 + 관객 환호</b></li><li>퀴즈 정답 1개마다 총점 <b>+500</b></li></ul>`,
    kart: `<p>6명 레이스! 퀴즈 존 <b>${(data.kart[g.dr - 1] || []).length}곳</b>에서 ${KHOW[g.dr - 1]}<br><b>품사 레인 4번</b>에서는 위에 나온 단어의 품사 레인으로 달려요</p>
      <ul>${g.hard ? '<li>🔥 <b>2회차 고난도</b> — 상대 카트가 더 빠르고 · 바나나가 더 많고 · 빗길이 두 배!</li>' : ''}<li>✍️ 퀴즈 존 한 문제 <b>1분</b></li><li>🛣 품사 레인 정답 → 부스터 + 게이지 50%</li><li>퀴즈 · 레인 정답마다 총점 <b>+400 / +200</b></li></ul>`,
    shoot: g.dr === 1 ? `<p><b>1판 · 품사 사격</b> — 라운드마다 지시된 <b>품사</b>가 적힌 과녁만 탕!<br>${data.shootRounds[0].map((R) => R.target).join(' → ')}</p>
      <ul><li>⏱ 라운드당 <b>${data.shootRounds[0][0].sec}초</b> · ${SHOOT_N(1)}라운드</li><li>✅ 맞힌 수 − 틀린 수 <b>5개 이상</b>이면 라운드 통과</li><li>⚠️ however(부사) · despite(전치사) 같은 함정 과녁!</li></ul>`
      : `<p><b>2판 · 5품사 청크 사격</b> — 단어가 아니라 <b>덩어리(구 · 절)</b>!<br>${data.shootRounds[1].map((R) => R.target).join(' → ')}</p>
      <ul>${g.hard ? '<li>🔥 <b>2회차 고난도</b> — 과녁이 더 빨리 숨고 더 자주 나와요</li>' : ''}<li>⏱ 라운드당 <b>${data.shootRounds[1][0].sec}초</b> · ${SHOOT_N(2)}라운드</li><li>( ) 안 말은 꾸밈을 받는 명사 — ( ) 뒤 덩어리는 형용사구 · 형용사절</li><li>✅ 맞힌 수 − 틀린 수 <b>${g.hard ? 6 : 5}개 이상</b>이면 라운드 통과</li></ul>`,
  }[g.kind];
  const done = MODE === 'game' ? '<button class="ghost big" id="gb">◀ 게임 목록</button>' : '';
  app.innerHTML = `${MODE === 'game' ? '' : topHTML()}<div class="card gate ${g.kind}">
    <div class="g-ico">${GICON[g.kind]}</div>
    <div class="kick">${g.round}회차 · GAME ${k + 1}/${GAMES.length}${g.hard ? ' · 🔥 고난도' : ''}</div>
    <h2>${GNAME[g.kind]} <small>${g.round}회차</small></h2>
    ${info}
    ${g.kind === 'shoot' || !REC ? '' : `<div class="prize small">${PRIZE.games}</div>`}
    <button class="primary big" id="gp">${{ drum: '🥁 연주 시작!', kart: '🏁 레이스 시작!', shoot: '🎯 사격 시작!' }[g.kind]}</button>${done}</div>`;
  app.querySelector('#gp').onclick = () => playGame(k);
  const gb = app.querySelector('#gb'); if (gb) gb.onclick = modeHome;
}

async function playGame(k) {
  const g = GAMES[k];
  unlockAudio(); syncMute(); bgmStop(); setPlayer(S.name);
  let r;
  if (g.kind === 'drum') {
    const quizzes = S.drum[g.dr - 1].map((i) => {
      const q = data.drumQ[g.dr - 1][i];
      return { tag: `${esc(g.about)} · 500점`, pts: 500, sentHTML: q.s, ask: q.q, opts: q.o.map((l, n) => ({ v: String(n), label: l })), ans: String(q.a), ansLabel: q.o[q.a], explain: q.x };
    });
    r = await playDrumLesson({ song: g.song, round: g.round, rounds: GROUNDS.drum, quizzes, quizSec: GAME_Q_SEC, words: (g.hard && data.drumWords2) || data.drumWords, hard: !!g.hard, encore: !!g.encore, prizeNote: '드럼 합계 1~5위 초코파이 · 오예스!', gramLabel: g.about, title: '🥁 품사 드럼', quizLabel: '학습지',
      noteHow: '<span class="hk c">🔤 영어 · 한글 단어 노트</span> 맞히면 <b>품사 이름</b>으로 바뀌어요!' });
  } else if (g.kind === 'kart') {
    const quizzes = data.kart[g.dr - 1].map((q) => {
      const order = shuffle(q.o.map((_, j) => j));
      return { src: `${q.src} · 400점`, pts: 400, ko: q.ko, html: q.html, ask: q.ask, blanks: 0, opts: order.map((j) => q.o[j]), ans: order.indexOf(q.a), full: q.full, tip: q.tip };
    });
    const lanes = S.lanes[g.dr - 1].map((i) => { const L = data.lanes[i]; return { ...L, labels: shuffle(L.labels.slice()) }; });
    r = await playKartLesson({ charId: S.char, name: S.name, round: g.round, rounds: GROUNDS.kart, hard: !!g.hard, quizzes, lanes, quizSec: GAME_Q_SEC, prizeNote: '카트 합계 1~5위 초코파이 · 오예스!', title: '🏎️ 청크 카트', qName: g.dr === 1 ? '청크' : '형식',
      quizHow: KHOW[g.dr - 1], laneHow: '품사' });
  } else {
    r = await playShootPos({ list: data.shootRounds[g.dr - 1], bank: data.shootBank, round: g.round, rounds: GROUNDS.shoot, title: g.dr === 1 ? '🎯 품사 사격장' : '🎯 5품사 청크 사격장', need: g.hard ? 6 : 5, hard: !!g.hard });
  }
  bgm(MUSIC);
  if (r.quit) {
    app.innerHTML = `${MODE === 'game' ? '' : topHTML()}<div class="card gate"><h2>게임을 그만뒀어요</h2><p>다시 하면 점수를 받을 수 있어요!</p>
      <button class="primary big" id="re">🔁 다시 하기</button><button class="ghost big" id="sk">${MODE === 'game' ? '◀ 게임 목록' : '건너뛰기 (0점)'}</button></div>`;
    app.querySelector('#re').onclick = () => playGame(k);
    app.querySelector('#sk').onclick = () => { if (MODE === 'game') return modeHome(); S.games[k] = { kind: g.kind, raw: 0, pts: 0, qOk: 0, qN: planQ(g), laneOk: 0 }; save(); next(); };
    return;
  }
  const raw = Math.round(r.score || 0);
  const qOk = r.qOk || 0; const laneOk = r.laneOk || 0;
  const pts = g.kind === 'drum' ? Math.round(raw / 100) + (r.qPts ?? qOk * 500) : g.kind === 'kart' ? raw + (r.qPts ?? qOk * 400) + laneOk * 200 : Math.round(raw / 2) + qOk * 300;
  const qN = r.qN ?? 5;
  S.games[k] = { kind: g.kind, raw, pts, qOk, qN, laneOk, place: r.place };
  S.score += pts; save();
  reportStep(k);
  const head = { drum: `학습지 퀴즈 ${qOk}/${qN} 정답!`, kart: `${g.dr === 1 ? '청크' : '뼈대 · 형식'} 퀴즈 ${qOk}/${qN} · 레인 ${laneOk}/${r.laneN || 4}`, shoot: `라운드 통과 ${qOk}/${qN}` }[g.kind];
  const sub = { drum: `드럼 점수 ${raw.toLocaleString()}`, kart: `${r.place || '-'}등 골인 · 카트 점수 ${raw.toLocaleString()}`, shoot: `사격 점수 ${raw.toLocaleString()}` }[g.kind];
  const nextLabel = MODE === 'game' ? '◀ 게임 목록' : S.i >= N_ITEMS ? '🏆 결과 보기 ▶' : STAGE_AT.includes(S.i) ? `${STAGES[stageOf(S.i)].icon} ${stageOf(S.i) + 1}단계로 ▶` : `${STAGES[stageOf(S.i)].icon} ${S.i + 1}번 문제로 ▶`;
  app.innerHTML = `${MODE === 'game' ? '' : topHTML()}<div class="card gate done"><div class="g-ico">${GICON[g.kind]}</div>
    <h2>${head}</h2><p>${sub}</p>
    <div class="gain">총점 <b>+${pts.toLocaleString()}</b></div>
    <button class="primary big" id="gn">${nextLabel}</button></div>`;
  callout(qOk >= qN - 1 ? 'legend' : 'wow', `+${pts}`);
  app.querySelector('#gn').onclick = MODE === 'game' ? modeHome : next;
}

/** 📊 단계별 기록: 게임 하나 끝낼 때마다 시트 「(탭)_단계」에 한 줄 */
function reportStep(k) {
  if (!config.rankApi || !REC) return;
  const g = GAMES[k]; const G = S.games[k];
  const row = { tab: C.tab, name: S.name, step: `${k + 1}/${GAMES.length} ${GNAME[g.kind]} ${g.round}`, wordsDone: S.i, wordN: N_ITEMS, wordOk: S.ok, wordAcc: S.i ? Math.round((S.ok / S.i) * 100) : 0, wordPts: S.itemPts || 0,
    gameRaw: G.raw, gamePts: G.pts, gameOk: `${G.qOk}/${G.qN}${g.kind === 'kart' ? ` · 레인 ${G.laneOk || 0}/4` : ''}`, total: S.score, minutes: Math.round((Date.now() - S.startedAt) / 60000) };
  callApi('reportLessonStep', [row]).then(() => flushPending()).catch(() => queueSend('reportLessonStep', [row]));
}

/* ---------------- 🏆 결과 ---------------- */
function stats() {
  const played = S.games.filter(Boolean);
  const sum = (kind, f = 'raw') => played.filter((g) => g.kind === kind).reduce((a, g) => a + (g[f] || 0), 0);
  const gOk = played.reduce((a, g) => a + (g.qOk || 0) + (g.laneOk || 0), 0);
  const gN = GAMES.reduce((a, g, k) => a + (S.games[k] ? (S.games[k].qN || 0) + (g.kind === 'kart' ? 4 : 0) : planQ(g)), 0);
  const ok = S.ok + gOk; const N = N_ITEMS + gN;
  const acc = Math.round((ok / N) * 100);
  return { drum: sum('drum'), kart: sum('kart'), shoot: sum('shoot'), dq: sum('drum', 'qOk'), kq: sum('kart', 'qOk'), lane: sum('kart', 'laneOk'), sh: sum('shoot', 'qOk'), ok, N, acc, pass: acc >= PASS_CUT };
}

function retryShow(acc) {
  const ov = document.createElement('div');
  ov.className = 'retry-show';
  const crew = ['ted', 'bboy', 'latina', 'braids', 'disco'];
  ov.innerHTML = `<div class="rs-sky"><i>☁️</i><i>☁️</i><i>🌈</i></div>
    <div class="rs-title"><b>NOT PASS</b><span>다음에 재도전!</span></div>
    <div class="rs-crew">${crew.map((id, k) => `<div class="rs-c" style="--k:${k}"><img src="${charURL(id)}" alt="">${k === 0 ? '<div class="rs-sign">💪 다음에 재도전!</div>' : `<em>${['파이팅!', '할 수 있어!', '한 번 더!', '거의 다 왔어!'][k - 1]}</em>`}</div>`).join('')}</div>
    <div class="rs-info">PASS 기준: 정답률 <b>${PASS_CUT}% 이상</b> · 나의 정답률 <b>${acc}%</b><br><small>틀린 문제를 복습하고 다시 도전해요!</small></div>
    <button class="primary big" id="rsOk">다시 도전할게요! 💪</button>`;
  document.body.appendChild(ov);
  sfx('end');
  ov.querySelector('#rsOk').onclick = () => ov.remove();
}

const qText = (q) => (q.ch ? chunkHTML(q.ch, q.sl || []) : q.t === 'multi' ? q.rows.map((r) => `${r.w} → <b>${esc((r.o || q.opts)[r.a])}</b>`).join(' · ') : `${q.s || ''} ${q.q ? `<small>${q.q}</small>` : ''}`);
const wrongLabel = (w) => { const q = STAGES[w.st].items[w.k]; return `${q.part || ''} ${q.ch ? q.ch.map(([, t]) => t).join(' ') : (q.s || q.q || '').replace(/<[^>]+>/g, '')}`; };
async function result() {
  const T = stats();
  const seenW = new Set(); const wrongs = S.wrongs.filter((w) => { const key = `${w.st}.${w.k}`; if (seenW.has(key)) return false; seenW.add(key); return true; });
  const perfect = S.wrongs.length === 0;
  const first = !S.finished;
  S.finished = true; save();
  bgm(MUSIC);
  const quizOnly = MODE === 'quiz';
  app.innerHTML = `<div class="card res ${T.pass ? 'pass' : 'notpass'}">
    <div class="kick">FINISH! · ${esc(S.name)}${MODE ? ' · 체험' : ''}</div>
    <h2>🏆 총점 <b>${S.score.toLocaleString()}</b>점 <span class="stamp ${T.pass ? 'ok' : 'no'}">${T.pass ? 'PASS' : 'NOT PASS'}</span></h2>
    <div class="acc">전체 정답률 <b>${T.acc}%</b> <small>(${quizOnly ? '퀴즈' : '게임 포함'} ${T.ok}/${T.N} · PASS 기준 ${PASS_CUT}% 이상)</small></div>
    ${T.pass ? '<div class="pass-msg">🎉 PASS! 자리를 알면 문장이 보인다!</div>' : `<div class="retry-msg">💪 다음에 재도전! <small>PASS 기준 정답률 ${PASS_CUT}% 이상 — 틀린 문제를 복습하고 다시 도전해요</small></div>`}
    ${perfect ? `<div class="perfect">💯 ${N_ITEMS}문제 전부 정답!<br><small>초코파이 + 오예스 + 오예스 쿠키앤크림 3종 세트 대상!</small></div>` : ''}
    <div class="bd">
      ${STAGES.map((st, si) => `<div><i>${st.icon}</i><b>${S.stOk[si]}/${st.items.length}</b><small>${esc(st.name)}</small></div>`).join('')}
      ${quizOnly ? '' : `<div><i>🥁</i><b>${T.dq}/${DRUM_Q * N_DRUM}</b><small>드럼 퀴즈 · ${T.drum.toLocaleString()}</small></div>
      <div><i>🏎️</i><b>${T.kq}/${KART_Q}</b><small>카트 퀴즈 · 레인 ${T.lane}/${N_KART * 4}</small></div>
      <div><i>🎯</i><b>${T.sh}/${SHOOT_TOT}</b><small>사격 라운드 · ${T.shoot.toLocaleString()}</small></div>`}
    </div>
    <p class="muted">문제 점수 ${(S.itemPts || 0).toLocaleString()} · 최고 ${S.best}연속${quizOnly ? '' : ` · 카트 합계 ${T.kart.toLocaleString()}`}</p>
    ${MODE ? '<p class="muted">체험 모드라서 순위표 · 시트에 기록하지 않았어요.</p>' : '<div id="rk"><p class="rk-wait">🏆 순위 계산 중… (구글 시트에 기록하는 중)</p></div>'}
    ${MODE ? '' : `<div class="prize"><h3>🎁 상품 안내</h3><ul><li>${PRIZE.total}</li><li>${PRIZE.games}</li><li>${PRIZE.perfect}</li></ul></div>`}
    ${wrongs.length ? `<details class="wrongs"><summary>📒 틀린 문제 ${wrongs.length}개 다시 보기</summary><ul>${wrongs.map((w) => { const q = STAGES[w.st].items[w.k]; return `<li><b>${STAGES[w.st].icon} ${esc(q.part || `${w.st + 1}단계`)}</b> ${qText(q)}<small>${q.x || (q.ko ? esc(Array.isArray(q.ko) ? q.ko.join(' / ') : q.ko) : '')}</small></li>`; }).join('')}</ul></details>` : ''}
    <div class="btns"><button class="primary big" id="again">🔁 ${T.pass ? '다시 도전' : '재도전하기'}</button><button class="ghost big" id="home">처음 화면</button></div></div>`;
  app.querySelector('#again').onclick = () => { if (confirm('새로 시작할까요?')) { try { localStorage.removeItem(KEY); } catch { /* */ } S = null; if (MODE) { newRun('체험', chars.players[0].id); modeHome(); } else profile(); } };
  app.querySelector('#home').onclick = title;
  if (first) {
    if (T.pass) { callout('legend', `PASS! ${T.acc}%`); setTimeout(() => crewDance(`🎉 ${S.name} PASS! 응원단 출동!`), 900); } else setTimeout(() => retryShow(T.acc), 600);
    if (config.rankApi && REC) {
      const row = { tab: C.tab, name: S.name, total: S.score, wordOk: S.ok, wordN: N_ITEMS, wordAcc: Math.round((S.ok / N_ITEMS) * 100), mcOk: `${S.stOk[0]} · ${S.stOk[1]}`, typeOk: S.stOk.slice(2).join(' · '), gramOk: T.dq, gramN: DRUM_Q * N_DRUM,
        sentOk: `카트 ${T.kq} · 레인 ${T.lane}/${N_KART * 4} · 사격 ${T.sh}/${SHOOT_TOT}`, sentN: KART_Q, drum: T.drum, kart: T.kart, best: S.best,
        wrongs: `${T.pass ? 'PASS' : 'NOT PASS'} ${T.acc}% · 사격 ${T.shoot} · ${wrongs.map((w) => wrongLabel(w).slice(0, 40)).join(' | ')}`, minutes: Math.round((Date.now() - S.startedAt) / 60000) };
      callApi('reportLesson', [row]).then(() => flushPending()).catch(() => queueSend('reportLesson', [row]));
    }
  }
  if (MODE) return;
  const send = first && REC ? (id, v) => submitScore(id, v, S.name) : (id) => getRanking(id, S.name);
  const ids = ['total', 'drum', 'kart', 'shoot'];
  const vals = [S.score, T.drum, T.kart, T.shoot];
  const R = await Promise.all(ids.map((x, k) => send(`${ID}-${x}`, vals[k]))).catch(() => null);
  const el = app.querySelector('#rk'); if (!el) return;
  if (!R) { el.innerHTML = '<p class="muted">순위를 불러오지 못했어요. 인터넷 연결 후 「지난 결과 · 순위 보기」로 다시 확인해요.</p>'; return; }
  el.innerHTML = `<div class="myrank">${['총점', '🥁 드럼', '🏎️ 카트', '🎯 사격'].map((t, k) => `<div><small>${t}</small><b>${R[k].myRank || '-'}위</b><em>${R[k].count}명 중</em></div>`).join('')}</div>`
    + ids.map((x, k) => rankTableHTML(`${ID}-${x}`, R[k], S.name)).join('');
}

window.__POS = { get S() { return S; }, set S(v) { S = v; }, next, save, GAMES, STAGES, STAGE_AT };
title();
}
