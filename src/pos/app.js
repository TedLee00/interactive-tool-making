// 🔤 영문법 기초 · 언어의 이해 고 — 품사 · 5품사 청크독해 학습 앱 (고등)
//  - 1단계 8품사 15문제 → 🥁 품사 드럼 · 🏎️ 청크 카트 · 🎯 품사 사격장
//  - 2단계 5품사(구·절) 15문제 → 🥁 · 🏎️ · 🎯(5품사 청크)
//  - 3단계 5품사 청크 나누기 15 → 🥁 · 🏎️
//  - 4단계 청크 영작 10 (어려운 단어만 원형 힌트 → 알맞은 형태로)
//  - 끝: 게임까지 합친 정답률 90% 이상 PASS · 총점 · 드럼 · 카트 · 사격 순위 · 구글 시트 기록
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
const DEMO = new URLSearchParams(location.search).get('try') === C.demo;
const KEY = DEMO ? `${ID}.demo.v1` : `${ID}.save.v1`;
const MUSIC = 'jgHop';
const GAME_Q_SEC = 60; const PASS_CUT = 90;
const STAGES = data.stages;
const STAGE_AT = STAGES.reduce((a, st) => [...a, a[a.length - 1] + st.items.length], [0]); // [0, 15, 30, 45]
const N_ITEMS = STAGE_AT[STAGE_AT.length - 1];
const CIRC = '①②③④⑤';
const ROLE_LAB = ['S 주어', 'V 서술어(동사)', 'O 목적어', 'C 보어', 'M 수식어'];
// 🎯 배점 (문제 유형 × 난이도)
const PTS = { pick: [100, 150, 200], mc: [150, 200, 250, 300], grid: [150, 200, 250, 300], split: [300, 400, 500], compose: [400, 500, 600] };
const LAB = ['★ 기본', '★★ 중', '🔥 고난도', '🔥 최상'];
const TNAME = { pick: '🔤 8품사', mc: '🧠 개념', grid: '🧩 품사 + 단위', split: '✂️ 청크 나누기', compose: '✍️ 청크 영작' };
const secOf = (it) => ({ pick: 25, mc: 40, grid: 40 }[it.t] || (it.t === 'split' ? 40 + words(it).length * 3 : 30 + it.ch.length * 15));
const PRIZE = {
  total: '🏆 <b>총점 1~3위</b> 특별 상품!',
  games: '🥁 <b>드럼 합계</b> · 🏎️ <b>카트 합계</b> 각각 <b>1~5위</b> 초코파이 · 오예스!',
  perfect: `💯 <b>${N_ITEMS}문제를 하나도 안 틀리면</b> 초코파이 + 오예스 + 오예스 쿠키앤크림 <b>3종 세트!</b>`,
};
// 🎮 게임 7판 (드럼 3 · 카트 2 · 사격 2) — 7~8문제마다 하나씩 고르게
//  8번 뒤 🥁1 · 1단계 끝 🎯1(품사) · 23번 뒤 🏎️1 · 2단계 끝 🎯2(5품사 청크) · 38번 뒤 🥁2 · 3단계 끝 🏎️2 · 50번 뒤 🥁3(록)
const GAMES = [
  { at: 8, kind: 'drum', round: 1, song: 1 },
  { at: STAGE_AT[1], kind: 'shoot', round: 1 },
  { at: STAGE_AT[1] + 8, kind: 'kart', round: 1 },
  { at: STAGE_AT[2], kind: 'shoot', round: 2 },
  { at: STAGE_AT[2] + 8, kind: 'drum', round: 2, song: 2 },
  { at: STAGE_AT[3], kind: 'kart', round: 2 },
  { at: STAGE_AT[3] + 5, kind: 'drum', round: 3, song: 'rock' },
];
const KHOW = ['<b>뼈대(S V O/C) 찾기</b> · <b>청크 나누기</b>', '<b>품사 + 성분</b> · <b>고난도 청크 나누기</b>'];
const GICON = { drum: '🥁', kart: '🏎️', shoot: '🎯' };
const GNAME = { drum: '품사 드럼', kart: '청크 카트', shoot: '품사 사격장' };
const GROUNDS = { drum: 3, kart: 2, shoot: 2 };
const N_DRUMQ = 15; const N_KART = data.kart.reduce((a, k) => a + k.length, 0); const N_LANE = 8; const N_SHOOT = data.shootRounds[0].length + data.shootRounds[1].length;
const N_ALL = N_ITEMS + N_DRUMQ + N_KART + N_LANE + N_SHOOT;

const app = document.getElementById('app');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const muteBtn = document.getElementById('mute');
muteBtn.textContent = isMuted() ? '🔇' : '🔊';
muteBtn.onclick = () => { setMuted(!isMuted()); syncMute(); muteBtn.textContent = isMuted() ? '🔇' : '🔊'; };

