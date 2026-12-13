// 🃏 ⑥ 청크 배틀 덱 — 적의 주문(한글)을 보고 영어 청크 카드를 순서대로 내서 공격! 층을 올라 보스까지
// 내용: data/arcade/deck.json (spells · enemies · events + from) · 층 수 floors
import { loadGame } from '../common/data.js';
import { createStage, showIntro, fx, vibrate } from '../common/stage.js';
import { PS, marked, posTag } from '../common/pos.js';
import { forLevel, safeHTML } from '../common/bank.js';
import { toast } from '../common/toast.js';
import { showResult } from '../common/result.js';
import { saveRun, loadRun, clearRun } from '../common/profile.js';
import { comboCallout } from '../../fx/fx.js';
import './deck.css';

const ID = 'deck';
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const norm = (c) => `${c.pos}:${String(c.text).toLowerCase()}`;
const FACE = { jumble: '🌀', vine: '🌿', thief: '🦹', boss1: '👑' };
const SKILL = { shuffleHand: '엉망진창: 가짜 카드가 섞여요', bindMods: '덩굴: ( ) < > 카드가 묶여요 (풀기 ⚡1)', stealVerb: '도둑: □ 동사 카드를 훔쳐 가요 (되찾기 ⚡2)' };
const NODES = { battle: ['⚔️', '전투'], shop: ['🛒', '상점'], rest: ['🔥', '휴식'], event: ['❓', 'OX 이벤트'], boss: ['👑', '보스'] };
const BOOST = { N: '○ 명사 카드 공격 +1', V: '□ 동사 카드 공격 +1', A: '( ) 형용사 카드 방어 +1', D: '< > 부사 카드 추가타 +1', C: '△ 접속사 콤보 강화' };

