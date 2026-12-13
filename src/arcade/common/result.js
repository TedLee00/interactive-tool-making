// 🏆 공통 결과 화면 — 점수 · 등급(🌱→🥉→🥈→🥇→👑) · 정답률 · 최고 콤보 · 오답노트(+다시 풀기) · 순위표 · Ted 한마디 · 정령 승리 댄스
import hub from '../../../data/arcade/arcade.json';
import { submitScore, rankTableHTML, getPlayer } from '../../rank/rank.js';
import { fillFaces } from '../../board/charart.js';
import { sfx } from '../../quiz/sound.js';
import { callout, bgm } from '../../fx/fx.js';
import { safeHTML, plain } from './bank.js';
import { spiritEl, SPIRITS } from './spirits.js';
import { setBest, getBest } from './profile.js';
import { reportArcade } from './report.js';
import { shuffle } from '../../games/engine.js';

const pickBand = (list, r) => list.reduce((acc, b) => (r >= b.at ? b : acc), list[0]);
export const gradeOf = (ratio) => pickBand(hub.grades, ratio);
export const tedLine = (ratio) => { const b = pickBand(hub.ted, ratio); return b.lines[Math.floor(Math.random() * b.lines.length)]; };
export const levelName = (lv) => hub.levels.find((l) => l.id === lv)?.name || '';
export const gameInfo = (id) => hub.games.find((g) => g.id === id) || { id, name: id };
/** 순위표 · 시트에 쓰는 게임 이름: arc-bridge-1 */
export const rankId = (game, lv) => `arc-${game}-${lv}`;

/**
 * @param {object} r
 *  game · level(1~3) · score · correct · total · bestCombo · seconds
 *  ratio? (등급 기준 0~1, 없으면 정답률) · cleared? · headline? · lines?[] (게임별 추가 줄)
 *  wrongs: [{ q:'문제(HTML <b><u> 허용)', mine:'내 답', answer:'정답', x:'해설', options?:[…] }]
 *  noRank? (연습 · 미리보기면 기록 안 함) · name? (기록 이름, 협동이면 「A & B」) · board? (순위표 id를 따로 쓸 때)
 * @returns {Promise<'again'|'hub'>}
 */
