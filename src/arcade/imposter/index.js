// 🕵️ ⑤ 청크 임포스터 — 잘못 분석된 승무원(품사 오류 · 경계 오류)을 찾아 지목!
// 모드: 🧑‍🚀 혼자(생명 3 · 시간 · 콤보) / 👥 조 대항(한 기기 돌려 하기 — 조마다 비밀 투표 → 한꺼번에 공개)
// 내용: data/arcade/imposter.json (+ from) · 판당 라운드 roundsPerGame
import { loadGame } from '../common/data.js';
import { createStage, showIntro, askNames, countdown, fx, vibrate } from '../common/stage.js';
import { PS, posTag } from '../common/pos.js';
import { forLevel, chunkLabel, CODE2POS, safeHTML } from '../common/bank.js';
import { toast } from '../common/toast.js';
import { showResult } from '../common/result.js';
import { comboCallout } from '../../fx/fx.js';

const ID = 'imposter';
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const SUITS = ['#FF8A8A', '#8AC6FF', '#FFC46B', '#B79CFF', '#7FD9A8', '#FF9ED2', '#9AE3E8'];
const labelName = (code, unit) => { const n = CODE2POS[code]; return code === 'V' || code === 'C' || unit === '단어' ? n : `${n}${unit}`; };
const codeOf = (name) => Object.keys(CODE2POS).find((k) => CODE2POS[k] === name.replace(/[구절]$/, '')) || 'N';
const BADGE_LABELS = ['명사구', '명사절', '형용사구', '형용사절', '부사구', '부사절'];

/** 라운드 만들기 → { crew:[{text, sub, badge, imp, why}], ko, sentence, x, imps } */
function crewRound(it) {
  const crew = [];
  it.chunks.forEach((c, k) => {
    const e = it.errors.find((z) => z.chunk === k);
    const truth = chunkLabel(c);
    if (!e) { crew.push({ text: c.text, badge: truth, imp: 0 }); return; }
    if (e.kind === 'label') {
      const shown = labelName(e.shown, c.unit);
      crew.push({ text: c.text, badge: shown, imp: k + 1, why: `사실 ${posTag(shown)}가 아니라 ${posTag(truth)}!` });
    } else {
      const a = c.words.slice(0, e.after).join(' '); const b = c.words.slice(e.after).join(' ');
      const why = `「${a}」「${b}」로 자르면 안 돼요 — 「${c.text}」 한 덩어리가 ${posTag(truth)}!`;
      crew.push({ text: a, badge: labelName(e.shown[0], e.after > 1 ? '구' : '단어'), imp: k + 1, why });
      crew.push({ text: b, badge: labelName(e.shown[1], c.words.length - e.after > 1 ? '구' : '단어'), imp: k + 1, why });
    }
  });
  return { crew, ko: it.ko, sentence: it.chunks.map((c) => c.text).join(' ') + (it.end || '.'), x: it.x, imps: it.errors.length, kind: 'crew' };
}
function badgeRound(items) {
  const bad = Math.floor(Math.random() * items.length);
  const crew = items.map((it, k) => {
    const m = /<u>(.*?)<\/u>/.exec(it.s);
    const text = m ? m[1].replace(/<[^>]+>/g, '') : it.s;
    if (k !== bad) return { text, sub: it.s, badge: it.label, imp: 0 };
    const wrong = shuffle(BADGE_LABELS.filter((l) => l !== it.label && (l.slice(0, -1) === it.label.slice(0, -1) || l.slice(-1) === it.label.slice(-1))))[0] || '부사구';
    return { text, sub: it.s, badge: wrong, imp: 1, why: `사실 ${posTag(wrong)}가 아니라 ${posTag(it.label)}!`, x: it.x };
  });
  return { crew, ko: '', sentence: '', x: crew[bad].x, imps: 1, kind: 'badge' };
}