export async function play({ root, profile }) {
  const lv = profile.level || 2;
  const { lists, settings } = await loadGame(ID);
  const FLOORS = settings.floors || 3;
  const spells = forLevel(lists.spells, lv, 20);
  const foes = (lists.enemies || []).filter((e) => !e.boss);
  const boss = (lists.enemies || []).find((e) => e.boss) || { id: 'boss1', name: '긴 문장 보스', hp: 80, boss: true, minChunks: 5 };
  const events = lists.events || [];

  const go = await showIntro(root, {
    game: ID, level: lv, spirit: 'whiri',
    say: '적의 주문을 영어 문장으로 맞받아쳐!',
    rules: [
      '적의 주문(한글)을 보고, 손패의 영어 청크 카드를 문장 순서대로 눌러 내 문장 줄에 놓아요.',
      '⚔ 공격! 순서가 맞으면 청크 수만큼 큰 공격. < > 부사 = 추가타 · ( ) 형용사 = 방어막 · △ 접속사 = 다음 공격 콤보 ×1.5',
      `갈림길에서 전투 · 상점 · 휴식 · OX 이벤트를 골라 ${FLOORS}층 보스까지! 판은 자동 저장돼요.`,
    ],
  });
  if (!go) return 'hub';

  const st = createStage(root, { theme: ID, track: 'arcHub', hud: '<span class="dk-f" id="dkF"></span><span class="dk-hp" id="dkH"></span><span class="dk-c" id="dkC"></span><b class="bg-score" id="dkS">0</b>' });
  st.layer.innerHTML = '<div class="dk-view" id="dkV"></div>';
  const V = st.wrap.querySelector('#dkV');
  V.style.pointerEvents = 'auto';
  const $ = (id) => st.wrap.querySelector(`#${id}`);

  /* 판 상태 (자동 저장) */
  const fresh = () => ({ floor: 1, step: 0, hp: 70, max: 70, coins: 20, boost: { N: 0, V: 0, A: 0, D: 0, C: 0 }, wild: 1, score: 0, correct: 0, total: 0, best: 0, wrongs: [], path: [], choices: null, lv, started: Date.now() });
  let run = null;
  const saved = loadRun(ID);
  let finish; const done = new Promise((r) => { finish = r; });
  st.onQuit = () => { st.destroy(); finish('hub'); };
  st.onRestart = () => { clearRun(ID); st.destroy(); finish('again'); };
  const save = () => saveRun(ID, run);
  const hud = () => {
    $('dkF').textContent = `🏰 ${run.floor}층`;
    $('dkH').textContent = `❤️ ${Math.max(0, run.hp)}/${run.max}`;
    $('dkC').textContent = `🪙 ${run.coins}`;
    $('dkS').textContent = run.score.toLocaleString();
  };

  /* ---------- 지도 ---------- */
  const STEPS = 4;
  const choicesFor = () => {
    if (run.step >= STEPS) return ['boss'];
    if (run.step === 0) return ['battle'];
    const kinds = shuffle(['battle', 'battle', 'shop', 'rest', 'event']);
    const a = kinds[0]; const b = kinds.find((k) => k !== a);
    return [a, b];
  };
  const map = () => {
    if (!run.choices) run.choices = choicesFor();
    save(); hud();
    const trail = Array.from({ length: STEPS + 1 }, (_, i) => {
      const k = run.path[i];
      const now = i === run.step;
      return `<i class="${k ? 'done' : now ? 'now' : ''}">${k ? NODES[k][0] : i === STEPS ? '👑' : now ? '📍' : '·'}</i>`;
    }).join('<b></b>');
    V.innerHTML = `<div class="dk-map"><h2>🏰 ${run.floor}층 갈림길</h2><div class="dk-trail">${trail}</div>
      <p>어디로 갈까요?</p><div class="dk-ch ${run.choices.length === 1 ? 'col' : ''}">${run.choices.map((k) => `<button class="dk-node n-${k}" data-k="${k}"><b>${NODES[k][0]}</b>${NODES[k][1]}<small>${{ battle: '적을 물리치고 보상', shop: '코인으로 카드 · 회복', rest: '체력 회복 또는 강화', event: 'OX 퀴즈 3문제', boss: `${run.floor}층 보스` }[k]}</small></button>`).join('')}</div>
      <div class="dk-me">❤️ ${run.hp}/${run.max} · 🪙 ${run.coins} · 🃏 와일드 ${run.wild}<br>${Object.entries(run.boost).filter(([, v]) => v).map(([k, v]) => `<span class="ck-chip ck-${k}">${PS[k].name} +${v}</span>`).join(' ') || '<small>강화 없음</small>'}</div></div>`;
    V.querySelectorAll('.dk-node').forEach((b) => {
      b.onclick = () => {
        fx('tap');
        const k = b.dataset.k;
        run.path[run.step] = k; run.choices = null;
        if (k === 'battle') battle(false);
        else if (k === 'boss') battle(true);
        else if (k === 'shop') shop();
        else if (k === 'rest') rest();
        else event();
      };
    });
  };
  const nextStep = () => {
    run.step += 1;
    if (run.step > STEPS) { run.floor += 1; run.step = 0; run.path = []; if (run.floor > FLOORS) { end(true); return; } fx('win'); toast({ title: `🏰 ${run.floor}층으로!`, body: '적이 더 강해져요', kind: 'info', ms: 1500 }); }
    map();
  };

  /* ---------- 전투 ---------- */
  const spellBag = [];
  const drawSpell = (isBoss) => {
    if (!spellBag.length) spellBag.push(...shuffle(spells.slice()));
    if (isBoss) {
      const big = spells.filter((s) => s.chunks.length >= (boss.minChunks || 5));
      const list = big.length ? big : spells.slice().sort((a, b) => b.chunks.length - a.chunks.length).slice(0, 6);
      return list[Math.floor(Math.random() * list.length)];
    }
    return spellBag.pop();
  };
  const battle = (isBoss) => {
    const e0 = isBoss ? boss : foes[Math.floor(Math.random() * foes.length)] || boss;
    const hp = Math.round(e0.hp * (1 + (isBoss ? 0.15 : 0.25) * (run.floor - 1)) * (lv === 1 ? 0.8 : 1));
    const E = { ...e0, hp, max: hp, atk: 4 + run.floor * 2 + (isBoss ? 3 : 0) };
    const B = { shield: 0, combo: 1, energy: 3, line: [], hand: [], spell: null, turn: 0, stolen: null, wildUsed: [] };
    if (import.meta.env.DEV) window.__deckB = { B, E };
    const turn = () => {
      B.turn += 1; B.energy = 3; B.line = []; B.stolen = null; B.wildUsed = [];
      B.spell = drawSpell(isBoss);
      const own = B.spell.chunks.map((c, i) => ({ ...c, key: `o${i}` }));
      const others = shuffle(spells.filter((s) => s !== B.spell).flatMap((s) => s.chunks)).filter((c) => !own.some((d) => norm(d) === norm(c)));
      const nFake = (lv === 1 ? 2 : 3) + (E.skill === 'shuffleHand' ? 1 : 0);
      const fakes = [];
      for (const c of others) { if (fakes.length >= nFake) break; if (!fakes.some((d) => norm(d) === norm(c))) fakes.push({ ...c, key: `f${fakes.length}` }); }
      B.hand = shuffle([...own, ...fakes]);
      if (E.skill === 'bindMods') B.hand.forEach((c) => { if (c.pos === 'A' || c.pos === 'D') c.bound = true; });
      if (E.skill === 'stealVerb') { const v = B.hand.find((c) => c.pos === 'V' && c.key.startsWith('o')); if (v) { B.stolen = v; B.hand.splice(B.hand.indexOf(v), 1); } }
      render();
    };
    const cardHTML = (c, where) => `<button class="dk-card ck-${c.pos} ${c.bound ? 'bound' : ''} ${c.wild ? 'wild' : ''}" data-k="${c.key}" data-w="${where}"><b>${esc(marked(c.pos, c.text))}</b>${c.bound ? '<i>🔗</i>' : ''}</button>`;
    const render = () => {
      const n = B.spell.chunks.length;
      V.innerHTML = `<div class="dk-bt">
        <div class="dk-foe ${isBoss ? 'boss' : ''}"><div class="dk-face">${FACE[E.id] || '👾'}</div><div class="dk-fi"><b>${esc(E.name)}</b>
          <i class="dk-bar"><s style="width:${Math.max(0, (E.hp / E.max) * 100)}%"></s><em>${Math.max(0, E.hp)}/${E.max}</em></i>
          <small>다음 행동 ⚔ ${E.atk}${E.skill ? ` · ${SKILL[E.skill] || ''}` : ''}</small></div></div>
        <div class="dk-spell"><small>적의 주문</small><p>${esc(B.spell.ko)}</p></div>
        <div class="dk-line">${Array.from({ length: n }, (_, i) => (B.line[i] ? cardHTML(B.line[i], 'line') : `<span class="dk-slot">${i + 1}</span>`)).join('')}</div>
        <div class="dk-me2"><span>❤️ ${run.hp}/${run.max}</span><span>🛡 ${B.shield}</span><span>⚡ ${B.energy}</span>${B.combo > 1 ? `<span class="dk-combo">△ 콤보 ×${B.combo}</span>` : ''}</div>
        <div class="dk-hand">${B.hand.map((c) => cardHTML(c, 'hand')).join('')}${B.stolen ? '<button class="dk-card dk-stolen" data-w="stolen">🦹 훔쳐 간 카드<br><small>되찾기 ⚡2</small></button>' : ''}</div>
        <div class="dk-acts"><button class="arc-btn ghost" id="dkWild" ${run.wild && B.line.length < n ? '' : 'disabled'}>🃏 와일드 ${run.wild}</button>
          <button class="arc-btn ghost" id="dkSkip">턴 넘기기</button>
          <button class="arc-btn gold" id="dkAtk" ${B.line.length === n ? '' : 'disabled'}>⚔ 공격!</button></div></div>`;
      V.querySelectorAll('.dk-card').forEach((b) => { b.onclick = () => tap(b.dataset.k, b.dataset.w); });
      $('dkWild').onclick = wild; $('dkSkip').onclick = () => { fx('tap'); enemyTurn(); };
      $('dkAtk').onclick = attack;
      hud();
    };
    const tap = (k, w) => {
      if (w === 'stolen') {
        if (B.energy < 2) { toast({ title: '⚡ 에너지가 부족해요', body: '되찾기는 ⚡2', kind: 'info', ms: 1200 }); return; }
        B.energy -= 2; B.hand.push(B.stolen); B.stolen = null; fx('reveal'); render(); return;
      }
      if (w === 'line') { const i = B.line.findIndex((c) => c.key === k); const [c] = B.line.splice(i, 1); if (!c.wild) B.hand.push(c); fx('tap'); render(); return; }
      const c = B.hand.find((x) => x.key === k);
      if (!c) return;
      if (c.bound) {
        if (B.energy < 1) { toast({ title: '⚡ 에너지가 부족해요', body: '덩굴 풀기는 ⚡1', kind: 'info', ms: 1200 }); return; }
        B.energy -= 1; c.bound = false; fx('crack'); render(); return;
      }
      if (B.line.length >= B.spell.chunks.length) return;
      B.hand.splice(B.hand.indexOf(c), 1); B.line.push(c); fx('hop'); render();
    };
    const wild = () => {
      if (!run.wild) return;
      const order = B.spell.orders[0];
      const i = B.line.length;
      const want = B.spell.chunks[order[i]];
      run.wild -= 1;
      const hi = B.hand.findIndex((c) => norm(c) === norm(want));
      if (hi >= 0) B.hand.splice(hi, 1);
      B.line.push({ ...want, key: `w${i}`, wild: true });
      fx('reveal'); render();
    };
    const attack = () => {
      const got = B.line.map(norm).join('|');
      const ok = B.spell.orders.some((ord) => ord.map((i) => norm(B.spell.chunks[i])).join('|') === got);
      run.total += 1;
      if (ok) {
        let dmg = 0; let shield = 0; let extra = 0; let nextCombo = 1;
        B.line.forEach((c) => {
          let d = 4 + (c.pos === 'N' || c.pos === 'V' ? run.boost[c.pos] : 0);
          if (c.pos === 'D') extra += 2 + run.boost.D;
          if (c.pos === 'A') shield += 3 + run.boost.A;
          if (c.pos === 'C') nextCombo = 1.5 + run.boost.C * 0.25;
          if (c.wild) d /= 2;
          dmg += d;
        });
        dmg = Math.round((dmg + extra) * B.combo);
        B.combo = nextCombo;
        B.shield += shield;
        E.hp -= dmg;
        run.score += dmg * 10; run.correct += 1;
        run.streak = (run.streak || 0) + 1; run.best = Math.max(run.best, run.streak);
        comboCallout(run.streak);
        fx('ok'); fx('boom'); st.zoom();
        st.burst(st.W / 2, 90, { n: 30, colors: ['#FFE08A', '#fff', PS[B.line[0].pos].light], speed: 300, grav: 200, size: 5 });
        st.pop(st.W / 2, 110, `⚔ ${dmg}${extra ? ` (추가타 +${extra})` : ''}${shield ? ` 🛡+${shield}` : ''}`, '#FFE08A', true);
        toast({ title: '주문 반사! ✨', body: `${B.line.map((c) => c.text).join(' ')}${B.spell.end || '.'}`, kind: 'ok', ms: 1300 });
        if (E.hp <= 0) { setTimeout(win, 700); return; }
      } else {
        run.streak = 0; B.combo = 1;
        fx('no'); vibrate(120); st.shake(8); st.flash('no');
        const right = B.spell.orders[0].map((i) => B.spell.chunks[i]);
        toast({ title: '빗나갔다! 바른 순서는 👇', body: B.spell.x || '주어 → 동사 → 목적어/보어 → 꾸밈말', kind: 'no', ms: 2800, strip: right });
        run.wrongs.push({ q: B.spell.ko, mine: B.line.map((c) => c.text).join(' '), answer: right.map((c) => c.text).join(' ') + (B.spell.end || '.'), x: B.spell.x || '' });
      }
      setTimeout(enemyTurn, 650);
    };
    const enemyTurn = () => {
      const hit = Math.max(0, E.atk - B.shield);
      B.shield = Math.max(0, B.shield - E.atk);
      run.hp -= hit;
      if (hit) { fx('crack'); st.shake(6); st.pop(st.W / 2, st.H * 0.55, `💥 -${hit}`, '#FF8A8A', true); } else st.pop(st.W / 2, st.H * 0.55, '🛡 막았다!', '#9AD7FF', true);
      if (run.hp <= 0) { hud(); setTimeout(() => end(false), 700); return; }
      turn();
    };
    const win = () => {
      const coins = (isBoss ? 40 : 18) + Math.floor(Math.random() * 8);
      run.coins += coins; run.score += isBoss ? 1500 : 400;
      run.hp = Math.min(run.max, run.hp + 6); // 승리 뒤 한숨 돌리기
      fx('win');
      for (let k = 0; k < 4; k++) setTimeout(() => st.burst(st.W * Math.random(), 80 + Math.random() * 120, { n: 24, colors: ['#FFE08A', '#C9A0FF', '#fff'], speed: 260, grav: 120 }), k * 160);
      const opts = shuffle(['N', 'V', 'A', 'D', 'C']).slice(0, 2).map((k) => ({ k, t: BOOST[k] }));
      opts.push(Math.random() < 0.5 ? { k: 'wild', t: '🃏 와일드 카드 +1 (아무 청크 하나 대신 · 그 칸 공격 반)' } : { k: 'max', t: '❤️ 최대 체력 +8' });
      V.innerHTML = `<div class="dk-map"><h2>${isBoss ? '👑 보스 격파!' : '⚔ 승리!'}</h2><p>🪙 +${coins} · ❤️ +6 · 보상 카드 1장을 고르세요</p>
        <div class="dk-ch col">${opts.map((o) => `<button class="dk-node" data-k="${o.k}">${esc(o.t)}</button>`).join('')}</div></div>`;
      V.querySelectorAll('.dk-node').forEach((b) => {
        b.onclick = () => {
          const k = b.dataset.k; fx('perfect');
          if (k === 'wild') run.wild += 1; else if (k === 'max') { run.max += 8; run.hp += 8; } else run.boost[k] += 1;
          nextStep();
        };
      });
      hud(); save();
    };
    turn();
  };

  /* ---------- 상점 · 휴식 · 이벤트 ---------- */
  const shop = () => {
    const items = [
      { k: 'heal', t: '❤️ 체력 20 회복', c: 15 },
      { k: 'wild', t: '🃏 와일드 카드 +1', c: 20 },
      ...shuffle(['N', 'V', 'A', 'D', 'C']).slice(0, 2).map((p) => ({ k: p, t: BOOST[p], c: 25 })),
    ];
    const draw = () => {
      V.innerHTML = `<div class="dk-map"><h2>🛒 상점</h2><p>🪙 ${run.coins}</p><div class="dk-ch col">${items.map((it, i) => `<button class="dk-node" data-i="${i}" ${it.sold || run.coins < it.c ? 'disabled' : ''}>${esc(it.t)} <small>🪙${it.c}${it.sold ? ' · 구매함' : ''}</small></button>`).join('')}</div>
        <button class="arc-btn gold dk-leave" id="dkL">나가기 ▶</button></div>`;
      V.querySelectorAll('.dk-node').forEach((b) => {
        b.onclick = () => {
          const it = items[+b.dataset.i];
          if (run.coins < it.c) return;
          run.coins -= it.c; it.sold = true; fx('ok');
          if (it.k === 'heal') run.hp = Math.min(run.max, run.hp + 20); else if (it.k === 'wild') run.wild += 1; else run.boost[it.k] += 1;
          hud(); draw();
        };
      });
      $('dkL').onclick = () => { fx('tap'); nextStep(); };
    };
    draw();
  };
  const rest = () => {
    const heal = Math.round(run.max * 0.4);
    const k = ['N', 'V', 'A', 'D', 'C'][Math.floor(Math.random() * 5)];
    V.innerHTML = `<div class="dk-map"><h2>🔥 모닥불 휴식</h2><p>하나를 고르세요</p><div class="dk-ch col">
      <button class="dk-node" data-k="heal">❤️ 체력 ${heal} 회복</button><button class="dk-node" data-k="up">${esc(BOOST[k])}</button></div></div>`;
    V.querySelectorAll('.dk-node').forEach((b) => {
      b.onclick = () => { fx('ok'); if (b.dataset.k === 'heal') run.hp = Math.min(run.max, run.hp + heal); else run.boost[k] += 1; hud(); nextStep(); };
    });
  };
  const event = () => {
    const qs = shuffle(events.slice()).slice(0, 3);
    if (!qs.length) { nextStep(); return; }
    let i = 0; let got = 0;
    const ask = () => {
      if (i >= qs.length) {
        run.coins += got * 10;
        V.innerHTML = `<div class="dk-map"><h2>❓ 이벤트 끝</h2><p>${got}/${qs.length} 정답 · 🪙 +${got * 10}</p><button class="arc-btn gold dk-leave" id="dkL">계속 ▶</button></div>`;
        $('dkL').onclick = () => { fx('tap'); nextStep(); }; hud(); return;
      }
      const q = qs[i];
      V.innerHTML = `<div class="dk-map"><h2>❓ OX 퀴즈 ${i + 1}/${qs.length}</h2><p class="dk-q">${safeHTML(q.q)}</p>
        <div class="dk-ox"><button class="dk-node" data-a="1">⭕ 맞다</button><button class="dk-node" data-a="0">❌ 틀리다</button></div></div>`;
      V.querySelectorAll('.dk-node').forEach((b) => {
        b.onclick = () => {
          const mine = b.dataset.a === '1';
          run.total += 1;
          if (mine === q.a) { got += 1; run.correct += 1; run.score += 100; fx('ok'); toast({ title: '정답! ⭕', body: q.x || '', kind: 'ok', ms: 1600 }); }
          else { fx('no'); toast({ title: `땡! 정답은 ${q.a ? '⭕' : '❌'}`, body: q.x || '', kind: 'no', ms: 2400 }); run.wrongs.push({ q: q.q, mine: mine ? 'O' : 'X', answer: q.a ? 'O' : 'X', x: q.x || '', options: ['O', 'X'] }); }
          i += 1; setTimeout(ask, 700);
        };
      });
    };
    ask();
  };

  /* ---------- 끝 ---------- */
  const end = async (win) => {
    st.noPause = true;
    clearRun(ID);
    if (win) { run.score += 3000 + run.hp * 20; fx('win'); st.pop(st.W / 2, st.H * 0.4, '🏆 탑 정복!', '#FFE08A', true); }
    else { fx('timeup'); st.pop(st.W / 2, st.H * 0.4, '쓰러졌어요…', '#FF9E9E', true); }
    hud();
    await new Promise((r) => setTimeout(r, 1500));
    const acc = run.total ? run.correct / run.total : 0;
    const prog = ((run.floor - 1) * (STEPS + 1) + run.step) / (FLOORS * (STEPS + 1));
    const res = await showResult({
      game: ID, level: lv, score: run.score, correct: run.correct, total: run.total, bestCombo: run.best, seconds: Math.round((Date.now() - run.started) / 1000),
      cleared: win, ratio: win ? acc : acc * Math.min(1, prog),
      headline: win ? `${FLOORS}층 보스까지 정복! 🏆` : `${run.floor}층에서 쓰러졌어요`,
      lines: [`🏰 ${Math.min(run.floor, FLOORS)}층 · 🪙 ${run.coins} · 🃏 강화 ${Object.values(run.boost).reduce((a, b) => a + b, 0)}개`],
      wrongs: run.wrongs,
    });
    st.destroy(); finish(res);
  };

  /* 배경 */
  st.loop(() => {}, (g, dt, t) => {
    const { W, H } = st;
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#2B1748'); gr.addColorStop(1, '#4A2A6E');
    g.fillStyle = gr; g.fillRect(-20, -20, W + 40, H + 40);
    for (let k = 0; k < 24; k++) { g.fillStyle = `rgba(255,224,138,${0.15 + 0.15 * Math.sin(t + k)})`; g.beginPath(); g.arc((k * 71.7) % W, ((k * 37.3) + t * 8) % H, 2, 0, Math.PI * 2); g.fill(); }
    st.drawFx(dt);
  });
  if (import.meta.env.DEV) window.__deck = { get run() { return run; }, st };

  /* 이어하기? */
  if (saved && saved.lv === lv && saved.hp > 0) {
    V.innerHTML = `<div class="dk-map"><h2>💾 저장된 모험이 있어요</h2><p>${saved.floor}층 · ❤️ ${saved.hp}/${saved.max} · 🪙 ${saved.coins}</p>
      <div class="dk-ch col"><button class="dk-node" id="dkCont">▶ 이어하기</button><button class="dk-node" id="dkNew">🆕 새로 시작</button></div></div>`;
    await new Promise((r) => {
      $('dkCont').onclick = () => { run = saved; run.choices = run.choices || null; r(); };
      $('dkNew').onclick = () => { run = fresh(); r(); };
    });
  } else run = fresh();
  fx('mission');
  map();
  return done;
}
