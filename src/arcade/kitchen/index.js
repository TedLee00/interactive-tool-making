// 🍳 ④ 청크 키친 — 한글 주문서를 보고 영어 청크 재료를 문장 순서대로 접시에 쌓아 서빙
// 재료 = 품사 모양 음식: ○명사 빵 · □동사 패티 · ( )형용사 소스 · < >부사 토핑 · △접속사 꼬치
// 내용: data/arcade/kitchen.json (+ from) · 영업 시간 seconds
// 👫 2인 협동: 한 기기 위(180° 뒤집힘, 손질 담당 — 영어 문장을 청크로 썰기)·아래(요리 담당 — 쌓아서 서빙)
import { loadGame } from '../common/data.js';
import { createStage, showIntro, askNames, countdown, fx, vibrate } from '../common/stage.js';
import { getPlayer } from '../../rank/rank.js';
import { PS, marked } from '../common/pos.js';
import { forLevel, safeHTML } from '../common/bank.js';
import { toast } from '../common/toast.js';
import { showResult } from '../common/result.js';
import { comboCallout } from '../../fx/fx.js';
import { charURL } from '../../board/charart.js';
import chars from '../../../data/characters.json';

const ID = 'kitchen';
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const norm = (c) => `${c.pos}:${String(c.text).toLowerCase()}`;
const FOOD = { N: '🍞 빵', V: '🥩 패티', A: '🥫 소스', D: '🥬 토핑', C: '🍢 꼬치' };
const sentence = (o, k = 0) => o.orders[k].map((i) => o.chunks[i].text).join(' ') + (o.end || '.');