export async function play({ root, profile }) {
  const lv = profile.level || 2;
  const { lists, settings } = await loadGame(ID);
  const ROUNDS = settings.roundsPerGame || 8;
  const all = forLevel(lists.rounds, lv, 16);
  const crews = shuffle(all.filter((r) => r.type === 'crew'));
  const badges = shuffle(all.filter((r) => r.type === 'badge'));
  const plan = [];
  const ones = crews.filter((r) => r.errors.length === 1); const twos = crews.filter((r) => r.errors.length > 1);
  for (let i = 0; i < ROUNDS; i++) {
    const late = i >= ROUNDS / 2;
    if (late && twos.length && i % 3 === 2) plan.push(crewRound(twos.shift()));
    else if (lv >= 2 && badges.length >= 4 && i % 4 === 3) plan.push(badgeRound(badges.splice(0, 4)));
    else if (ones.length) plan.push(crewRound(ones.shift()));
    else if (twos.length) plan.push(crewRound(twos.shift()));
    else if (badges.length >= 4) plan.push(badgeRound(badges.splice(0, 4)));
  }
  const SEC = lv === 1 ? 50 : 40;

  const mode = await showIntro(root, {
    game: ID, level: lv, spirit: 'conny',
    say: '이 중에 잘못 분석된 승무원이 숨어 있어!',
    rules: [
      '승무원 몸에는 청크, 가슴 배지에는 분석(품사 · 단위)이 있어요.',
      '배지가 틀렸거나(품사 오류) 청크를 잘못 자른(경계 오류) 임포스터를 눌러 🔍 지목!',
      `무고한 승무원을 쫓아내면 생명 −1 (❤️ 3개). 라운드 ${plan.length}개 · 라운드마다 ${SEC}초. 뒤로 갈수록 임포스터가 2명!`,
    ],
    extra: `${lv === 1 ? '힌트: 명사를 꾸미면 ( 형용사 ), 동사를 꾸미면 < 부사 >. 주어+동사가 있으면 절! · ' : ''}👥 조 대항: 조마다 차례로 기기를 받아 몰래 투표하고, 모든 조가 끝나면 한꺼번에 공개해요.`,
    modes: [{ id: 'solo', label: '🧑‍🚀 혼자', desc: '생명 3 · 콤보' }, { id: 'team', label: '👥 조 대항', desc: '기기 돌려 하기 2~4조' }],
  });
  if (!mode) return 'hub';
  const TEAM = mode === 'team';
  let teams = null;
  if (TEAM) {
    const names = await askNames({ title: '👥 조 이름 정하기', say: '2~4조까지. 라운드마다 1조부터 차례로 기기를 넘겨 몰래 투표해요!', labels: ['1조', '2조'], values: ['', ''], max: 4, add: '＋ 조 더하기' });
    if (!names) return 'again';
    teams = names.map((n) => ({ name: n, score: 0, hit: 0, votes: 0 }));
  }

  const st = createStage(root, {
    theme: ID, track: 'arcHub',
    hud: '<span class="ip-r" id="ipR"></span><span class="ip-l" id="ipL"></span><div class="mg-time"><i id="ipT"></i><span id="ipTn"></span></div><b class="bg-score" id="ipS">0</b>',
  });
  st.noPause = true;
  st.layer.innerHTML = `<div class="ip-clue" id="ipC"></div><div class="ip-crew" id="ipW"></div>
    <div class="ip-bot"><p id="ipM"></p><button class="arc-btn gold" id="ipGo" disabled>🔍 지목하기</button></div>`;
  if (TEAM) st.layer.insertAdjacentHTML('beforeend', '<div class="ip-hand" id="ipH" hidden></div>');
  st.layer.querySelectorAll('.ip-crew, .ip-bot, .ip-hand').forEach((e) => { e.style.pointerEvents = 'auto'; });
  const $ = (id) => st.wrap.querySelector(`#${id}`);

  const S = { score: 0, combo: 0, best: 0, correct: 0, total: 0, wrongs: [], lives: 3, round: -1, left: 0, time: SEC, over: false, ready: true, busy: false, sel: -1, found: 0 };
  let R = null;
  // 조 대항: turn = 지금 투표하는 조 번호, picks = 고른 승무원들, ballots[조] = 그 조가 고른 승무원 번호들
  const T = { turn: 0, picks: [], ballots: [], phase: 'hand' };

  const hud = () => {
    $('ipR').textContent = `🚀 ${Math.min(plan.length, S.round + 1)}/${plan.length}`;
    $('ipL').textContent = TEAM ? `👥 ${teams[T.turn]?.name || ''}` : '❤️'.repeat(Math.max(0, S.lives)) + '🖤'.repeat(Math.max(0, 3 - S.lives));
    $('ipS').textContent = TEAM ? (T.phase === 'reveal' ? '공개!' : '🤫') : S.score.toLocaleString();
    $('ipTn').textContent = `${Math.max(0, Math.ceil(S.time))}초 · 🕵️ ${S.left}`;
    $('ipT').style.width = `${(S.time / SEC) * 100}%`;
  };
  const crewHTML = () => R.crew.map((c, i) => {
    const code = codeOf(c.badge);
    return `<button class="ip-m ${(TEAM ? T.picks.includes(i) : S.sel === i) ? 'sel' : ''} ${c.out ? `out ${c.imp ? 'imp' : 'inno'}` : ''}" data-i="${i}" style="--suit:${SUITS[i % SUITS.length]}" ${c.out ? 'disabled' : ''}>
      <span class="ip-head"><i class="ip-ant"></i><i class="ip-eye"></i><i class="ip-eye"></i></span><span class="ip-body"><b>${esc(c.text)}</b>${c.sub ? `<small>${safeHTML(c.sub)}</small>` : ''}<em class="ck-${code}">${esc(posTag(c.badge))}</em></span></button>`;
  }).join('');
  const render = () => {
    $('ipW').innerHTML = crewHTML();
    $('ipW').querySelectorAll('.ip-m').forEach((b) => { b.onclick = () => { if (S.busy || S.over) return; if (TEAM) { pickTeam(+b.dataset.i); return; } S.sel = +b.dataset.i; fx('tap'); render(); }; });
    $('ipGo').disabled = TEAM ? T.phase !== 'vote' || !T.picks.length : S.sel < 0 || S.busy;
  };
  const startRound = () => {
    S.round += 1;
    if (S.round >= plan.length) { end(true); return; }
    R = plan[S.round]; S.left = R.imps; S.time = SEC; S.sel = -1; S.found = new Set(); S.busy = false;
    R.crew.forEach((c) => { delete c.out; });
    $('ipC').innerHTML = R.kind === 'crew'
      ? `<small>🛸 라운드 ${S.round + 1} · 임포스터 ${R.imps}명</small><p>${esc(R.ko || R.sentence)}</p>`
      : `<small>🛸 라운드 ${S.round + 1} · 문장 4개 · 배지가 틀린 1명</small><p>밑줄 친 부분의 품사 · 단위 배지를 확인하세요</p>`;
    $('ipM').textContent = R.imps > 1 ? '임포스터가 2명이에요! 하나씩 지목하세요' : '수상한 승무원을 눌러 고른 뒤 지목!';
    fx('mission');
    if (TEAM) { T.ballots = []; T.turn = 0; T.picks = []; $('ipGo').textContent = '🔒 비밀 투표'; handTo(0); return; }
    render(); hud();
  };

  /* ---------- 👥 조 대항 (한 기기 돌려 하기) ---------- */
  const hand = (html, btn, fn) => {
    const h = $('ipH'); h.hidden = false; h.classList.remove('show-crew');
    h.innerHTML = `<div class="ip-hcard">${html}<button class="arc-btn gold" id="ipHgo">${btn}</button></div>`;
    h.querySelector('#ipHgo').onclick = () => { fx('tap'); h.hidden = true; fn(); };
  };
  const handTo = (k) => {
    T.turn = k; T.picks = []; T.phase = 'hand'; S.busy = true; S.time = SEC;
    $('ipW').innerHTML = ''; hud();
    hand(`<small>🛸 라운드 ${S.round + 1} / ${plan.length}</small><h3>📱 ${esc(teams[k].name)} 차례!</h3><p>기기를 받았으면 준비 버튼을 눌러요.<br>다른 조는 화면을 보지 않기! 🙈</p>`, '준비됐어요 ▶', () => {
      T.phase = 'vote'; S.busy = false; S.time = SEC;
      $('ipM').textContent = R.imps > 1 ? `임포스터 ${R.imps}명을 골라 🔒 비밀 투표!` : '임포스터 1명을 골라 🔒 비밀 투표!';
      render(); hud();
    });
  };
  const pickTeam = (i) => {
    if (T.phase !== 'vote') return;
    fx('tap');
    const at = T.picks.indexOf(i);
    if (at >= 0) T.picks.splice(at, 1);
    else { T.picks.push(i); if (T.picks.length > R.imps) T.picks.shift(); }
    render();
  };
  const castVote = () => {
    if (T.phase !== 'vote') return;
    T.ballots[T.turn] = T.picks.slice();
    T.phase = 'hand'; S.busy = true; fx('whoosh');
    const k = T.turn + 1;
    if (k < teams.length) {
      $('ipW').innerHTML = '';
      hand(`<h3>🔒 ${esc(teams[T.turn].name)} 투표 완료!</h3><p>누구를 골랐는지는 비밀 🤫<br>이제 <b>${esc(teams[k].name)}</b>에게 기기를 넘겨요.</p>`, `${esc(teams[k].name)}에게 넘김 ▶`, () => handTo(k));
    } else {
      $('ipW').innerHTML = '';
      hand('<h3>🗳 모든 조 투표 끝!</h3><p>다 같이 화면을 보세요.<br>임포스터를 공개합니다…</p>', '🔍 공개!', reveal);
    }
  };
  const reveal = () => {
    T.phase = 'reveal'; S.busy = true;
    const impIds = [...new Set(R.crew.filter((c) => c.imp).map((c) => c.imp))];
    R.crew.forEach((c) => { if (c.imp) c.out = true; });
    const rows = teams.map((tm, k) => {
      const got = new Set((T.ballots[k] || []).map((i) => R.crew[i]?.imp).filter(Boolean));
      const hit = got.size;
      const gain = hit * 100;
      tm.score += gain; tm.hit += hit; tm.votes += impIds.length;
      const mine = (T.ballots[k] || []).map((i) => `${R.crew[i].imp ? '✅' : '❌'}「${esc(R.crew[i].text)}」`).join(' ') || '— (시간 초과)';
      return { tm, hit, gain, mine };
    });
    S.total += impIds.length * teams.length;
    S.correct += rows.reduce((a, r) => a + r.hit, 0);
    impIds.forEach((id) => {
      const c = R.crew.find((z) => z.imp === id);
      const miss = rows.filter((r, k) => !(T.ballots[k] || []).some((i) => R.crew[i]?.imp === id)).map((r) => r.tm.name);
      if (miss.length) S.wrongs.push({ q: c.sub || `${R.sentence} — 「${c.text}」`, mine: `놓친 조: ${miss.join(', ')}`, answer: c.why.replace(/^사실 /, ''), x: c.x || R.x || '' });
    });
    fx(rows.some((r) => r.hit) ? 'win' : 'no');
    st.burst(st.W / 2, st.H * 0.35, { n: 40, colors: ['#7CF0FF', '#fff', '#FFE08A'], speed: 320, grav: 120, size: 4 });
    render(); hud();
    const whys = impIds.map((id) => R.crew.find((z) => z.imp === id).why);
    const last = S.round + 1 >= plan.length;
    hand(`<small>🛸 라운드 ${S.round + 1} 결과</small><h3>🕵️ 임포스터 공개!</h3>
      <ul class="ip-why">${whys.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>
      ${R.x ? `<p class="ip-x">${esc(R.x)}</p>` : ''}
      <ol class="ip-board">${rows.map((r) => `<li class="${r.hit ? 'ok' : 'no'}"><b>${esc(r.tm.name)}</b><span>${r.mine}</span><em>+${r.gain}</em></li>`).join('')}</ol>
      <p class="ip-tot">${teams.slice().sort((a, b) => b.score - a.score).map((tm) => `${esc(tm.name)} ${tm.score}`).join(' · ')}</p>`,
    last ? '🏆 최종 결과 ▶' : '다음 라운드 ▶', () => startRound());
    $('ipH').classList.add('show-crew');
  };

  $('ipGo').onclick = () => {
    if (TEAM) { castVote(); return; }
    if (S.sel < 0 || S.busy || S.over) return;
    const c = R.crew[S.sel];
    S.busy = true; S.total += 1;
    const cr = st.canvas.getBoundingClientRect(); const br = $('ipW').querySelector(`[data-i="${S.sel}"]`).getBoundingClientRect();
    const x = br.left - cr.left + br.width / 2; const y = br.top - cr.top + br.height / 2;
    if (c.imp) {
      R.crew.forEach((z) => { if (z.imp === c.imp) z.out = true; });
      S.left -= 1; S.correct += 1; S.combo += 1; S.best = Math.max(S.best, S.combo);
      comboCallout(S.combo);
      const gain = 200 + Math.round(S.time * 5);
      S.score += gain;
      fx('ok'); fx('whoosh'); st.zoom();
      st.burst(x, y, { n: 26, colors: ['#7CF0FF', '#fff', '#FFE08A'], speed: 300, grav: 100, size: 4 });
      st.pop(x, y - 30, `임포스터 검거! +${gain}`, '#7CF0FF', true);
      toast({ title: c.why, body: c.x || R.x || '', kind: 'ok', ms: 2600 });
    } else {
      c.out = true;
      S.lives -= 1; S.combo = 0;
      fx('no'); vibrate(150); st.shake(9); st.flash('no');
      toast({ title: `억울해요! 「${c.text}」는 진짜 ${posTag(c.badge)}였어요`, body: '배지와 청크가 맞는 승무원이에요. 다시 찾아보세요!', kind: 'no', ms: 2400 });
      S.wrongs.push({ q: c.sub || `${R.sentence} — 「${c.text}」`, mine: '임포스터', answer: `바른 분석: ${posTag(c.badge)}`, x: '배지가 맞는 승무원이었어요' });
    }
    S.sel = -1;
    render(); hud();
    setTimeout(() => {
      S.busy = false; render();
      if (S.lives <= 0) { end(false); return; }
      if (S.left <= 0) { fx('perfect'); setTimeout(startRound, 600); }
    }, 900);
  };

  const timeUp = () => {
    if (TEAM) { toast({ title: '⏰ 시간 끝! 고른 대로 투표했어요', kind: 'info', ms: 1300 }); castVote(); return; }
    S.busy = true; S.combo = 0;
    const left = R.crew.filter((c) => c.imp && !c.out);
    const seen = new Set();
    left.forEach((c) => {
      if (seen.has(c.imp)) return; seen.add(c.imp);
      S.total += 1;
      S.wrongs.push({ q: c.sub || `${R.sentence} — 「${c.text}」`, mine: '놓침 (시간 초과)', answer: c.why.replace(/^사실 /, ''), x: c.x || R.x || '' });
      c.out = true;
    });
    fx('timeup');
    toast({ title: '⏰ 시간 초과! 임포스터 공개', body: left[0]?.why || '', kind: 'no', ms: 2600 });
    render();
    setTimeout(startRound, 2200);
  };

  let finish; const done = new Promise((r) => { finish = r; });
  st.onQuit = () => { st.destroy(); finish('hub'); };
  st.onRestart = () => { st.destroy(); finish('again'); };
  const t0 = { v: 0 };
  const end = async (win) => {
    if (S.over) return;
    S.over = true; st.noPause = true;
    if (TEAM) {
      const rank = teams.slice().sort((a, b) => b.score - a.score);
      fx('win'); st.pop(st.W / 2, st.H * 0.4, `🏆 ${rank[0].name}${rank[1]?.score === rank[0].score ? ' 외 공동' : ''} 우승!`, '#FFE08A', true);
      await new Promise((r) => setTimeout(r, 1500));
      const res = await showResult({
        game: ID, level: lv, score: rank[0].score, correct: S.correct, total: S.total, bestCombo: 0, seconds: Math.round(st.t - t0.v),
        cleared: true, ratio: S.total ? S.correct / S.total : 0, noRank: true,
        headline: `👥 조 대항 결과 — 🏆 ${rank.filter((tm) => tm.score === rank[0].score).map((tm) => tm.name).join(' · ')}${rank[1]?.score === rank[0].score ? ' 공동' : ''} 우승!`,
        lines: rank.map((tm) => `${['🥇', '🥈', '🥉', '4위'][rank.findIndex((x) => x.score === tm.score)]} ${tm.name} — ${tm.score}점 (임포스터 ${tm.hit}/${tm.votes}명 검거)`),
        wrongs: S.wrongs,
      });
      st.destroy(); finish(res); return;
    }
    if (win) { S.score += S.lives * 300; fx('win'); st.pop(st.W / 2, st.H * 0.4, '🚀 우주선을 지켰다!', '#7CF0FF', true); }
    else { fx('timeup'); st.pop(st.W / 2, st.H * 0.4, '생명이 다 떨어졌어요…', '#FF9E9E', true); }
    await new Promise((r) => setTimeout(r, 1500));
    const acc = S.total ? S.correct / S.total : 0;
    const res = await showResult({
      game: ID, level: lv, score: S.score, correct: S.correct, total: S.total, bestCombo: S.best, seconds: Math.round(st.t - t0.v),
      cleared: win, ratio: win ? acc : acc * ((S.round + 1) / plan.length),
      headline: win ? '임포스터 소탕 완료! 🕵️' : `라운드 ${S.round + 1}에서 멈췄어요`,
      lines: [`🕵️ 검거 ${S.correct}명 · ❤️ 남은 생명 ${Math.max(0, S.lives)}`],
      wrongs: S.wrongs,
    });
    st.destroy(); finish(res);
  };

  const stars = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), z: 0.3 + Math.random() }));
  const update = (dt) => {
    if (S.over || S.ready) return;
    stars.forEach((s) => { s.y += dt * 0.05 * s.z; if (s.y > 1) s.y -= 1; });
    if (S.busy) return;
    S.time -= dt;
    if (S.time <= 0) { S.time = 0; timeUp(); }
    hud();
  };
  const paint = (g, dt) => {
    const { W, H } = st;
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#0B1030'); gr.addColorStop(1, '#1A2457');
    g.fillStyle = gr; g.fillRect(-20, -20, W + 40, H + 40);
    stars.forEach((s) => { g.fillStyle = `rgba(200,240,255,${0.3 + s.z * 0.5})`; g.fillRect(s.x * W, s.y * H, s.z * 2, s.z * 2); });
    // 복도 바닥
    g.fillStyle = 'rgba(31,181,168,.12)'; g.fillRect(0, H * 0.62, W, H * 0.38);
    g.strokeStyle = 'rgba(124,240,255,.25)'; g.lineWidth = 2;
    for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(0, H * 0.62 + k * 28); g.lineTo(W, H * 0.62 + k * 28); g.stroke(); }
    st.drawFx(dt);
  };
  st.loop(update, paint);
  if (import.meta.env.DEV) window.__imp = { S, T, TEAM, teams, plan, get R() { return R; }, st };
  await countdown(st.play);
  S.ready = false; st.noPause = false; t0.v = st.t;
  startRound();
  return done;
}