/* ---------------- 5품사 청크 기호 ---------------- */
const CONJ = /^(when|while|although|though|because|since|if|unless|before|after|as soon as|whereas|whether)\b/i;
const words = (it) => it.ch.flatMap(([, t]) => t.split(' '));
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

/** 새 판: 단계마다 문제 순서 섞기(4단계 영작은 쉬운 문제부터) · 게임 문제 배치 */
function newRun(name, char) {
  const items = STAGES.flatMap((st, si) => {
    const idx = st.items.map((_, k) => k);
    const order = si === 3 ? idx : shuffle(idx);
    return order.map((k) => ({ st: si, k }));
  });
  // 🥁 드럼 퀴즈(문장 성분) 3곡 × 5: 쉬운 것 → 어려운 것
  const dq = shuffle(data.drumQ.map((q, i) => ({ i, d: q.d }))).sort((a, b) => a.d - b.d).map((x) => x.i);
  const drum = [0, 1, 2].map((r) => shuffle(dq.slice(r * 5, r * 5 + 5)));
  const lanes = shuffle(data.lanes.map((_, i) => i)).slice(0, N_LANE);
  S = { v: 2, name, char, items, i: 0, score: 0, ok: 0, stOk: STAGES.map(() => 0), streak: 0, best: 0, wrongs: [], drum, lanes: [0, 1].map((r) => lanes.slice(r * 4, r * 4 + 4)), games: [], seen: [], startedAt: Date.now(), finished: false };
  save();
}

/* ---------------- 배경 ---------------- */
(function background() {
  const bg = document.querySelector('.jg-bg'); if (!bg) return;
  const ids = ['ted', ...chars.players.map((p) => p.id)];
  bg.innerHTML = ids.map((id, k) => `<img src="${charURL(id)}" alt="" style="--x:${(k * 37) % 92}%;--d:${14 + (k % 5) * 3}s;--dl:${-k * 2.3}s;--s:${0.7 + (k % 3) * 0.18}">`).join('')
    + ['🔤', '🥁', '🏎️', '✂️', '⭐', '🎯', '🧩', '🎵'].map((e, k) => `<i style="--x:${(k * 13 + 5) % 95}%;--d:${10 + k * 2}s;--dl:${-k * 1.7}s">${e}</i>`).join('');
}());