export async function play({ root, profile }) {
  const lv = profile.level || 2;
  const { lists, settings } = await loadGame(ID);
  const SECONDS = settings.seconds || 180;
  const pool = shuffle(forLevel(lists.orders, lv, 12).slice());
  const guests = (chars.players || []).map((c) => c.id).filter((id) => id !== profile.char);

  const mode = await showIntro(root, {
    game: ID, level: lv, spirit: 'adi',
    say: '주문서를 읽고 영어 재료를 순서대로 쌓아 줘!',
    rules: [
      '위 주문서(한글)를 보고 아래 재료(영어 청크)를 문장 순서대로 눌러 접시에 쌓아요. 맨 아래가 첫 청크!',
      '다 쌓으면 🛎 서빙! 빠를수록 팁이 많아요. 순서가 틀리면 손님이 화나요.',
      `주문서를 눌러 만들 주문을 바꿀 수 있어요. 영업 시간 ${Math.round(SECONDS / 60)}분 · 가끔 VIP Ted 선생님은 팁 2배!`,
    ],
    extra: '○ 빵 = 명사 · □ 패티 = 동사 · ( ) 소스 = 형용사 · < > 토핑 = 부사 · △ 꼬치 = 접속사 · 👫 협동: 마주 앉아 위 친구는 문장을 청크로 썰고, 아래 친구는 쌓아요!',
    modes: [{ id: 'solo', label: '🍳 혼자 영업', desc: '나 혼자 3분' }, { id: 'duo', label: '👫 둘이 협동', desc: '한 기기를 마주 보고' }],
  });
  if (!mode) return 'hub';
  const DUO = mode === 'duo';
  let team = null;
  if (DUO) {
    team = await askNames({ title: '👫 둘이 협동 영업', say: '기기를 둘 사이에 눕혀요. 위쪽(뒤집힌 화면)은 손질 담당, 아래쪽은 요리 담당!', labels: ['🍳 요리', '🔪 손질'], values: [getPlayer() || '', ''] });
    if (!team) return 'again';
  }

  const st = createStage(root, {
    theme: ID, track: 'arcHub',
    hud: '<div class="mg-time"><i id="kcT"></i><span id="kcTn"></span></div><b class="bg-score" id="kcS">0</b>',
  });
  st.noPause = true;
  st.layer.innerHTML = `${DUO ? `<div class="kc-chop" id="kcC"><div class="kc-ch-head"><b>🔪 ${esc(team[1])} · 손질 담당</b><span id="kcCq"></span></div>
      <div class="kc-ch-ko" id="kcCk"></div><div class="kc-ch-raw" id="kcCw"></div><p class="kc-ch-msg" id="kcCm"></p>
      <div class="kc-btns"><button class="arc-btn ghost" id="kcCr">↺ 다시</button><button class="arc-btn gold" id="kcCgo">🔪 썰기!</button></div></div>` : ''}
    <div class="kc-rail" id="kcR"></div>
    <div class="kc-plate"><div class="kc-stack" id="kcP"></div><div class="kc-dish"></div></div>
    <div class="kc-bottom"><div class="kc-shelf" id="kcF"></div>
    <div class="kc-btns"><button class="arc-btn ghost" id="kcU">🔙 하나 빼기</button><button class="arc-btn gold" id="kcGo">🛎 서빙!</button></div></div>`;
  if (DUO) st.layer.classList.add('kc-duo');
  st.layer.querySelectorAll('.kc-rail, .kc-bottom, .kc-chop').forEach((e) => { e.style.pointerEvents = 'auto'; });
  const $ = (id) => st.wrap.querySelector(`#${id}`);

  const S = { score: 0, combo: 0, best: 0, correct: 0, total: 0, wrongs: [], time: SECONDS, served: 0, stars: 0, left: 0, over: false, ready: true, nextT: 0, uid: 0 };
  const tickets = []; // { id, o, who, vip, pat, max, mood }
  let active = null;
  let plate = []; let shelf = [];
  let bagI = 0;
  const nextOrder = () => pool[bagI++ % pool.length];

  /* 손님 */
  const addGuest = () => {
    if (tickets.length >= 3) return;
    const o = nextOrder();
    const vip = Math.random() < 0.12;
    const max = ((lv === 1 ? 42 : lv === 2 ? 36 : 40) + o.chunks.length * 4) * (DUO ? 1.35 : 1);
    const t = { id: ++S.uid, o, who: vip ? 'ted' : guests[Math.floor(Math.random() * guests.length)] || 'bboy', vip, pat: max, max, mood: '', raw: DUO };
    tickets.push(t);
    fx('reveal');
    if (!active) setActive(t);
    rail(); chop();
  };
  const rail = () => {
    $('kcR').innerHTML = tickets.map((t) => `<button class="kc-tk ${t === active ? 'on' : ''} ${t.mood} ${t.vip ? 'vip' : ''} ${t.raw ? 'raw' : ''}" data-id="${t.id}">
      <img src="${charURL(t.who)}" alt="">${t.raw ? '<u>🔪 손질 중</u>' : ''}<div><p>${esc(t.o.ko)}</p><i><b style="width:${Math.max(0, (t.pat / t.max) * 100)}%"></b></i></div>${t.vip ? '<em>VIP</em>' : ''}</button>`).join('')
      || '<p class="kc-wait">손님을 기다리는 중…</p>';
    $('kcR').querySelectorAll('.kc-tk').forEach((b) => { b.onclick = () => { const t = tickets.find((x) => x.id === +b.dataset.id); if (t && t !== active) { fx('tap'); setActive(t); } }; });
  };
  const pats = () => { $('kcR').querySelectorAll('.kc-tk').forEach((b) => { const t = tickets.find((x) => x.id === +b.dataset.id); if (t) { const f = t.pat / t.max; const bar = b.querySelector('i b'); bar.style.width = `${Math.max(0, f * 100)}%`; bar.classList.toggle('low', f < 0.3); } }); };

  /* 재료 선반 · 접시 */
  const setActive = (t) => {
    active = t;
    plate = [];
    if (!t || t.raw) { shelf = []; draw(); rail(); return; }
    const own = t.o.chunks.map((c) => ({ ...c }));
    const traps = (t.o.trap || []).map((c) => ({ ...c, trap: true }));
    const others = tickets.filter((x) => x !== t).flatMap((x) => x.o.chunks);
    const extra = shuffle([...others, ...shuffle(pool.slice()).slice(0, 4).flatMap((o) => o.chunks)])
      .filter((c) => !own.some((d) => norm(d) === norm(c)));
    const want = Math.max(own.length + (lv === 1 ? 2 : 3), lv === 1 ? 6 : 8);
    const picks = [...own, ...traps];
    for (const c of extra) { if (picks.length >= want) break; if (!picks.some((d) => norm(d) === norm(c))) picks.push({ ...c }); }
    shelf = shuffle(picks).map((c, i) => ({ ...c, key: `${t.id}-${i}` }));
    draw(); rail();
  };
  const layer = (c, cls = '') => `<span class="kf kf-${c.pos} ${cls}" data-k="${c.key}"><b>${esc(marked(c.pos, c.text))}</b><small>${FOOD[c.pos]}</small></span>`;
  const draw = () => {
    $('kcP').innerHTML = plate.map((c, i) => layer(c, i === plate.length - 1 ? 'top' : '')).join('') || '<p class="kc-empty">재료를 눌러 쌓아요</p>';
    if (DUO && active?.raw) { $('kcF').innerHTML = '<p class="kc-empty">🔪 손질 담당이 재료를 써는 중이에요… 잠깐만!</p>'; return; }
    $('kcF').innerHTML = shelf.map((c) => `<button class="kfb kf-${c.pos}" data-k="${c.key}"><b>${esc(marked(c.pos, c.text))}</b></button>`).join('');
    $('kcF').querySelectorAll('button').forEach((b) => { b.onclick = () => add(b.dataset.k); });
  };
  const add = (k) => {
    if (S.over || !active) return;
    const i = shelf.findIndex((c) => c.key === k);
    if (i < 0) return;
    plate.push(shelf.splice(i, 1)[0]);
    fx('hop'); draw();
  };
  $('kcU').onclick = () => { if (!plate.length) return; shelf.push(plate.pop()); fx('tap'); draw(); };
  $('kcP').onclick = () => { if (!plate.length) return; shelf.push(plate.pop()); fx('tap'); draw(); };

  /* 서빙 */
  const leave = (t, happy) => {
    t.mood = happy ? 'happy' : 'angry';
    rail();
    setTimeout(() => {
      const i = tickets.indexOf(t);
      if (i >= 0) tickets.splice(i, 1);
      if (active === t) setActive(tickets.find((x) => !x.raw) || tickets[0] || null);
      rail(); chop();
      if (!tickets.length && !S.over) S.nextT = Math.min(S.nextT, 1.2);
    }, 650);
  };
  $('kcGo').onclick = () => {
    const t = active;
    if (S.over || !t || t.mood) return;
    if (t.raw) { toast({ title: '아직 손질 전이에요 🔪', body: '위 친구가 문장을 청크로 썰면 재료가 내려와요!', kind: 'info', ms: 1400 }); return; }
    if (!plate.length) { toast({ title: '접시가 비었어요', body: '재료를 눌러 쌓은 뒤 서빙!', kind: 'info', ms: 1200 }); return; }
    S.total += 1;
    const got = plate.map(norm).join('|');
    const ok = t.o.orders.some((ord) => ord.map((i) => norm(t.o.chunks[i])).join('|') === got);
    const rect = $('kcP').getBoundingClientRect(); const cr = st.canvas.getBoundingClientRect();
    const x = rect.left - cr.left + rect.width / 2; const y = rect.top - cr.top + rect.height / 2;
    if (ok) {
      const f = t.pat / t.max;
      const stars = f > 0.5 ? 3 : f > 0.2 ? 2 : 1;
      const tip = Math.round((60 * t.o.chunks.length + f * 150) * (t.vip ? 2 : 1));
      S.score += tip; S.correct += 1; S.served += 1; S.stars += stars; S.combo += 1; S.best = Math.max(S.best, S.combo);
      comboCallout(S.combo);
      fx('ok'); fx('win'); st.zoom();
      st.burst(x, y, { n: 30, colors: ['#FFE08A', '#fff', '#FF8C69', '#7CF0A8'], speed: 300, grav: 400, size: 5, up: 120 });
      st.pop(x, y - 40, `${'⭐'.repeat(stars)} 팁 +${tip}${t.vip ? ' (VIP×2)' : ''}`, '#FFE08A', true);
      toast({ title: `${t.vip ? 'Ted 선생님' : '손님'}: 맛있어요! 😋`, body: sentence(t.o), kind: 'ok', ms: 1500 });
      plate = [];
      leave(t, true);
    } else {
      S.combo = 0;
      t.pat = Math.max(0, t.pat - t.max * 0.25);
      fx('no'); vibrate(120); st.shake(7); st.flash('no');
      const right = t.o.orders[0].map((i) => t.o.chunks[i]);
      const mine = plate.map((c) => c.text).join(' ');
      const bad = plate.find((c) => !t.o.chunks.some((d) => norm(d) === norm(c)));
      toast({ title: bad ? `「${bad.text}」는 이 주문 재료가 아니에요!` : '순서가 달라요! 이렇게 쌓아요 👇', body: t.o.x || '주어 → 동사 → 목적어/보어 → 꾸밈말 순서', kind: 'no', ms: 2800, strip: right });
      S.wrongs.push({ q: t.o.ko, mine, answer: sentence(t.o), x: t.o.x || '청크 순서: 주어 → 동사 → 목적어/보어 → 꾸밈말' });
      shelf.push(...plate); plate = []; shuffle(shelf);
      t.mood = 'angry'; rail(); setTimeout(() => { t.mood = ''; rail(); }, 700);
      draw();
    }
    hud();
  };

  /* 🔪 손질 (협동 위쪽) — 단어 사이를 눌러 청크 경계 표시 → 썰기 */
  const cutQ = () => tickets.filter((t) => t.raw && !t.mood);
  let cutT = null; let cuts = new Set();
  const chop = () => {
    if (!DUO) return;
    const q = cutQ();
    if (cutT !== q[0]) { cutT = q[0] || null; cuts = new Set(); $('kcCm').textContent = ''; $('kcCm').className = 'kc-ch-msg'; }
    $('kcCq').textContent = q.length ? `대기 ${q.length}` : '';
    if (!cutT) { $('kcCk').textContent = ''; $('kcCw').innerHTML = '<p class="kc-wait">손님 주문을 기다리는 중…</p>'; return; }
    const words = cutT.o.orders[0].flatMap((i) => String(cutT.o.chunks[i].text).split(/\s+/));
    $('kcCk').textContent = lv === 1 ? `${cutT.o.ko} · 청크 ${cutT.o.chunks.length}개` : cutT.o.ko;
    $('kcCw').innerHTML = words.map((w, i) => `<span class="kc-w">${esc(w)}${i === words.length - 1 ? esc(cutT.o.end || '.') : ''}</span>${i < words.length - 1 ? `<button class="kc-gap ${cuts.has(i) ? 'on' : ''}" data-g="${i}" aria-label="여기서 자르기"><i></i></button>` : ''}`).join('');
    $('kcCw').querySelectorAll('.kc-gap').forEach((b) => { b.onclick = () => { const g = +b.dataset.g; if (cuts.has(g)) cuts.delete(g); else cuts.add(g); fx('tap'); b.classList.toggle('on'); }; });
  };
  const cutAns = (t) => { const set = new Set(); let n = 0; const ord = t.o.orders[0]; ord.forEach((i, k) => { n += String(t.o.chunks[i].text).split(/\s+/).length; if (k < ord.length - 1) set.add(n - 1); }); return set; };
  if (DUO) {
    $('kcCr').onclick = () => { cuts = new Set(); fx('tap'); chop(); };
    $('kcCgo').onclick = () => {
      const t = cutT;
      if (S.over || !t) return;
      const ans = cutAns(t);
      const words = t.o.orders[0].flatMap((i) => String(t.o.chunks[i].text).split(/\s+/));
      const show = (set) => words.map((w, i) => w + (set.has(i) ? ' /' : '')).join(' ');
      S.total += 1;
      const msg = $('kcCm');
      if (ans.size === cuts.size && [...ans].every((g) => cuts.has(g))) {
        S.correct += 1; S.combo += 1; S.best = Math.max(S.best, S.combo);
        const tip = 20 * t.o.chunks.length; S.score += tip;
        fx('ok'); fx('hop');
        msg.textContent = `✨ 손질 완벽! +${tip} 재료가 아래로 내려가요`; msg.className = 'kc-ch-msg ok';
        const waiting = !active || active.raw;
        t.raw = false;
        if (waiting) setActive(t); // 요리 담당이 기다리던 중이면 이 주문 재료를 바로 펼침
        else rail(); // 다른 주문을 만들고 있으면 접시는 그대로
        cutT = null; setTimeout(() => { if (!S.over) { chop(); } }, 50);
        setTimeout(() => { if (msg.classList.contains('ok')) { msg.textContent = ''; msg.className = 'kc-ch-msg'; } }, 1400);
      } else {
        S.combo = 0;
        t.pat = Math.max(0, t.pat - t.max * 0.15);
        fx('no'); vibrate(120); st.shake(5);
        msg.innerHTML = `💥 재료가 망가졌어요! 이렇게 썰어요 → <b>${esc(show(ans))}</b>`; msg.className = 'kc-ch-msg no';
        S.wrongs.push({ q: `✂ 청크로 썰기: ${t.o.ko}`, mine: show(cuts), answer: show(ans), x: t.o.x || '한 청크 = 한 덩어리 뜻 (주어 / 동사 / 목적어·보어 / 꾸밈말)' });
        cuts = new Set();
        const keep = msg.innerHTML; chop(); msg.innerHTML = keep; msg.className = 'kc-ch-msg no';
      }
      hud();
    };
  }

  const hud = () => {
    $('kcS').textContent = S.score.toLocaleString();
    const m = Math.max(0, Math.ceil(S.time));
    $('kcTn').textContent = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} · 🍔 ${S.served}`;
    $('kcT').style.width = `${(S.time / SECONDS) * 100}%`;
  };

  let finish; const done = new Promise((r) => { finish = r; });
  st.onQuit = () => { st.destroy(); finish('hub'); };
  st.onRestart = () => { st.destroy(); finish('again'); };
  const end = async () => {
    if (S.over) return;
    S.over = true; st.noPause = true;
    fx('win'); st.pop(st.W / 2, st.H * 0.45, '🔔 오늘 영업 끝!', '#FFE08A', true);
    await new Promise((r) => setTimeout(r, 1500));
    const rating = S.served ? S.stars / (S.served + S.left) : 0;
    const res = await showResult({
      game: ID, level: lv, score: S.score, correct: S.correct, total: S.total + S.left, bestCombo: S.best, seconds: SECONDS,
      cleared: true, ratio: Math.min(1, rating / 3 * 0.5 + (S.total ? S.correct / S.total : 0) * 0.5),
      headline: `버거 ${S.served}개 서빙!`,
      lines: [`💰 매출 ${S.score.toLocaleString()} · ⭐ 평균 별점 ${rating.toFixed(1)} · 😠 떠난 손님 ${S.left}명`],
      wrongs: S.wrongs,
      ...(DUO ? { name: `${team[0]} & ${team[1]}`, board: `arc-kitchen2-${lv}`, headline: `👫 ${team[0]} & ${team[1]} · 버거 ${S.served}개 서빙!` } : {}),
    });
    st.destroy(); finish(res);
  };

  const update = (dt) => {
    if (S.over || S.ready) return;
    S.time -= dt;
    S.nextT -= dt;
    const gap = Math.max(lv === 1 ? 14 : 10, 22 - (SECONDS - S.time) * 0.08);
    if (S.nextT <= 0 && tickets.length < 3) { addGuest(); S.nextT = gap; }
    tickets.slice().forEach((t) => {
      if (t.mood === 'happy') return;
      t.pat -= dt;
      if (t.pat <= 0 && t.mood !== 'gone') {
        t.mood = 'gone'; S.left += 1; S.combo = 0;
        fx('timeup');
        S.wrongs.push({ q: t.o.ko, mine: '시간 초과 (손님이 떠남)', answer: sentence(t.o), x: t.o.x || '' });
        toast({ title: '손님이 기다리다 떠났어요 😢', body: sentence(t.o), kind: 'no', ms: 1800, strip: t.o.orders[0].map((i) => t.o.chunks[i]) });
        leave(t, false);
      }
    });
    pats();
    if (S.time <= 0) { S.time = 0; end(); }
    hud();
  };
  const paint = (g, dt) => {
    const { W, H } = st;
    g.fillStyle = '#FFF4E4'; g.fillRect(-20, -20, W + 40, H + 40);
    const s = 34;
    for (let y = 0; y < H; y += s) for (let x = ((y / s) % 2) * s; x < W; x += s * 2) { g.fillStyle = 'rgba(214,69,65,.13)'; g.fillRect(x, y, s, s); }
    // 조리대
    g.fillStyle = '#C08552'; g.fillRect(0, H * 0.56, W, 14); g.fillStyle = '#9B6A3F'; g.fillRect(0, H * 0.56 + 14, W, 6);
    st.drawFx(dt);
  };
  hud(); rail(); draw(); chop();
  st.loop(update, paint);
  if (import.meta.env.DEV) window.__kitchen = { S, tickets, DUO, get cutT() { return cutT; }, cutAns, get cuts() { return cuts; }, get active() { return active; }, get shelf() { return shelf; }, get plate() { return plate; }, st };
  await countdown(st.play);
  S.ready = false; st.noPause = false;
  addGuest(); S.nextT = 8;
  return done;
}