export function showResult(r) {
  return new Promise((resolve) => {
    const total = r.total || 0;
    const acc = total ? r.correct / total : 0;
    const ratio = r.ratio ?? acc;
    const grade = gradeOf(ratio);
    const prev = getBest(r.game, r.level);
    const isNew = !r.noRank && !r.board && setBest(r.game, r.level, r.score);
    const info = gameInfo(r.game);
    const wrongs = r.wrongs || [];
    const ov = document.createElement('div');
    ov.className = 'arc-result';
    ov.innerHTML = `
      <div class="ar-scroll">
        <div class="ar-card">
          <div class="ar-kicker">${r.cleared === false ? 'GAME OVER' : 'RESULT'} · ${safeHTML(info.name)} · ${levelName(r.level)}</div>
          <div class="ar-medal g${hub.grades.indexOf(grade)}"><i>${grade.icon}</i><b>${safeHTML(grade.name)}</b></div>
          ${r.headline ? `<h2>${safeHTML(r.headline)}</h2>` : ''}
          <div class="ar-score"><b id="arNum">0</b><small>점</small></div>
          <div class="ar-best">${isNew ? '<span class="new">🎉 최고 기록 갱신!</span>' : `최고 기록 ${Math.max(prev, r.score).toLocaleString()}점`}</div>
          <div class="ar-stats">
            <div><small>정답률</small><b>${total ? Math.round(acc * 100) : 0}%</b></div>
            <div><small>맞힌 문제</small><b>${r.correct || 0}<i>/${total}</i></b></div>
            <div><small>최고 콤보</small><b>${r.bestCombo || 0}</b></div>
          </div>
          ${(r.lines || []).map((l) => `<p class="ar-line">${safeHTML(l)}</p>`).join('')}
          <div class="ar-dance" id="arDance"></div>
          <div class="ar-ted"><img data-face="ted" alt=""><p>${safeHTML(tedLine(ratio))}<i>— ${safeHTML(hub.sign || 'Ted')}</i></p></div>
        </div>
        <div class="ar-card">
          <h3>📒 오답노트 <small>${wrongs.length ? `${wrongs.length}개` : ''}</small></h3>
          ${wrongs.length ? `<ol class="ar-wrongs">${wrongs.map((w) => `<li>
              <div class="q">${safeHTML(w.q)}</div>
              <div class="ans"><span class="mine">내 답 <s>${safeHTML(w.mine || '—')}</s></span><span class="right">정답 <b>${safeHTML(w.answer)}</b></span></div>
              ${w.x ? `<div class="x">${safeHTML(w.x)}</div>` : ''}</li>`).join('')}</ol>
              <button class="arc-btn ghost" id="arRetry">🔁 틀린 것만 다시 풀기</button>`
    : '<p class="ar-perfect">틀린 문제가 하나도 없어요! 완벽해요 👑</p>'}
        </div>
        ${r.noRank ? '' : '<div class="ar-card"><div id="arRank"><p class="rk-wait">🏆 명예의 전당 기록 중…</p></div></div>'}
      </div>
      <div class="ar-btns"><button class="arc-btn ghost" id="arHub">🏠 아케이드</button><button class="arc-btn gold" id="arAgain">다시 하기 ▶</button></div>`;
    document.body.appendChild(ov);
    fillFaces(ov);
    requestAnimationFrame(() => ov.classList.add('in'));
    bgm('arcResult');

    // 정령 승리 댄스: 등급이 높을수록 많이 나와서 춤춘다
    const dance = ov.querySelector('#arDance');
    const n = Math.max(1, Math.min(5, Math.round(ratio * 5)));
    shuffle(SPIRITS).slice(0, n).forEach((s, i) => { const el = spiritEl(s.id, { size: 62, mood: ratio >= 0.35 ? 'win' : 'sad' }); el.style.setProperty('--d', `${(i * 0.15).toFixed(2)}s`); dance.appendChild(el); });

    // 점수 올라가는 숫자
    const numEl = ov.querySelector('#arNum');
    const t0 = performance.now(); const dur = Math.min(1600, 500 + r.score / 4);
    const tick = (now) => { const k = Math.min(1, (now - t0) / dur); numEl.textContent = Math.round(r.score * (1 - (1 - k) ** 3)).toLocaleString(); if (k < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    sfx(ratio >= 0.55 ? 'perfect' : 'end');
    if (isNew || ratio >= 0.9) setTimeout(() => callout(ratio >= 0.9 ? 'legend' : 'wow', isNew ? '최고 기록!' : grade.name), 700);

    if (!r.noRank) {
      const id = r.board || rankId(r.game, r.level);
      submitScore(id, r.score, ...(r.name ? [r.name] : [])).then((R) => { const el = ov.querySelector('#arRank'); if (el) el.innerHTML = rankTableHTML(id, R, ...(r.name ? [r.name] : [])); }).catch(() => { const el = ov.querySelector('#arRank'); if (el) el.innerHTML = ''; });
      reportArcade({ name: r.name || getPlayer(), gameName: info.name + (r.board ? ' (협동)' : ''), levelName: levelName(r.level), score: r.score, correct: r.correct, total, bestCombo: r.bestCombo, seconds: r.seconds, wrongs });
    }

    const close = (v) => { ov.classList.remove('in'); setTimeout(() => ov.remove(), 250); resolve(v); };
    ov.querySelector('#arHub').onclick = () => { sfx('tap'); close('hub'); };
    ov.querySelector('#arAgain').onclick = () => { sfx('tap'); close('again'); };
    ov.querySelector('#arRetry')?.addEventListener('click', () => { sfx('tap'); retry(wrongs); });
  });
}

/** 🔁 틀린 것만 다시 풀기 — 보기가 있으면 고르기, 없으면 카드 뒤집기. 게임 점수에는 넣지 않는다 */
export function retry(wrongs) {
  const list = shuffle(wrongs);
  let i = 0; let ok = 0;
  const ov = document.createElement('div');
  ov.className = 'arc-sheet-ov';
  document.body.appendChild(ov);
  const done = () => { ov.innerHTML = `<div class="arc-sheet"><h3>다시 풀기 끝!</h3><p class="rt-sum"><b>${ok}</b> / ${list.length} 알았어요</p><button class="arc-btn gold" id="rtX">닫기</button></div>`; ov.querySelector('#rtX').onclick = () => ov.remove(); };
  const show = () => {
    if (i >= list.length) return done();
    const w = list[i];
    const opts = w.options?.length ? shuffle(w.options) : null;
    ov.innerHTML = `<div class="arc-sheet">
      <div class="rt-n">${i + 1} / ${list.length}</div>
      <div class="rt-q">${safeHTML(w.q)}</div>
      ${opts ? `<div class="rt-opts">${opts.map((o) => `<button class="arc-opt" data-o="${safeHTML(o)}">${safeHTML(o)}</button>`).join('')}</div>`
    : '<button class="arc-btn ghost" id="rtShow">정답 보기</button>'}
      <div class="rt-a" hidden><b>정답: ${safeHTML(w.answer)}</b>${w.x ? `<span>${safeHTML(w.x)}</span>` : ''}</div>
      <div class="rt-next" hidden>${opts ? '<button class="arc-btn gold" id="rtNext">다음 ▶</button>' : '<button class="arc-btn ghost" id="rtNo">아직 헷갈려요</button><button class="arc-btn gold" id="rtYes">알았어요 ✔</button>'}</div>
    </div>`;
    const reveal = () => { ov.querySelector('.rt-a').hidden = false; ov.querySelector('.rt-next').hidden = false; ov.querySelector('#rtShow')?.remove(); };
    ov.querySelectorAll('.arc-opt').forEach((b) => b.addEventListener('click', () => {
      const right = plain(b.dataset.o) === plain(w.answer);
      ov.querySelectorAll('.arc-opt').forEach((x) => { x.disabled = true; if (plain(x.dataset.o) === plain(w.answer)) x.classList.add('right'); });
      if (!right) b.classList.add('wrong'); else ok++;
      sfx(right ? 'ok' : 'no'); reveal();
    }));
    ov.querySelector('#rtShow')?.addEventListener('click', () => { sfx('reveal'); reveal(); });
    ov.querySelector('#rtNext')?.addEventListener('click', () => { i++; show(); });
    ov.querySelector('#rtYes')?.addEventListener('click', () => { ok++; i++; show(); });
    ov.querySelector('#rtNo')?.addEventListener('click', () => { i++; show(); });
  };
  show();
}