/* ---------------- 화면: 처음 ---------------- */
function title() {
  bgm(MUSIC);
  const sv = load();
  const can = sv && !sv.finished && sv.v === 2 && sv.items?.length === N_ITEMS;
  app.innerHTML = `<div class="jg-hero card">
      <div class="hero-faces"><img class="face" data-face="ted" alt=""><span class="bubble">덩어리로 보면 영어가 보인다! 🔥</span></div>
      <div class="kick">${C.hero.kick}</div>
      <h1>${C.hero.h1}</h1>
      <p class="sub">${C.hero.sub}</p>
      <div class="hero-plan">
        ${STAGES.map((st) => `<div><i>${st.icon}</i><b>${esc(st.name)}</b><small>${st.items.length}문제 · ${esc(st.sub)}</small></div>`).join('')}
        <div><i>🎮</i><b>게임 ${GAMES.length}판</b><small>🥁 품사 드럼 × 3 · 🏎️ 청크 카트 × 2 · 🎯 품사 사격장 × 2 — 7~8문제마다 한 판</small></div>
      </div>
    </div>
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

/** 👩‍🏫 체험 패널: 단계 · 게임 · 결과로 바로 가기 (기록 안 됨) */
function demoPanel() {
  const box = document.createElement('div');
  box.className = 'card demo';
  box.innerHTML = `<h3>👩‍🏫 선생님 체험 모드</h3><p>순위표 · 구글 시트에 <b>기록되지 않아요</b>. 바로 가고 싶은 곳을 누르세요.</p>
    <div class="demo-btns">${STAGES.map((st, si) => `<button data-s="${si}">${st.icon} ${esc(st.name)}</button>`).join('')}
    ${GAMES.map((g, k) => `<button data-j="${k}">${GICON[g.kind]} ${GNAME[g.kind]} ${g.round}</button>`).join('')}
    <button data-j="pass">🎉 결과 · PASS</button><button data-j="np">💪 결과 · NOT PASS</button></div>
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
  box.querySelectorAll('[data-s],[data-j]').forEach((b) => {
    b.onclick = () => {
      unlockAudio(); newRun('체험(선생님)', 'bboy'); setPlayer(S.name);
      const s = b.dataset.s; const j = b.dataset.j;
      if (s != null) {
        S.i = STAGE_AT[+s];
        S.games = GAMES.map((g) => (g.at <= S.i ? { kind: g.kind, raw: 0, pts: 0, qOk: 0, qN: 5, laneOk: 0 } : null)).filter(Boolean);
        save(); return next();
      }
      if (j === 'pass' || j === 'np') {
        const good = j === 'pass';
        Object.assign(S, { i: N_ITEMS, ok: good ? N_ITEMS - 2 : 34, stOk: good ? [15, 14, 15, 9] : [11, 9, 8, 6], score: good ? 52000 : 31000, best: 18, wrongs: good ? [{ st: 1, k: 3 }, { st: 3, k: 2 }] : [{ st: 0, k: 6 }, { st: 1, k: 4 }, { st: 2, k: 2 }, { st: 3, k: 1 }], seen: [0, 1, 2, 3] });
        S.games = GAMES.map((g) => { const qN = { drum: 5, kart: 7, shoot: 5 }[g.kind]; return { kind: g.kind, raw: g.kind === 'drum' ? 250000 : 2500, pts: 1, qOk: good ? qN : 3, qN, laneOk: good ? 4 : 2 }; });
        save(); return result();
      }
      const k = +j; S.i = GAMES[k].at; S.seen = STAGES.map((_, x) => x).filter((x) => STAGE_AT[x] < S.i);
      S.games = GAMES.slice(0, k).map((g) => ({ kind: g.kind, raw: 0, pts: 0, qOk: 0, qN: 5, laneOk: 0 }));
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
  app.innerHTML = `<div class="card guide"><h2>📋 이렇게 진행돼요</h2>
    <ol class="steps">
      <li><b>🔤 1단계 · 8품사 15문제</b> — 밑줄 친 단어의 품사를 8개 버튼 중에서! <small>자리가 품사를 정한다 · however / despite / although 함정 주의</small><br>
        <small>8번 뒤 🥁 <b>품사 드럼 1</b> (노트를 치면 <em>품사 이름</em>으로 · 중간 퀴즈 = <em>청크의 문장 성분</em>) · 끝나면 🎯 <b>품사 사격장 1</b> (지시된 <em>품사</em>만 탕!)</small></li>
      <li><b>🧩 2단계 · 5품사 15문제</b> — 밑줄 친 덩어리의 <em>품사(명·동·형·부·접)</em> + <em>단위(단어·구·절)</em><br>
        <small>8번째 뒤 🏎️ <b>청크 카트 1</b> (뼈대 · 청크 나누기 · 품사 레인) · 끝나면 🎯 <b>사격장 2</b> (<em>5품사 청크</em>만 탕!)</small></li>
      <li><b>✂️ 3단계 · 청크 나누기 15문제</b> — 문장을 <em>직접 5품사 청크로 나누기</em><br>
        <small>8번째 뒤 🥁 <b>드럼 2</b> · 끝나면 🏎️ <b>카트 2</b> (품사 + 성분 · 고난도 청크 나누기)</small></li>
      <li><b>✍️ 4단계 · 청크 영작 10문제</b> — 한글 청크를 보고 영어 청크 쓰기 · <em>어려운 단어만 원형 힌트</em> → 알맞은 형태로<br>
        <small>5번째 뒤 🥁 <b>드럼 3</b> (록)</small></li>
      <li><b>🏆 마지막</b> — 게임 퀴즈까지 합친 정답률 <em>${PASS_CUT}% 이상이면 PASS!</em> · 총점 · 드럼 · 카트 · 사격 순위</li>
    </ol>
    <div class="score-rule"><b>배점</b> (★ 기본 / ★★ 중 / 🔥 고난도)<br>
      🔤 8품사 100 / 150 / 200 · 🧠 개념 150~300 · 🧩 품사+단위 150~300<br>✂️ 청크 나누기 300 / 400 / 500 · ✍️ 청크 영작 400 / 500 / 600 (맞힌 청크만큼)<br>
      🥁 성분 퀴즈 500 · 🏎️ 카트 퀴즈 400 · 레인 200 · 🎯 라운드 통과 + 명중 점수 · 연속 정답 보너스</div>
    ${LEGEND}
    <div class="prize"><h3>🎁 상품</h3><ul><li>${PRIZE.total}</li><li>${PRIZE.games}</li><li>${PRIZE.perfect}</li></ul></div>
    <button class="primary big" id="go">🚀 출발!</button></div>`;
  app.querySelector('#go').onclick = () => { unlockAudio(); next(); };
}

/* ---------------- 진행 ---------------- */
const stageOf = (i) => Math.max(0, STAGE_AT.findIndex((a, k) => i >= a && i < STAGE_AT[k + 1]));
function next() {
  const g = GAMES.find((x, k) => S.i >= x.at && !S.games[k]);
  if (g) return gameGate(GAMES.indexOf(g));
  if (S.i >= N_ITEMS) return result();
  const st = stageOf(S.i);
  if (!(S.seen || []).includes(st)) return stageIntro(st);
  question();
}

function stageIntro(st) {
  const T = STAGES[st];
  app.innerHTML = `${topHTML()}<div class="card gate stage">
    <div class="g-ico">${T.icon}</div><div class="kick">STAGE ${st + 1} / ${STAGES.length}</div>
    <h2>${esc(T.name)}</h2><p>${esc(T.sub)}</p>
    ${st === 3 ? `<ul><li>✍️ 한글 청크를 보고 <b>영어 청크</b>를 써요 — 청크 순서 = 영어 어순</li><li>💡 <b>노란 힌트</b> = 어려운 단어의 원형 → <b>알맞은 형태</b>로 바꿔 써요 (write → written · story → stories)</li><li>▢ 빈칸 = 쉬운 단어(전치사 · 관사 · 대명사 …) — 힌트 없이 스스로!</li></ul>${LEGEND}`
      : st === 2 ? `<ul><li>✂️ 단어 사이를 눌러 칸막이 <b>|</b> 를 넣어요</li><li>동사는 한 덩어리 · 앞 꾸밈은 명사와 함께 · 뒤 꾸밈 ( ) 과 부사절 &lt; &gt; 은 통째로</li></ul>${LEGEND}`
      : st === 1 ? '<ul><li>🧩 밑줄 친 덩어리의 <b>품사</b>와 <b>단위</b>를 둘 다 골라요</li><li>구 = 두 단어 이상 · 주어+동사 ✕ / 절 = 주어+동사 ○</li><li>동사는 절이 될 수 없어요!</li></ul>'
      : '<ul><li>🔤 밑줄 친 단어의 품사를 <b>8품사</b> 중에서 골라요</li><li>뜻이 아니라 <b>자리</b>가 품사를 정해요 (hard · light · turn …)</li></ul>'}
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

const norm = (s) => String(s || '').toLowerCase().replace(/[’`]/g, "'").replace(/[.!?,]+/g, '').replace(/\s+/g, ' ').trim();

let qTimer = null;
function question() {
  const it = S.items[S.i]; const q = STAGES[it.st].items[it.k];
  const lv = Math.min((q.d || 2) - 1, PTS[q.t].length - 1);
  const base = PTS[q.t][lv];
  const SEC = secOf(q);
  const head = `<div class="qtag"><span class="l stg${it.st}">${STAGES[it.st].icon} ${it.st + 1}단계</span><span>${TNAME[q.t]}</span><span class="lv lv${Math.min(lv, 2) + 1}">${LAB[lv]}</span><span class="pt">${base}점</span><em>${S.i + 1}번</em></div>`;
  let body = ''; let prompt = '';
  if (q.t === 'pick' || q.t === 'mc') {
    prompt = `<p class="ask">${q.q}</p><div class="sen">${q.s}</div>`;
    body = q.t === 'pick'
      ? `<div class="opts p8">${q.o.map((o, k) => `<button class="opt" data-k="${k}">${esc(o)}</button>`).join('')}</div>`
      : `<div class="opts col">${q.o.map((o, k) => `<button class="opt" data-k="${k}"><b>${CIRC[k]}</b> ${o}</button>`).join('')}</div>`;
  } else if (q.t === 'grid') {
    prompt = `<p class="ask">${q.q}</p><div class="sen">${q.s}</div>`;
    body = q.rows.map((row, r) => `<div class="grow" style="--n:${row.length}"><small>${r ? '단위' : '품사'}</small>${row.map((o, k) => `<button class="gsel" data-r="${r}" data-k="${k}">${esc(o)}</button>`).join('')}</div>`).join('')
      + '<button class="primary" id="gok" disabled>확인</button>';
  } else if (q.t === 'split') {
    const W = words(q);
    prompt = `<p class="ask">${q.q}</p><p class="ko-hint">💡 ${esc(q.ko)}</p>`;
    body = `<div class="split">${W.map((w, k) => `<span class="w">${esc(w)}</span>${k < W.length - 1 ? `<button class="gap" data-g="${k}" aria-label="칸막이"></button>` : ''}`).join('')}</div>
      <p class="muted sm">단어 사이를 누르면 칸막이 <b>|</b> 가 생겨요 · 다시 누르면 지워져요</p><button class="primary" id="sok">확인</button>`;
  } else {
    prompt = `<p class="ask">${q.q}</p>`;
    const hintRow = (n) => `<div class="chint">${(q.hint ? q.hint[n] : q.ch[n][1].split(' ').map(() => null)).map((h) => (h ? `<b>${esc(h)}</b>` : '<i></i>')).join('')}</div>`;
    body = `<div class="comp">${q.ch.map(([k], n) => `<div class="crow"><span class="cko ck-${k}">${esc(q.ko[n])}</span><div class="cin"><input data-n="${n}" autocomplete="off" autocapitalize="off" spellcheck="false">${hintRow(n)}</div></div>`).join('')}</div>
      <p class="muted sm">▢ 한 칸 = 단어 하나 · <b class="hl">노란 힌트</b> = 원형 → 알맞은 형태로 · ▢ = 힌트 없이 스스로</p><button class="primary" id="cok">확인</button>`;
  }
  app.innerHTML = `${topHTML()}<div class="card qcard">${head}<div class="wtimer"><b id="qsec">${SEC}</b><div class="wbar"><i id="qbi"></i></div></div>${prompt}${body}<div id="fb"></div></div>`;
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
  } else if (q.t === 'grid') {
    const sel = [null, null];
    app.querySelectorAll('.gsel').forEach((b) => { b.onclick = () => { const r = +b.dataset.r; sel[r] = +b.dataset.k; app.querySelectorAll(`.gsel[data-r="${r}"]`).forEach((x) => x.classList.toggle('on', x === b)); sfx('tap'); app.querySelector('#gok').disabled = sel.includes(null); }; });
    submit = (late) => {
      app.querySelectorAll('.gsel').forEach((x) => { const r = +x.dataset.r; const k = +x.dataset.k; if (k === q.a[r]) x.classList.add('right'); else if (k === sel[r]) x.classList.add('wrong'); });
      const n = sel.filter((v, r) => v === q.a[r]).length; finish(n === 2, n / 2, late ? '⏰' : '');
    };
    app.querySelector('#gok').onclick = () => submit(false);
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
  const partial = (q.t === 'split' || q.t === 'compose') ? Math.round(base * frac * 0.6) : 0; // 다 맞히지 못해도 맞힌 만큼 조금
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
  else if (q.t === 'grid') ansHTML = `${esc(q.rows[0][q.a[0]])}${q.rows[1][q.a[1]] === '단어' ? '' : esc(q.rows[1][q.a[1]])}${q.rows[1][q.a[1]] === '단어' ? ' (단어)' : ''}`;
  const chunk = q.ch ? `<div class="ck-ans">${chunkHTML(q.ch, q.sl || [])}</div>${q.t === 'split' ? `<div class="fb-s">${esc(q.ko)}</div>` : ''}` : '';
  const fb = app.querySelector('#fb');
  fb.innerHTML = `<div class="fb ${ok ? 'ok' : 'no'}"><div class="fb-h">${ok ? `⭕ 정답! <b>+${pts}</b>` : `${late ? '⏰ 시간 끝!' : '❌ 아쉬워요!'}${ansHTML ? ` 정답은 <b>${ansHTML}</b>` : ''}${pts ? ` <small>(맞힌 만큼 +${pts})</small>` : ''}`}</div>
    ${chunk}${q.x ? `<div class="fb-s">${q.x}</div>` : ''}
    <button class="primary" id="nx">다음 ▶</button></div>`;
  const b = fb.querySelector('#nx'); b.disabled = false; b.onclick = next;
  if (ok && !q.ch) setTimeout(() => { if (app.contains(b)) next(); }, 1600); else b.focus();
}

/* ---------------- 🎮 게임 ---------------- */
function gameGate(k) {
  const g = GAMES[k];
  const info = {
    drum: `<p>떨어지는 <b>영어 · 한글 단어</b>를 박자에 맞춰 그 <b>품사 버튼</b>으로 쿵! — 맞히면 노트가 <b>품사 이름</b>으로 바뀌어요<br>중간에 <b>문장 성분 퀴즈 5번</b> — 청크로 묶은 문장에서 밑줄 친 청크의 S · V · O · C · M</p>
      <ul><li>⏱ 한 문제 <b>1분</b> (푸는 동안 연주는 잠깐 멈춤)</li><li>⭕ 정답이면 <b>🥁 드럼 솔로 + 관객 환호</b></li><li>성분 정답 1개마다 총점 <b>+500</b></li></ul>`,
    kart: `<p>6명 레이스! 퀴즈 존 <b>7곳</b>에서 ${KHOW[g.round - 1]}<br><b>품사 레인 4번</b>에서는 위에 나온 단어의 품사 레인으로 달려요</p>
      <ul><li>✍️ 퀴즈 존 한 문제 <b>1분</b></li><li>🛣 품사 레인 정답 → 부스터 + 게이지 50%</li><li>퀴즈 · 레인 정답마다 총점 <b>+400 / +200</b></li></ul>`,
    shoot: g.round === 1 ? `<p><b>1판 · 품사 사격</b> — 라운드마다 지시된 <b>품사</b>가 적힌 과녁만 탕!<br>${data.shootRounds[0].map((R) => R.target).join(' → ')}</p>
      <ul><li>⏱ 라운드당 <b>25초</b> · 5라운드</li><li>✅ 맞힌 수 − 틀린 수 <b>5개 이상</b>이면 라운드 통과</li><li>⚠️ however(부사) · despite(전치사) 같은 함정 과녁!</li></ul>`
      : `<p><b>2판 · 5품사 청크 사격</b> — 단어가 아니라 <b>덩어리(구 · 절)</b>!<br>${data.shootRounds[1].map((R) => R.target).join(' → ')}</p>
      <ul><li>⏱ 라운드당 <b>25초</b> · 5라운드</li><li>( ) 안 말은 꾸밈을 받는 명사 — ( ) 뒤 덩어리는 형용사구 · 형용사절</li><li>✅ 맞힌 수 − 틀린 수 <b>5개 이상</b>이면 라운드 통과</li></ul>`,
  }[g.kind];
  app.innerHTML = `${topHTML()}<div class="card gate ${g.kind}">
    <div class="g-ico">${GICON[g.kind]}</div>
    <div class="kick">GAME TIME · ${k + 1}/${GAMES.length}</div>
    <h2>${GNAME[g.kind]} ${g.round}/${GROUNDS[g.kind]}</h2>
    ${info}
    ${g.kind === 'shoot' ? '' : `<div class="prize small">${PRIZE.games}</div>`}
    <button class="primary big" id="gp">${{ drum: '🥁 연주 시작!', kart: '🏁 레이스 시작!', shoot: '🎯 사격 시작!' }[g.kind]}</button></div>`;
  app.querySelector('#gp').onclick = () => playGame(k);
}

async function playGame(k) {
  const g = GAMES[k];
  unlockAudio(); syncMute(); bgmStop(); setPlayer(S.name);
  let r;
  if (g.kind === 'drum') {
    const GPTS = { 2: 400, 3: 500, 4: 700 }; const GLAB = { 2: '★★ 중상', 3: '★★★ 상', 4: '🔥 최상' };
    const quizzes = S.drum[g.round - 1].map((i) => {
      const q = data.drumQ[i]; const dl = q.d || 3;
      return { tag: `문장 성분 · ${GLAB[dl]} ${GPTS[dl]}점`, pts: GPTS[dl], sentHTML: q.s, ask: '밑줄 친 청크의 문장 성분은?', opts: ROLE_LAB.map((l, n) => ({ v: String(n), label: l })), ans: String(q.a), ansLabel: ROLE_LAB[q.a], explain: q.x };
    });
    r = await playDrumLesson({ song: g.song, round: g.round, rounds: 3, quizzes, quizSec: GAME_Q_SEC, words: data.drumWords, prizeNote: '드럼 합계 1~5위 초코파이 · 오예스!', gramLabel: '청크의 문장 성분 S · V · O · C · M', title: '🥁 품사 드럼', quizLabel: '문장 성분',
      noteHow: '<span class="hk c">🔤 영어 · 한글 단어 노트</span> 맞히면 <b>품사 이름</b>으로 바뀌어요!' });
  } else if (g.kind === 'kart') {
    const quizzes = data.kart[g.round - 1].map((q) => {
      const order = shuffle(q.o.map((_, j) => j));
      return { src: `${q.src} · 400점`, pts: 400, ko: q.ko, html: q.html, ask: q.ask, blanks: 0, opts: order.map((j) => q.o[j]), ans: order.indexOf(q.a), full: q.full, tip: q.tip };
    });
    const lanes = S.lanes[g.round - 1].map((i) => { const L = data.lanes[i]; return { ...L, labels: shuffle(L.labels.slice()) }; });
    r = await playKartLesson({ charId: S.char, name: S.name, round: g.round, rounds: 2, quizzes, lanes, quizSec: GAME_Q_SEC, prizeNote: '카트 합계 1~5위 초코파이 · 오예스!', title: '🏎️ 청크 카트', qName: '청크',
      quizHow: KHOW[g.round - 1], laneHow: '품사' });
  } else {
    r = await playShootPos({ list: data.shootRounds[g.round - 1], bank: data.shootBank, round: g.round, rounds: 2, title: g.round === 1 ? '🎯 품사 사격장' : '🎯 5품사 청크 사격장', need: 5 });
  }
  bgm(MUSIC);
  if (r.quit) {
    app.innerHTML = `${topHTML()}<div class="card gate"><h2>게임을 그만뒀어요</h2><p>다시 하면 점수를 받을 수 있어요!</p>
      <button class="primary big" id="re">🔁 다시 하기</button><button class="ghost big" id="sk">건너뛰기 (0점)</button></div>`;
    app.querySelector('#re').onclick = () => playGame(k);
    app.querySelector('#sk').onclick = () => { S.games[k] = { kind: g.kind, raw: 0, pts: 0, qOk: 0, qN: 5, laneOk: 0 }; save(); next(); };
    return;
  }
  const raw = Math.round(r.score || 0);
  const qOk = r.qOk || 0; const laneOk = r.laneOk || 0;
  const pts = g.kind === 'drum' ? Math.round(raw / 100) + (r.qPts ?? qOk * 500) : g.kind === 'kart' ? raw + (r.qPts ?? qOk * 400) + laneOk * 200 : Math.round(raw / 2) + qOk * 300;
  S.games[k] = { kind: g.kind, raw, pts, qOk, qN: r.qN || 5, laneOk, place: r.place };
  S.score += pts; save();
  reportStep(k);
  const head = { drum: `문장 성분 ${qOk}/${r.qN}`, kart: `청크 퀴즈 ${qOk}/${r.qN} · 레인 ${laneOk}/${r.laneN || 4}`, shoot: `라운드 통과 ${qOk}/${r.qN}` }[g.kind];
  const sub = { drum: `드럼 점수 ${raw.toLocaleString()}`, kart: `${r.place || '-'}등 골인 · 카트 점수 ${raw.toLocaleString()}`, shoot: `사격 점수 ${raw.toLocaleString()}` }[g.kind];
  const nextLabel = GAMES[k + 1] && GAMES[k + 1].at === g.at ? `${GICON[GAMES[k + 1].kind]} 다음 게임 ▶` : S.i >= N_ITEMS ? '🏆 결과 보기 ▶' : STAGE_AT.includes(S.i) ? `${STAGES[stageOf(S.i)].icon} ${stageOf(S.i) + 1}단계로 ▶` : `${STAGES[stageOf(S.i)].icon} ${S.i + 1}번 문제로 ▶`;
  app.innerHTML = `${topHTML()}<div class="card gate done"><div class="g-ico">${GICON[g.kind]}</div>
    <h2>${head}${g.kind === 'shoot' ? '' : ' 정답!'}</h2><p>${sub}</p>
    <div class="gain">총점 <b>+${pts.toLocaleString()}</b></div>
    <button class="primary big" id="gn">${nextLabel}</button></div>`;
  callout(qOk >= (r.qN || 5) - 1 ? 'legend' : 'wow', `+${pts}`);
  app.querySelector('#gn').onclick = next;
}

/** 📊 단계별 기록: 게임 하나 끝낼 때마다 시트 「(탭)_단계」에 한 줄 */
function reportStep(k) {
  if (!config.rankApi || DEMO) return;
  const g = GAMES[k]; const G = S.games[k];
  const row = { tab: C.tab, name: S.name, step: `${k + 1}/${GAMES.length} ${GNAME[g.kind]} ${g.round}`, wordsDone: S.i, wordN: N_ITEMS, wordOk: S.ok, wordAcc: S.i ? Math.round((S.ok / S.i) * 100) : 0, wordPts: S.itemPts || 0,
    gameRaw: G.raw, gamePts: G.pts, gameOk: `${G.qOk}/${G.qN}${g.kind === 'kart' ? ` · 레인 ${G.laneOk || 0}/4` : ''}`, total: S.score, minutes: Math.round((Date.now() - S.startedAt) / 60000) };
  callApi('reportLessonStep', [row]).then(() => flushPending()).catch(() => queueSend('reportLessonStep', [row]));
}

/* ---------------- 🏆 결과 ---------------- */
function stats() {
  const sum = (kind, f = 'raw') => S.games.filter((g) => g && g.kind === kind).reduce((a, g) => a + (g[f] || 0), 0);
  const dq = sum('drum', 'qOk'); const kq = sum('kart', 'qOk'); const lane = sum('kart', 'laneOk'); const sh = sum('shoot', 'qOk');
  const ok = S.ok + dq + kq + lane + sh;
  const acc = Math.round((ok / N_ALL) * 100);
  return { drum: sum('drum'), kart: sum('kart'), shoot: sum('shoot'), dq, kq, lane, sh, ok, acc, pass: acc >= PASS_CUT };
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

const wrongLabel = (w) => { const q = STAGES[w.st].items[w.k]; return q.ch ? q.ch.map(([, t]) => t).join(' ') : q.s.replace(/<[^>]+>/g, ''); };
async function result() {
  const T = stats();
  const seenW = new Set(); const wrongs = S.wrongs.filter((w) => { const key = `${w.st}.${w.k}`; if (seenW.has(key)) return false; seenW.add(key); return true; });
  const perfect = S.wrongs.length === 0;
  const first = !S.finished;
  S.finished = true; save();
  bgm(MUSIC);
  app.innerHTML = `<div class="card res ${T.pass ? 'pass' : 'notpass'}">
    <div class="kick">FINISH! · ${esc(S.name)}</div>
    <h2>🏆 총점 <b>${S.score.toLocaleString()}</b>점 <span class="stamp ${T.pass ? 'ok' : 'no'}">${T.pass ? 'PASS' : 'NOT PASS'}</span></h2>
    <div class="acc">전체 정답률 <b>${T.acc}%</b> <small>(게임 포함 ${T.ok}/${N_ALL} · PASS 기준 ${PASS_CUT}% 이상)</small></div>
    ${T.pass ? '<div class="pass-msg">🎉 PASS! 덩어리로 영어를 보는 눈이 생겼어요!</div>' : `<div class="retry-msg">💪 다음에 재도전! <small>PASS 기준 정답률 ${PASS_CUT}% 이상 — 틀린 문제를 복습하고 다시 도전해요</small></div>`}
    ${perfect ? `<div class="perfect">💯 ${N_ITEMS}문제 전부 정답!<br><small>초코파이 + 오예스 + 오예스 쿠키앤크림 3종 세트 대상!</small></div>` : ''}
    <div class="bd">
      ${STAGES.map((st, si) => `<div><i>${st.icon}</i><b>${S.stOk[si]}/${st.items.length}</b><small>${esc(st.name)}</small></div>`).join('')}
      <div><i>🥁</i><b>${T.dq}/${N_DRUMQ}</b><small>성분 퀴즈 · 드럼 ${T.drum.toLocaleString()}</small></div>
      <div><i>🏎️</i><b>${T.kq}/${N_KART}</b><small>청크 퀴즈 · 레인 ${T.lane}/${N_LANE}</small></div>
      <div><i>🎯</i><b>${T.sh}/${N_SHOOT}</b><small>사격 라운드 · ${T.shoot.toLocaleString()}</small></div>
    </div>
    <p class="muted">문제 점수 ${(S.itemPts || 0).toLocaleString()} · 최고 ${S.best}연속 · 카트 합계 ${T.kart.toLocaleString()}</p>
    <div id="rk"><p class="rk-wait">🏆 순위 계산 중… (구글 시트에 기록하는 중)</p></div>
    <div class="prize"><h3>🎁 상품 안내</h3><ul><li>${PRIZE.total}</li><li>${PRIZE.games}</li><li>${PRIZE.perfect}</li></ul></div>
    ${wrongs.length ? `<details class="wrongs"><summary>📒 틀린 문제 ${wrongs.length}개 다시 보기</summary><ul>${wrongs.map((w) => { const q = STAGES[w.st].items[w.k]; return `<li><b>${STAGES[w.st].icon} ${w.st + 1}단계</b> ${q.ch ? chunkHTML(q.ch, q.sl || []) : q.s}<small>${q.x || (q.ko ? esc(Array.isArray(q.ko) ? q.ko.join(' / ') : q.ko) : '')}</small></li>`; }).join('')}</ul></details>` : ''}
    <div class="btns"><button class="primary big" id="again">🔁 ${T.pass ? '다시 도전 (최고 점수로 순위)' : '재도전하기'}</button><button class="ghost big" id="home">처음 화면</button></div></div>`;
  app.querySelector('#again').onclick = () => { if (confirm('새로 시작할까요? (순위는 최고 점수로 남아요)')) { localStorage.removeItem(KEY); profile(); } };
  app.querySelector('#home').onclick = title;
  if (first) {
    if (T.pass) { callout('legend', `PASS! ${T.acc}%`); setTimeout(() => crewDance(`🎉 ${S.name} PASS! 응원단 출동!`), 900); } else setTimeout(() => retryShow(T.acc), 600);
    if (config.rankApi && !DEMO) {
      const row = { tab: C.tab, name: S.name, total: S.score, wordOk: S.ok, wordN: N_ITEMS, wordAcc: Math.round((S.ok / N_ITEMS) * 100), mcOk: `${S.stOk[0]} · ${S.stOk[1]}`, typeOk: `${S.stOk[2]} · ${S.stOk[3]}`, gramOk: T.dq, gramN: N_DRUMQ,
        sentOk: `${T.kq} · 레인 ${T.lane}/${N_LANE} · 사격 ${T.sh}/${N_SHOOT}`, sentN: N_KART, drum: T.drum, kart: T.kart, best: S.best,
        wrongs: `${T.pass ? 'PASS' : 'NOT PASS'} ${T.acc}% · 사격 ${T.shoot} · ${wrongs.map((w) => `${w.st + 1}단계 ${wrongLabel(w).slice(0, 40)}`).join(' | ')}`, minutes: Math.round((Date.now() - S.startedAt) / 60000) };
      callApi('reportLesson', [row]).then(() => flushPending()).catch(() => queueSend('reportLesson', [row]));
    }
  }
  const send = first && !DEMO ? (id, v) => submitScore(id, v, S.name) : (id) => getRanking(id, S.name);
  const R = await Promise.all([send(`${ID}-total`, S.score), send(`${ID}-drum`, T.drum), send(`${ID}-kart`, T.kart), send(`${ID}-shoot`, T.shoot)]).catch(() => null);
  const el = app.querySelector('#rk'); if (!el) return;
  if (!R) { el.innerHTML = '<p class="muted">순위를 불러오지 못했어요. 인터넷 연결 후 「지난 결과 · 순위 보기」로 다시 확인해요.</p>'; return; }
  el.innerHTML = `<div class="myrank">${['총점', '🥁 드럼', '🏎️ 카트', '🎯 사격'].map((t, k) => `<div><small>${t}</small><b>${R[k].myRank || '-'}위</b><em>${R[k].count}명 중</em></div>`).join('')}</div>`
    + rankTableHTML(`${ID}-total`, R[0], S.name) + rankTableHTML(`${ID}-drum`, R[1], S.name) + rankTableHTML(`${ID}-kart`, R[2], S.name) + rankTableHTML(`${ID}-shoot`, R[3], S.name);
}

window.__POS = { get S() { return S; }, set S(v) { S = v; }, next, save, GAMES, STAGES };
title();
}
