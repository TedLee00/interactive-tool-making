// 청크런 — 항구의 컨테이너 위를 달리는 러너 (처음 앱의 초코파이 런 코스로 돌아감)
// ⬆ 점프: 장애물 · 친구들 · 컨테이너 사이 틈 넘기 / ⬇ 슬라이드: 머리 높이 장애물 밑으로 (짧게)
// 🍽️ 음식이 나오면 게임이 2초 멈추고 화면 가운데에 크게 → 읽고 판단 → 제자리로 돌아가면 다시 출발
// 🧠 중간중간 퀴즈 타임 · 🌮 타코 = 한동안 점프력 UP (Ted 변신)
import { openGame, loadImage, asset, charSprite, rand, pick, clamp, roundRect, tag } from './engine.js';
import data from '../../data/minigames.json';
import chars from '../../data/characters.json';
import { sideSVG, tedSVG } from './runner-art.js';
import '../fx/legacy-run.css';

const iconFor = (label) => { // 정확한 이름 → 끝 단어 → 문구 속 단어(play the piano well → 🎹) 순서로 그림 찾기
  if (data.run.labelIcons?.[label]) return data.run.labelIcons[label];
  const I = data.run.icons; const ks = Object.keys(I).sort((a, b) => b.length - a.length);
  const k = ks.find((n) => label.endsWith(n)) || ks.find((n) => new RegExp(`\\b${n}\\b`).test(label));
  return k ? I[k] : '🍽️';
};

const MISSION_SEC = 20; // 미션 6개 × 20초 = 2분 (음식 팝업 · 퀴즈 타임으로 멈춘 시간은 빼고)
const RUN_PICK = [0, 1, 3, 4, 5, 6]; // 형용사+명사 · a/an · very+형용사 · 동사+부사 · 복수 -s · look/feel + 형용사
const QUIZ_AT = [41.6, 81.6]; // 🧠 퀴즈 타임 (미션 2 · 4가 끝나고 '미션 클리어' 알림이 지나간 뒤)
const QUIZ_N = 3;
const POP_SEC = 2; // 음식 팝업 시간
const SLIDE_SEC = 0.8; // 짧은 슬라이드
const TACO_SEC = 9; // 타코 효과 시간
const HINT_UNTIL = 50; // 처음 50초는 다가오는 장애물에 맞는 버튼이 반짝
const RESCUE_HEARTS = 3;
const JUMP_V = -500; const JUMP_V_TACO = -610; const GRAV = 980;
const COLS = ['#E21E8C', '#2E9BDA', '#28A064', '#F2A01E', '#1B2F4E', '#7B5CD6', '#E0453A'];

export function playRun({ charId = 'bboy' } = {}) {
  return openGame({
    id: 'run',
    title: '🏃 청크런',
    subtitle: '컨테이너 위를 달려 끝까지!',
    music: 'mgRun',
    howto: [
      '<span class="hk b">⬆ 점프</span> 장애물 · 친구들 · <b>컨테이너 사이 틈</b> 넘기',
      '<span class="hk p">⬇ 슬라이드</span> 머리 높이 장애물 밑으로 <b>쭉!</b>',
      '<span class="hk g">🍽️ 음식</span> 나오면 <b>잠깐 멈춰요</b> — 읽고 <b>⭕ 바르면 먹고 ❌ 틀리면 피하기</b>',
      '<span class="hk c">🧠 퀴즈 타임</span> 중간에 2번 · 만점이면 🌮',
      '<span class="hk y">🌮 타코</span> 한동안 <b>점프력 UP</b> (Ted 변신)',
      '<span class="hk r">❤️ 하트</span> 틀린 음식만 -1 · 장애물 · 틈은 점수만 -50 · 다 잃어도 <b>🦸 Ted가 구조!</b>',
    ],
    async setup(ctx) {
      const [ted, choco] = await Promise.all([charSprite('ted'), loadImage(asset('snacks/choco.svg'))]);
      // 방해 캐릭터: 게임 속 친구들(보강대장 · 묵언수행 …) + 익살 캐릭터들, 주머니 뽑기로 골고루
      const SAYS = { daejang: '보강 와라!', mukeon: '…(묵묵)', yeosin: '반짝!', bboy: '윈드밀!', perm: '머리 망가져!', disco: '디스코 타임~', popper: '삐걱삐걱', latina: '올레!', braids: '비켜 줘~', blond: '스케이트 간다!', bun: '숙제 다 했어?' };
      const friends = chars.players.filter((p) => p.id !== charId);
      const imgs = await Promise.all(friends.map((p) => charSprite(p.id).catch(() => null)));
      const KIDS = friends.map((p, k) => ({ img: imgs[k], say: SAYS[p.id] || '앗!', name: p.name })).filter((k) => k.img);
      ['oldman', 'teen', 'hwmon', 'panda', 'pigeon'].forEach((f) => KIDS.push({ f, name: { oldman: '늙크크', teen: '영크크', hwmon: '숙제 더미', panda: '졸린 판다', pigeon: '비둘기 떼' }[f], say: { oldman: '어이쿠!', teen: '앗 죄송!', hwmon: '숙제 같이 하자~', panda: 'zzz…', pigeon: '구구구!' }[f] }));
      let kidBag = [];
      const nextKid = () => { if (!kidBag.length) kidBag = [...KIDS].sort(() => Math.random() - 0.5); return kidBag.pop(); };
      const bags = {};
      const bagOf = (key, arr) => { if (!bags[key]?.length) bags[key] = [...arr].sort(() => Math.random() - 0.5); return bags[key].pop(); };
      const POSC = { 명사: '#E0453A', 동사: '#2E7BC4', 형용사: '#28A064', 부사: '#D9822B' };
      const POSAB = { 명사: 'n.', 동사: 'v.', 형용사: 'adj.', 부사: 'adv.' };
      const SIGNS = Object.entries(data.pos).flatMap(([p, ws]) => ws.slice(0, 8).map((w) => ({ w, p })));
      const missions = RUN_PICK.map((i) => data.run.missions[i]).filter(Boolean);
      const TOTAL = missions.length * MISSION_SEC;
      const GY = () => ctx.H * 0.72; // 기본 컨테이너 윗면 높이
      const PX = 92; // 화면 속 캐릭터 x
      const PH = 74; // 캐릭터 키

      const S = {
        x: 0, speed: 190, feet: 0, vy: 0, air: false, slide: 0, hearts: 5, inv: 0, score: 0, combo: 0, best: 0,
        good: 0, bad: 0, rescues: 0, mGood: 0, mission: 0, t: 0, taco: 0, finished: false,
        boxes: [], ents: [], genX: -200, genI: 0, nextFoodX: 1500, nextTacoX: 2600, quizI: 0, qOK: 0, qN: 0,
        pop: null, coach: null, quiz: null, goalWX: 0, calm: false, foodSeen: 0,
      };
      S.feet = GY();

      // ---------- 코스: 컨테이너를 앞으로 계속 만들어 나간다 ----------
      // 처음에는 연습 코스(점프 → 슬라이드 → 틈 → 음식)가 정해진 순서로
      const TUT = [
        { w: 620, items: [] },
        { w: 460, items: [[200, 'crate', { tut: 'jump' }]] },
        { w: 420, items: [[210, 'bar', { tut: 'slide' }]] },
        { gap: 84, gapTut: true, w: 520, items: [[260, 'food', { good: true, ground: true }]] },
      ];
      function addBox(gap, w, dy, items) {
        S.genX += gap;
        const top = GY() + dy;
        const sign = SIGNS[(S.genI * 7) % SIGNS.length];
        const b = { x: S.genX, w, top, dy, col: COLS[S.genI % COLS.length], sign, gapBefore: gap };
        S.boxes.push(b);
        for (const [off, kind, extra] of items) makeEnt(kind, b, b.x + off, extra || {});
        S.genX += w; S.genI++;
        return b;
      }
      function makeEnt(kind, b, wx, extra) {
        const top = b.top;
        if (kind === 'food') {
          const good = extra.good ?? Math.random() < 0.55;
          const ground = extra.ground ?? Math.random() < 0.6;
          // 좋은 음식: 땅(그냥 달려서) · 공중(점프해서) / 틀린 음식: 땅(점프로 넘기) · 머리 높이(슬라이드로 피하기)
          const by = good ? (ground ? top - 2 : top - 104) : (ground ? top - 2 : top - 50);
          S.ents.push({ kind, good, head: !good && !ground, air: good && !ground, wx, y: by, w: 46, h: 38, label: '', icon: '🍽️', ...extra });
        } else if (kind === 'kid') {
          const k = nextKid();
          S.ents.push({ kind, ...k, wx, y: top, w: k.f === 'pigeon' ? 54 : 38, h: k.f === 'pigeon' ? 36 : 60, ...extra });
        } else if (kind === 'bar') {
          S.ents.push({ kind, look: pick(['bar', 'branch', 'bird', 'balloons', 'laundry']), wx, y: top - 46, base: top, w: 72, h: 22, ...extra });
        } else if (kind === 'taco') {
          S.ents.push({ kind, wx, y: top - 96, w: 34, h: 26 });
        } else if (kind === 'heart') {
          S.ents.push({ kind, wx, y: top - 92, w: 30, h: 28 });
        } else { // 땅 장애물
          const sz = { cone: [24, 32], crate: [32, 32], barrel: [28, 34], snail: [30, 28], hedgehog: [30, 28], mushroom: [28, 30] }[kind] || [30, 32];
          S.ents.push({ kind, wx, y: top, w: sz[0], h: sz[1], ...extra });
        }
      }
      function genMore() {
        while (S.genX < S.x + ctx.W + 500) {
          if (S.genI < TUT.length) { const T = TUT[S.genI]; const b = addBox(T.gap || 0, T.w, 0, T.items); if (T.gapTut) b.gapTut = true; continue; }
          if (S.calm) { const b = addBox(0, 2400, S.boxes.at(-1).dy, []); if (!S.goalWX) S.goalWX = b.x + 420; continue; }
          // 틈: 55% · 틈이 있을 때만 높이가 바뀐다 (계단처럼 부딪히지 않게)
          const prev = S.boxes.at(-1);
          const hasGap = Math.random() < 0.55;
          const gap = hasGap ? rand(70, 92) * (S.speed / 190) : 0;
          const dy = hasGap ? pick([0, -16, 8, -24, 12]) : prev.dy;
          const w = rand(330, 560);
          // 칸 안에 물건 배치: 양 끝 130px 비우고, 물건끼리 230~300px
          const items = [];
          for (let off = 150; off < w - 130; off += rand(240, 310)) {
            const wx = S.genX + gap + off;
            if (wx >= S.nextFoodX) { items.push([off, 'food', {}]); S.nextFoodX = wx + rand(680, 820); continue; } // 음식은 예전의 절반 정도로
            if (wx >= S.nextTacoX && !S.taco) { items.push([off, 'taco', {}]); S.nextTacoX = wx + rand(4200, 5200); continue; }
            const r = Math.random();
            if (r < 0.24) items.push([off, 'kid', {}]);
            else if (r < 0.48) items.push([off, pick(['cone', 'crate', 'barrel', 'snail', 'hedgehog', 'mushroom']), {}]);
            else if (r < 0.7) items.push([off, 'bar', {}]);
            else if (r < 0.76 && S.hearts < 5) items.push([off, 'heart', {}]);
          }
          addBox(gap, w, dy, items);
        }
      }
      const topAt = (wx) => { let t = null; for (const b of S.boxes) if (wx + 12 > b.x && wx - 12 < b.x + b.w) t = t === null ? b.top : Math.min(t, b.top); return t; };
      genMore();

      // ---------- 화면 요소 ----------
      const banner = document.createElement('div');
      banner.className = 'mg-mission';
      ctx.layer.appendChild(banner);
      const P = document.createElement('div');
      P.className = 'rg-p sv run';
      P.innerHTML = sideSVG('bboy');
      ctx.layer.appendChild(P);
      let form = 'bboy';
      const setForm = (f) => { form = f; P.className = f === 'ted' ? 'rg-p ted tr' : 'rg-p sv run'; P.innerHTML = f === 'ted' ? tedSVG() : sideSVG('bboy'); };
      function setMission(i) {
        S.mission = i;
        const m = missions[i];
        banner.innerHTML = `<small>미션 ${i + 1}/${missions.length}</small><b>${m.title}</b><em>💡 ${m.hint}</em>`;
        banner.classList.remove('pop'); void banner.offsetWidth; banner.classList.add('pop');
      }
      setMission(0);
      const peek = { t: 14 + Math.random() * 8, on: 0, x: 0, say: '' };
      const PEEK_SAY = ['열심히!', '오~ 잘하는데?', '음식 잘 읽어!', '틈 조심!', '야르!', '점프 점프!'];

      // ---------- 조작 ----------
      const jump = () => {
        if (S.finished || S.pop || S.quiz) return;
        if (S.coach) { if (S.coach.need !== 'jump') return; coachDone(); }
        if (!S.air && S.slide <= 0) { S.vy = S.taco > 0 ? JUMP_V_TACO : JUMP_V; S.air = true; ctx.sfx('hop'); }
        else if (S.air && S.vy > 0) S.jumpBuf = 0.2; // 내려오는 중에 누르면 착지하자마자 점프
      };
      const slideDown = () => {
        if (S.finished || S.pop || S.quiz) return;
        if (S.coach) { if (S.coach.need !== 'slide') return; coachDone(); }
        if (!S.air && S.slide <= 0) { S.slide = SLIDE_SEC; ctx.sfx('whoosh'); }
      };
      const sb = ctx.button('⬇<small>슬라이드</small>', 'slide', { onDown: slideDown });
      const jb = ctx.button('⬆<small>점프</small>', 'jump', { onDown: jump });

      // 🧑‍🏫 코치: 처음 나오는 장애물 앞에서 딱 멈추고 버튼 설명
      const coachEl = document.createElement('div');
      coachEl.className = 'mg-coach';
      ctx.layer.appendChild(coachEl);
      function coach(need, html) {
        const btn = need === 'slide' ? sb : jb;
        S.coach = { need, btn };
        coachEl.innerHTML = `<div class="cc-card">${html}<div class="cc-go">👇 아래 <b>${need === 'slide' ? '⬇ 슬라이드' : '⬆ 점프'}</b> 버튼을 누르세요</div></div>`;
        coachEl.classList.add('on'); btn.classList.add('coach'); ctx.sfx('reveal');
      }
      function coachDone() { if (!S.coach) return; S.coach.btn.classList.remove('coach'); S.coach = null; coachEl.classList.remove('on'); }

      // 🧠 퀴즈 타임 (화면 위 카드)
      const quizEl = document.createElement('div');
      quizEl.className = 'rq-quiz';
      ctx.layer.appendChild(quizEl);
      function startQuiz() {
        const upto = missions.slice(0, Math.max(1, Math.floor((S.t - 1.6) / MISSION_SEC))); // 지금까지 달린 미션만
        const qs = [];
        for (let k = 0; k < QUIZ_N; k++) {
          const m = upto[(upto.length - 1 - k + upto.length * 3) % upto.length];
          const good = bagOf(`qg${missions.indexOf(m)}`, m.good); const bad = bagOf(`qb${missions.indexOf(m)}`, m.bad);
          qs.push({ m, opts: Math.random() < 0.5 ? [good, bad] : [bad, good], good });
        }
        S.quiz = { qs, i: 0, ok: 0 };
        sb.classList.remove('hint'); jb.classList.remove('hint');
        ctx.sfx('reveal'); showQ();
      }
      function showQ() {
        const Q = S.quiz; const q = Q.qs[Q.i];
        quizEl.innerHTML = `<div class="rq-card"><div class="rq-k">🧠 퀴즈 타임 <span>${Q.i + 1} / ${Q.qs.length}</span></div>
          <div class="rq-m">${q.m.title}</div><div class="rq-q">바르게 꾸민 것은?</div>
          <div class="rq-opts">${q.opts.map((o) => `<button class="rq-o" data-o="${o.replace(/"/g, '&quot;')}"><i>${iconFor(o)}</i>${o}</button>`).join('')}</div>
          <div class="rq-fb"></div></div>`;
        quizEl.classList.add('on');
        quizEl.querySelectorAll('.rq-o').forEach((b) => { b.onclick = () => answer(b); });
      }
      function answer(b) {
        const Q = S.quiz; const q = Q.qs[Q.i];
        if (Q.locked) return; Q.locked = true;
        const ok = b.dataset.o === q.good;
        quizEl.querySelectorAll('.rq-o').forEach((x) => { x.disabled = true; if (x.dataset.o === q.good) x.classList.add('ok'); else if (x === b) x.classList.add('no'); });
        const fb = quizEl.querySelector('.rq-fb');
        S.qN++;
        if (ok) { Q.ok++; S.qOK++; S.score += 200; ctx.sfx('ok'); fb.innerHTML = '⭕ 정답! <b>+200</b>'; fb.className = 'rq-fb ok'; }
        else { ctx.sfx('no'); fb.innerHTML = `❌ 정답은 <b>${q.good}</b><small>💡 ${q.m.hint}</small>`; fb.className = 'rq-fb no'; }
        setTimeout(() => {
          Q.locked = false; Q.i++;
          if (Q.i < Q.qs.length) { showQ(); return; }
          quizEl.classList.remove('on'); S.quiz = null;
          if (Q.ok === Q.qs.length) { giveTaco(); ctx.callout('wow', `퀴즈 만점! 🌮 Ted 변신`); } else ctx.callout('nice', `퀴즈 ${Q.ok}/${Q.qs.length} · 다시 달려요!`);
        }, ok ? 900 : 2000);
      }
      function giveTaco() { S.taco = TACO_SEC; setForm('ted'); ctx.burst(PX, S.feet - 60, 30, ['#FFD43B', '#E21E8C', '#fff']); }

      // ---------- 판정 ----------
      function hurt(msg, soft = false) {
        if (S.inv > 0) return;
        if (soft) { // 🧱 문법과 상관없는 장애물 · 틈: 하트는 그대로, 점수만 조금
          S.inv = 1.1; S.combo = 0; S.score = Math.max(0, S.score - 50);
          ctx.shake(4); ctx.sfx('bounce'); ctx.floatText(`${msg} -50`, PX + 30, S.feet - 100, '#9A6A2E', 16);
          return;
        }
        S.hearts--; S.inv = 1.6; S.combo = 0;
        ctx.shake(8); ctx.sfx('no'); ctx.floatText(msg, PX + 30, S.feet - 100, '#E0453A', 18);
        if (S.hearts <= 0) { // 🦸 게임 오버 대신 Ted 구조
          S.rescues++; S.hearts = RESCUE_HEARTS; S.inv = 2.6; S.score = Math.max(0, S.score - 300);
          giveTaco(); ctx.callout('wow', 'Ted가 구해 줬다! 💗×3');
        }
      }
      function result(cleared) {
        const coins = Math.min(30, Math.round(S.score / 300)) + (cleared ? (S.rescues ? 5 : 10) : 0);
        return {
          score: S.score, cleared, coins,
          snack: cleared && S.bad <= 2 && !S.rescues ? 'choco' : null,
          headline: cleared ? (S.bad === 0 ? '노 미스 클리어!' : S.rescues ? `청크런 완주! (Ted 구조 ${S.rescues}번)` : '청크런 완주!') : '하트를 모두 잃었어요',
          legendAt: 3200,
          lines: [`바른 음식 <b>${S.good}</b>개 · 잘못 꾸민 음식 ${S.bad}개`, `퀴즈 <b>${S.qOK}</b>/${S.qN} · 최고 콤보 <b>${S.best}</b>`],
        };
      }
      // 음식 팝업: 음식이 화면에 들어오면 2초 멈추고 가운데에 크게 → 제자리로
      function startPop(e) {
        const m = missions[S.mission];
        e.label = bagOf(`run${S.mission}${e.good}`, e.good ? m.good : m.bad);
        e.icon = iconFor(e.label);
        S.foodSeen++;
        S.pop = { e, t: 0, dur: S.foodSeen === 1 ? POP_SEC + 1.2 : POP_SEC, first: S.foodSeen === 1 };
        sb.classList.remove('hint'); jb.classList.remove('hint');
        ctx.sfx('tap');
      }

      window.__RUN = () => S.ents.filter((e) => e.kind === 'kid').map((e) => e.name); // 테스트용
      window.__RUNK = () => S.ents.map((e) => e.kind); // 테스트용
      window.__RUNS = S; // 테스트용
      const hit = (e, px, py, pw, ph, k) => { const ex = e.wx - S.x; return px < ex + (e.w * k) / 2 && px + pw > ex - (e.w * k) / 2 && py < e.y && py + ph > e.y - e.h * (k < 1 ? 0.75 : 1); };
      const SAFE = { food: 1.25, heart: 1.3, taco: 1.3 }; // 먹는 것은 넉넉하게, 부딪히는 것은 작게

      return {
        update(dt) {
          if (S.finished) return;
          if (ctx.input.taps.some((p) => p.y < ctx.H * 0.72)) jump();
          if (ctx.input.keys.ArrowUp || ctx.input.keys[' ']) { if (!S.kh) jump(); S.kh = true; } else S.kh = false;
          if (ctx.input.keys.ArrowDown) { if (!S.kd) slideDown(); S.kd = true; } else S.kd = false;
          if (S.pop) { // ⏸ 음식 팝업 중
            S.pop.t += dt;
            if (S.pop.t >= S.pop.dur + 0.45) { S.pop.e.popped = true; S.pop = null; }
            return;
          }
          if (S.coach || S.quiz) return; // ⏸ 코치 설명 · 퀴즈 타임

          S.t += dt;
          // 미션 · 퀴즈 · 결승
          if (S.t < TOTAL) {
            const mi = Math.min(missions.length - 1, Math.floor(S.t / MISSION_SEC));
            if (mi !== S.mission) { ctx.callout('nice', `미션 ${mi} 클리어! ${S.mGood ? `🍽️×${S.mGood}` : ''}`); S.mGood = 0; setMission(mi); }
          } else if (!S.calm) { S.calm = true; banner.innerHTML = '<small>FINAL</small><b>🏁 결승선까지 달려요! <span class="tg">초코파이를 잡아라</span></b>'; }
          if (S.quizI < QUIZ_AT.length && S.t >= QUIZ_AT[S.quizI] && !S.air) { S.quizI++; startQuiz(); return; }

          // 속도: 190 → 끝 무렵 214 (조금씩)
          S.speed = (190 + 24 * clamp(S.t / TOTAL, 0, 1)) * (S.taco > 0 ? 1.08 : 1);
          const move = S.speed * dt;
          S.x += move;
          genMore();
          // 물리: 발밑 컨테이너 윗면 (없으면 틈 → 떨어짐)
          const wx = S.x + PX;
          const floor = topAt(wx);
          const prevFeet = S.feet;
          if (S.air || floor === null || S.feet < floor - 1) {
            S.air = true; S.vy += GRAV * dt; S.feet += S.vy * dt;
            if (floor !== null && S.vy >= 0 && prevFeet <= floor + 8 && S.feet >= floor) {
              S.feet = floor; S.vy = 0; S.air = false;
              if (S.jumpBuf > 0) { S.jumpBuf = 0; jump(); }
            }
          } else { S.feet = floor; }
          S.jumpBuf = Math.max(0, (S.jumpBuf || 0) - dt);
          if (S.feet > ctx.H + 60) { // 틈에 빠짐 → 다음 컨테이너 위에서 다시
            const nb = S.boxes.find((b) => b.x > wx - 4) || S.boxes.at(-1);
            S.x = nb.x + 30 - PX; S.feet = nb.top; S.vy = 0; S.air = false;
            S.ents = S.ents.filter((e) => e.wx > S.x + PX + 140 || e.wx < S.x); // 다시 시작하는 자리 바로 앞은 비우기
            S.inv = 0; hurt('앗, 틈에 빠졌다! 미리 점프!', true);
          }
          S.slide = Math.max(0, S.slide - dt);
          S.inv = Math.max(0, S.inv - dt);
          if (S.taco > 0) { S.taco -= dt; if (S.taco <= 0) { setForm('bboy'); ctx.floatText('변신 끝!', PX, S.feet - 120, '#6B5F8A'); } }

          // 처음 나오는 장애물 · 틈: 멈추고 설명
          for (const e of S.ents) {
            if (!e.tut || e.coached || e.wx - S.x - PX > 150) continue;
            e.coached = true;
            if (e.tut === 'jump') coach('jump', '<b class="t">⬆ 점프!</b> 상자 · 콘 · 친구들은 <b>뛰어넘어요</b><small>땅에 있는 틀린 음식도 점프로 넘어가요</small>');
            else coach('slide', '<b class="t">⬇ 슬라이드!</b> 빨랫줄 · 나뭇가지 같은 <b>머리 높이 장애물</b>은 누워서 쭉<small>머리 높이의 틀린 음식도 슬라이드로 피해요</small>');
            return;
          }
          for (const b of S.boxes) {
            if (!b.gapTut || b.coached || b.x - b.gapBefore - S.x - PX > 120) continue;
            b.coached = true; coach('jump', '<b class="t">⬆ 틈 점프!</b> <b>컨테이너 사이 틈</b>은 끝에서 점프로 건너요<small>빠지면 점수 -50 · 다음 컨테이너에서 다시 달려요</small>');
            return;
          }
          // 음식이 화면에 들어오면 팝업
          for (const e of S.ents) if (e.kind === 'food' && !e.popped && e.wx - S.x < ctx.W - 34) { startPop(e); return; }

          // ✨ 처음 50초: 다가오는 장애물에 맞는 버튼이 반짝
          if (S.t < HINT_UNTIL) {
            let need = '';
            for (const e of S.ents) {
              const d = e.wx - S.x - PX;
              if (e.done || d > 230 || d < -20) continue;
              if (e.kind === 'bar' || (e.kind === 'food' && e.head)) { need = 'slide'; break; }
              if (['crate', 'cone', 'barrel', 'snail', 'hedgehog', 'mushroom', 'kid'].includes(e.kind) || (e.kind === 'food' && !e.good)) { need = 'jump'; break; }
            }
            if (!need) for (const b of S.boxes) { const d = b.x - b.gapBefore - S.x - PX; if (b.gapBefore > 0 && d < 170 && d > -10) { need = 'jump'; break; } }
            sb.classList.toggle('hint', need === 'slide'); jb.classList.toggle('hint', need === 'jump');
          } else if (!S.hintOff) { S.hintOff = true; sb.classList.remove('hint'); jb.classList.remove('hint'); }
          // Ted 빼꼼
          peek.t -= dt;
          if (peek.t <= 0 && !peek.on) { peek.on = 2.6; peek.x = rand(ctx.W * 0.45, ctx.W - 50); peek.say = pick(PEEK_SAY); }
          if (peek.on) { peek.on = Math.max(0, peek.on - dt); if (!peek.on) peek.t = 20 + Math.random() * 12; }

          // 충돌
          const ph = S.slide > 0 && !S.air ? PH * 0.5 : PH;
          const px = PX - 18; const py = S.feet - ph;
          for (let k = S.ents.length - 1; k >= 0; k--) {
            const e = S.ents[k];
            if (e.wx - S.x < -90) { S.ents.splice(k, 1); continue; }
            if (S.taco > 0 && e.kind === 'food' && e.good && e.popped && e.wx - S.x < PX + 160) { e.wx += (S.x + PX - e.wx) * dt * 4; e.y += (S.feet - 40 - e.y) * dt * 4; } // Ted는 바른 음식을 끌어당김
            if (e.done || !hit(e, px, py, 36, ph, SAFE[e.kind] || 0.62)) continue;
            if (e.kind === 'food') {
              e.done = true; S.ents.splice(k, 1);
              const sx = e.wx - S.x;
              if (e.good) {
                S.good++; S.mGood++; S.combo++; S.best = Math.max(S.best, S.combo);
                const pts = 100 + Math.min(10, S.combo) * 20;
                S.score += pts; ctx.burst(sx, e.y - 15, 14); ctx.floatText(`+${pts} ${e.label}`, sx, e.y - 40, '#1E9B5B', 16); ctx.sfx('ok');
                ctx.comboCallout(S.combo, `${S.combo} 콤보!`);
              } else { S.bad++; ctx.floatText(`✘ ${e.label}`, sx, e.y - 40, '#E0453A', 16); hurt('잘못 꾸민 음식!'); }
            } else if (e.kind === 'heart') {
              S.hearts = Math.min(5, S.hearts + 1); S.ents.splice(k, 1); ctx.sfx('reveal'); ctx.floatText('💗 +1', PX, S.feet - 110, '#E21E8C', 20);
            } else if (e.kind === 'taco') {
              S.ents.splice(k, 1); giveTaco(); ctx.callout('wow', '🌮 Ted 변신! 점프력 UP'); S.score += 200;
            } else if (e.kind === 'bar') {
              if (!(S.slide > 0 && !S.air)) { e.done = true; hurt('쿵! 슬라이드!', true); }
            } else {
              e.done = true; hurt(e.kind === 'kid' ? `${e.say} 부딪혔다!` : '쿵!', true);
            }
          }
          // 결승
          if (S.goalWX && wx >= S.goalWX) {
            S.finished = true; S.score += 500 + S.hearts * 300;
            ctx.burst(PX, S.feet - 60, 40); ctx.end(result(true));
          }
          ctx.hud(`<span class="hearts">${'❤️'.repeat(Math.max(0, S.hearts))}${'🤍'.repeat(Math.max(0, 5 - S.hearts))}</span> <b>${S.score}</b>${S.combo > 1 ? ` <i>🔥${S.combo}</i>` : ''}${S.taco > 0 ? ` 🌮${Math.ceil(S.taco)}` : ''}`);
        },
        draw(gc) {
          const { W, H } = ctx;
          const gy = GY();
          // 하늘 · 해 · 먼 도시
          const sky = gc.createLinearGradient(0, 0, 0, gy);
          sky.addColorStop(0, '#7FC8F8'); sky.addColorStop(1, '#FFE3EF');
          gc.fillStyle = sky; gc.fillRect(0, 0, W, H);
          gc.fillStyle = 'rgba(255,214,107,.85)'; gc.beginPath(); gc.arc(W - 70, 150, 34, 0, 7); gc.fill();
          gc.fillStyle = 'rgba(255,255,255,.9)';
          for (let k = 0; k < 5; k++) {
            const x = ((k * 160 - S.x * 0.12) % (W + 160) + W + 160) % (W + 160) - 80; const y = 110 + (k % 3) * 36;
            gc.beginPath(); gc.arc(x, y, 20, 0, 7); gc.arc(x + 22, y - 8, 24, 0, 7); gc.arc(x + 46, y, 18, 0, 7); gc.fill();
          }
          const horizon = gy - 70;
          gc.fillStyle = '#B9C7E8';
          for (let k = 0; k < 14; k++) { const x = ((k * 46 - S.x * 0.18) % (W + 46) + W + 46) % (W + 46) - 40; const h = 30 + ((k * 37) % 50); gc.fillRect(x, horizon - h, 34, h); }
          // 바다
          gc.fillStyle = '#5FB8E6'; gc.fillRect(0, horizon, W, H - horizon);
          gc.strokeStyle = 'rgba(255,255,255,.7)'; gc.lineWidth = 2;
          for (let row = 0; row < 4; row++) { gc.beginPath(); for (let x = -((S.x * (0.3 + row * 0.1)) % 30); x < W; x += 30) { const yy = horizon + 14 + row * 22; gc.moveTo(x, yy); gc.quadraticCurveTo(x + 7, yy - 4, x + 14, yy); } gc.stroke(); }
          // 항구 크레인 · 야자수 (시차)
          for (let k = 0; k < 3; k++) {
            const x = ((k * 330 - S.x * 0.3) % (W + 330) + W + 330) % (W + 330) - 120;
            gc.strokeStyle = '#E0453A'; gc.lineWidth = 5; gc.beginPath(); gc.moveTo(x, horizon + 6); gc.lineTo(x, horizon - 120); gc.lineTo(x + 90, horizon - 120); gc.moveTo(x, horizon - 100); gc.lineTo(x - 30, horizon - 120); gc.stroke();
            gc.lineWidth = 1.5; gc.beginPath(); gc.moveTo(x + 70, horizon - 120); gc.lineTo(x + 70, horizon - 70); gc.stroke();
          }
          for (let k = 0; k < 5; k++) {
            const x = ((k * 210 + 60 - S.x * 0.45) % (W + 210) + W + 210) % (W + 210) - 80; const base = horizon + 10;
            gc.strokeStyle = '#8A5A2B'; gc.lineWidth = 6; gc.beginPath(); gc.moveTo(x, base); gc.quadraticCurveTo(x + 8, base - 50, x + 2, base - 90); gc.stroke();
            gc.fillStyle = '#3FA34D'; for (let a = 0; a < 5; a++) { const an = -Math.PI / 2 + (a - 2) * 0.62; gc.beginPath(); gc.ellipse(x + 2 + Math.cos(an) * 20, base - 92 + Math.sin(an) * 12, 24, 7, an, 0, 7); gc.fill(); }
          }
          // 🚢 컨테이너 (높이가 조금씩 다름) + 옆면에 영어 단어 · 품사
          for (const b of S.boxes) {
            const X = b.x - S.x; if (X > W || X + b.w < 0) continue; const T = b.top;
            roundRect(gc, X, T, b.w, H - T + 6, 5); gc.fillStyle = b.col; gc.fill();
            gc.fillStyle = 'rgba(0,0,0,.14)'; for (let r = X + 10; r < X + b.w - 6; r += 14) gc.fillRect(r, T + 8, 4, H - T);
            gc.fillStyle = 'rgba(255,255,255,.4)'; gc.fillRect(X, T, b.w, 5);
            gc.strokeStyle = 'rgba(0,0,0,.25)'; gc.lineWidth = 2; gc.strokeRect(X + 1, T + 1, b.w - 2, H - T);
            // 단어 판
            const c = POSC[b.sign.p] || '#2B2350';
            gc.font = "400 18px Jua, 'Noto Sans KR', sans-serif"; const tw = Math.max(96, gc.measureText(b.sign.w).width + 24);
            const sx = X + b.w / 2 - tw / 2; const sy = T + 26;
            if (b.w > tw + 20) {
              roundRect(gc, sx, sy, tw, 44, 8); gc.fillStyle = 'rgba(255,255,255,.92)'; gc.fill(); gc.lineWidth = 3; gc.strokeStyle = c; gc.stroke();
              gc.fillStyle = '#2B2350'; gc.textAlign = 'center'; gc.textBaseline = 'middle'; gc.fillText(b.sign.w, X + b.w / 2, sy + 16);
              gc.font = "900 11px 'Noto Sans KR', sans-serif"; gc.fillStyle = c; gc.fillText(`${POSAB[b.sign.p]} ${b.sign.p}`, X + b.w / 2, sy + 34);
            }
          }
          // 결승 깃발 + 초코파이
          if (S.goalWX) {
            const X = S.goalWX - S.x; const T = topAt(S.goalWX) ?? gy;
            if (X < W + 120) {
              gc.fillStyle = '#6B4F2A'; gc.fillRect(X, T - 140, 6, 140);
              gc.fillStyle = '#FF9ECB'; gc.beginPath(); gc.moveTo(X + 6, T - 140); gc.lineTo(X + 60, T - 122); gc.lineTo(X + 6, T - 104); gc.fill();
              if (choco) gc.drawImage(choco, X - 40, T - 110, 80, 48);
              tag(gc, 'GOAL!', X + 30, T - 160, { bg: '#FFD43B' });
            }
          }
          // 물체
          for (const e of S.ents) {
            if (S.pop && S.pop.e === e) continue; // 팝업 중인 음식은 가운데에 그림
            const ex = e.wx - S.x; if (ex < -90 || ex > W + 90) continue;
            const d = ex - PX;
            if ((S.t < 25 || S.hearts <= 2) && !e.done && d > 50 && d < 300 && !['food', 'heart', 'taco', 'kid'].includes(e.kind)) {
              const isBar = e.kind === 'bar';
              tag(gc, isBar ? '⬇ 슬라이드!' : '⬆ 점프!', ex, isBar ? e.y - 40 : e.y - (e.h || 30) - 26, { size: 13, bg: isBar ? '#CFE6FF' : '#FFE59A', pad: 5 });
            }
            if (e.kind === 'food') drawFood(gc, e, ex, e.y, 1);
            else if (e.kind === 'kid') {
              if (e.f) drawFunny(gc, e.f, ex, e.y, S.t);
              else if (e.img) { const ih = 72; const iw = ih * (e.img.width / e.img.height); gc.drawImage(e.img, ex - iw / 2, e.y - ih, iw, ih); }
              tag(gc, e.name, ex, e.y - 82, { size: 12, bg: '#FFE3F0', pad: 6 });
              if (S.t < 60) tag(gc, '⬆ 점프!', ex, e.y - 102, { size: 11, bg: '#FFF4D6', pad: 5 });
            } else if (e.kind === 'snail' || e.kind === 'hedgehog' || e.kind === 'mushroom') drawCute(gc, e.kind, ex, e.y, S.t);
            else if (e.kind === 'cone') {
              gc.fillStyle = '#FF7A1A'; gc.beginPath(); gc.moveTo(ex, e.y - e.h); gc.lineTo(ex + 13, e.y); gc.lineTo(ex - 13, e.y); gc.closePath(); gc.fill();
              gc.fillStyle = '#fff'; gc.fillRect(ex - 7, e.y - 17, 14, 5); gc.fillStyle = '#D9620E'; gc.fillRect(ex - 15, e.y - 5, 30, 5);
            } else if (e.kind === 'crate') {
              roundRect(gc, ex - 16, e.y - 32, 32, 32, 3); gc.fillStyle = '#C98B4F'; gc.fill(); gc.strokeStyle = '#8A5A2B'; gc.lineWidth = 3; gc.strokeRect(ex - 14, e.y - 30, 28, 28);
              gc.beginPath(); gc.moveTo(ex - 13, e.y - 29); gc.lineTo(ex + 13, e.y - 3); gc.moveTo(ex + 13, e.y - 29); gc.lineTo(ex - 13, e.y - 3); gc.stroke();
            } else if (e.kind === 'barrel') {
              roundRect(gc, ex - 14, e.y - 34, 28, 34, 6); gc.fillStyle = '#2E6FD8'; gc.fill(); gc.fillStyle = '#1B4FA8'; gc.fillRect(ex - 14, e.y - 24, 28, 4); gc.fillRect(ex - 14, e.y - 12, 28, 4);
            } else if (e.kind === 'bar') drawSlideObs(gc, { ...e, x: ex }, e.base, S.t);
            else if (e.kind === 'heart') {
              const hy = e.y - 14 + Math.sin(S.t * 6) * 4;
              gc.fillStyle = '#FF6FA8'; gc.beginPath(); gc.moveTo(ex, hy + 10);
              gc.bezierCurveTo(ex - 18, hy - 2, ex - 10, hy - 16, ex, hy - 6); gc.bezierCurveTo(ex + 10, hy - 16, ex + 18, hy - 2, ex, hy + 10); gc.fill();
              gc.strokeStyle = '#fff'; gc.lineWidth = 2; gc.stroke();
            } else if (e.kind === 'taco') {
              const ty = e.y - 8 + Math.sin(S.t * 4) * 3; const pulse = 0.5 + 0.5 * Math.sin(S.t * 8);
              gc.fillStyle = `rgba(255,212,59,${0.3 + 0.35 * pulse})`; gc.beginPath(); gc.arc(ex, ty, 24 + pulse * 6, 0, 7); gc.fill();
              gc.font = "34px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif"; gc.textAlign = 'center'; gc.textBaseline = 'middle'; gc.fillText('🌮', ex, ty);
              tag(gc, '🌮 점프력 UP!', ex, ty - 38, { size: 12, bg: '#FFF4D6' });
            }
          }
          // 🏁 코스 진행 막대 (미션 눈금 · 퀴즈 🧠 · 결승)
          {
            const prog = Math.min(1, S.t / TOTAL);
            const bx = 40; const bw = W - 80; const by = H - 18;
            roundRect(gc, bx - 5, by - 10, bw + 10, 20, 10); gc.fillStyle = 'rgba(43,35,80,.6)'; gc.fill();
            const pg = gc.createLinearGradient(bx, 0, bx + bw, 0); pg.addColorStop(0, '#8FE08A'); pg.addColorStop(0.7, '#FFD43B'); pg.addColorStop(1, '#FF6F6F');
            roundRect(gc, bx, by - 6, Math.max(12, bw * prog), 12, 6); gc.fillStyle = pg; gc.fill();
            for (let k = 1; k < missions.length; k++) { const x = bx + bw * (k / missions.length); gc.fillStyle = k <= S.mission ? '#fff' : 'rgba(255,255,255,.55)'; gc.fillRect(x - 1, by - 7, 2, 14); }
            gc.textAlign = 'center'; gc.textBaseline = 'middle';
            gc.font = "14px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif";
            QUIZ_AT.forEach((q) => gc.fillText('🧠', bx + bw * (q / TOTAL), by - 16));
            gc.fillText('🏁', bx + bw + 2, by - 16);
            gc.fillStyle = '#fff'; gc.strokeStyle = '#E0453A'; gc.lineWidth = 3; gc.beginPath(); gc.arc(bx + bw * prog, by, 8, 0, 7); gc.fill(); gc.stroke();
          }
          // Ted 선생님 빼꼼
          if (peek.on && ted) {
            const up = Math.min(1, peek.on * 2, (2.6 - peek.on) * 3);
            const ih = 70; const iw = ih * (ted.width / ted.height);
            const base = gy - 70;
            gc.save(); gc.beginPath(); gc.rect(peek.x - 60, base - 120, 120, 120); gc.clip();
            gc.drawImage(ted, peek.x - iw / 2, base - ih * 0.55 * up, iw, ih); gc.restore();
            if (up > 0.8) tag(gc, peek.say, peek.x + 34, base - ih * 0.55 - 6, { size: 13, bg: '#FFF4D6', pad: 6 });
          }
          // 플레이어 (DOM 캐릭터를 캔버스 좌표에 맞춘다)
          {
            const sc = ctx.scale || 1;
            const PW = form === 'ted' ? 64 : 52;
            const FOOT = form === 'ted' ? PW * 146 / 105 * (141 - 2.6) / 146 : PW * 82 / 64;
            const sliding = S.slide > 0 && !S.air;
            const want = sliding ? 'slide' : form === 'ted' ? (S.air ? 'tj' : 'tr') : (S.air ? 'jump' : 'run');
            if (!P.classList.contains(want)) { P.classList.remove('run', 'jump', 'idle', 'tr', 'tj', 'ti', 'slide'); P.classList.add(want); }
            const squash = sliding ? ' translateX(14px) rotate(-68deg)' : '';
            if (sliding && Math.random() < 0.5) ctx.burst(PX + 18, S.feet - 2, 2, ['#E8C89A', '#fff']);
            P.style.width = `${PW * sc}px`; P.style.transformOrigin = '50% 100%';
            P.style.transform = `translate(${(PX - PW / 2) * sc}px,${(S.feet - FOOT) * sc}px)${squash}`;
            P.style.opacity = S.inv > 0 && Math.floor(S.inv * 12) % 2 ? 0.35 : 1;
            const fl = topAt(S.x + PX);
            if (fl !== null) { gc.fillStyle = 'rgba(43,35,80,.22)'; gc.beginPath(); gc.ellipse(PX, fl + 3, Math.max(8, 22 - (fl - S.feet) * 0.08), 5, 0, 0, 7); gc.fill(); }
          }
          // 🍽️ 음식 팝업: 화면 가운데에 크게 → 끝나면 제자리로 날아감
          if (S.pop) {
            const { e, t, dur, first } = S.pop;
            const back = clamp((t - dur) / 0.45, 0, 1); const ease = back * back * (3 - 2 * back);
            const inA = clamp(t / 0.2, 0, 1);
            gc.fillStyle = `rgba(43,35,80,${0.45 * (1 - ease) * inA})`; gc.fillRect(0, 0, W, H);
            const cx = W / 2; const cy = H * 0.42; const ex = e.wx - S.x;
            const x = cx + (ex - cx) * ease; const y = cy + (e.y - e.h / 2 - cy) * ease;
            const s = (0.6 + 0.4 * inA) * (2.4 - 1.4 * ease);
            const fit = (txt, px, wt, fam, maxW) => { let f = px; do { gc.font = `${wt} ${f}px ${fam}`; f--; } while (gc.measureText(txt).width > maxW && f > 10); };
            if (ease < 0.6) {
              const m = missions[S.mission];
              gc.globalAlpha = 1 - ease / 0.6;
              roundRect(gc, 18, cy - 160, W - 36, 320, 26); gc.fillStyle = '#FFFBF0'; gc.fill(); gc.lineWidth = 5; gc.strokeStyle = '#F2B84B'; gc.stroke();
              gc.textAlign = 'center'; gc.textBaseline = 'middle';
              fit(`미션: ${m.title.replace(/<[^>]+>/g, '')}`, 15, 900, "'Noto Sans KR', sans-serif", W - 70); gc.fillStyle = '#D9822B';
              gc.fillText(`미션: ${m.title.replace(/<[^>]+>/g, '')}`, cx, cy - 136);
              const ask = first ? '⭕ 맞게 꾸몄으면 먹고 · ❌ 틀렸으면 피해요' : '먹을까? 피할까?';
              fit(ask, first ? 17 : 22, 400, "Jua, 'Noto Sans KR', sans-serif", W - 70); gc.fillStyle = '#2B2350';
              gc.fillText(ask, cx, cy + 108);
              if (first) { fit('음식이 나오면 잠깐 멈춰요 · 잘 읽어 보세요!', 13, 700, "'Noto Sans KR', sans-serif", W - 70); gc.fillStyle = '#7A6F8A'; gc.fillText('음식이 나오면 잠깐 멈춰요 · 잘 읽어 보세요!', cx, cy - 114); }
              const left = clamp(1 - t / dur, 0, 1);
              roundRect(gc, 60, cy + 134, W - 120, 8, 4); gc.fillStyle = '#EDE6F7'; gc.fill();
              roundRect(gc, 60, cy + 134, (W - 120) * left, 8, 4); gc.fillStyle = '#F2B84B'; gc.fill();
              gc.globalAlpha = 1;
            }
            drawFood(gc, e, x, y + e.h / 2 + 24 * (1 - ease), s, true, W - 60);
          }
        },
      };
    },
  });
}

/** 음식: 그림 + 이름표 (s = 크기 배율) */
function drawFood(g, e, x, y, s = 1, big = false, maxW = 360) {
  g.save(); g.translate(x, y - e.h / 2); g.scale(s, s);
  g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(0, 0, 22, 0, 7); g.fill();
  g.font = "30px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(e.icon, 0, 2);
  g.restore();
  if (!e.label) return;
  let size = big ? Math.min(30, Math.round(13 * s)) : 18;
  if (big) { do { g.font = `400 ${size}px Jua, 'Noto Sans KR', sans-serif`; size--; } while (g.measureText(e.label).width + 24 > maxW && size > 14); size++; }
  tag(g, e.label, x, y - e.h / 2 - 22 * s - (big ? 8 + size * 0.7 : 14), { size, bg: '#FFFBF0', pad: big ? 10 : 7 });
}

/** 익살 방해 캐릭터 (간단한 그림) — 발 위치 (x, y) */
function drawFunny(g, f, x, y, t) {
  const ink = '#2B2350';
  g.lineWidth = 2.5; g.strokeStyle = ink; g.lineJoin = 'round'; g.lineCap = 'round';
  const bob = Math.sin(t * 8) * 2;
  if (f === 'oldman') {
    // 늙크크: 빗어 넘긴 머리 · 콧수염 · 비닐봉지
    g.fillStyle = '#5A5F6B'; g.fillRect(x - 9, y - 22, 7, 22); g.fillRect(x + 2, y - 22, 7, 22);
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - 15, y - 50, 30, 30, 6); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(x + 20, y - 28 + bob, 7, 9, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#F2C9A0'; g.beginPath(); g.arc(x, y - 62 + bob, 13, 0, 7); g.fill(); g.stroke();
    g.strokeStyle = '#3A332E'; g.beginPath(); g.moveTo(x - 9, y - 70 + bob); g.quadraticCurveTo(x, y - 78 + bob, x + 10, y - 70 + bob); g.stroke();
    g.lineWidth = 3.5; g.beginPath(); g.moveTo(x - 6, y - 56 + bob); g.lineTo(x + 6, y - 56 + bob); g.stroke();
    g.fillStyle = ink; g.beginPath(); g.arc(x - 4, y - 63 + bob, 1.6, 0, 7); g.arc(x + 4, y - 63 + bob, 1.6, 0, 7); g.fill();
  } else if (f === 'teen') {
    // 영크크: 거꾸로 쓴 모자 · 후드 · 가방 메고 전력 질주
    g.fillStyle = '#2E4A78'; g.fillRect(x - 9, y - 24, 7, 24 + bob); g.fillRect(x + 2, y - 24, 7, 24 - bob);
    g.fillStyle = '#28A064'; g.beginPath(); g.roundRect(x - 14, y - 52, 28, 30, 7); g.fill(); g.stroke();
    g.fillStyle = '#F2A01E'; g.fillRect(x + 12, y - 50, 8, 18); g.strokeRect(x + 12, y - 50, 8, 18);
    g.fillStyle = '#FFE0C2'; g.beginPath(); g.arc(x, y - 63, 12, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#E0453A'; g.beginPath(); g.arc(x, y - 66, 12, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(x + 8, y - 68); g.lineTo(x + 20, y - 66); g.lineTo(x + 8, y - 63); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = ink; g.beginPath(); g.arc(x - 4, y - 61, 1.6, 0, 7); g.arc(x + 4, y - 61, 1.6, 0, 7); g.fill();
  } else if (f === 'hwmon') {
    // 숙제 더미: 공책 더미에 눈과 입
    ['#FFFBF0', '#E2F4FF', '#FFE3F0', '#FFF4D6'].forEach((c, k) => { g.fillStyle = c; g.beginPath(); g.roundRect(x - 22 + (k % 2) * 3, y - 16 - k * 15 + (k === 3 ? bob : 0), 44, 15, 3); g.fill(); g.stroke(); });
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 9, y - 58 + bob, 7, 0, 7); g.arc(x + 9, y - 58 + bob, 7, 0, 7); g.fill(); g.stroke();
    g.fillStyle = ink; g.beginPath(); g.arc(x - 8, y - 57 + bob, 3, 0, 7); g.arc(x + 10, y - 57 + bob, 3, 0, 7); g.fill();
    g.fillStyle = '#E0453A'; g.font = "900 10px 'Noto Sans KR', sans-serif"; g.textAlign = 'center'; g.fillText('HOMEWORK', x, y - 22);
    g.strokeStyle = ink; g.beginPath(); for (let k = 0; k < 5; k++) { g.lineTo(x - 12 + k * 6, y - 42 + (k % 2) * 5); } g.stroke();
  } else if (f === 'panda') {
    // 졸린 판다: 서서 꾸벅꾸벅
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, y - 26, 20, 24, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = ink; g.beginPath(); g.ellipse(x - 12, y - 4, 7, 5, 0, 0, 7); g.ellipse(x + 12, y - 4, 7, 5, 0, 0, 7); g.fill();
    const nod = Math.sin(t * 2) * 0.2;
    g.save(); g.translate(x, y - 58); g.rotate(nod);
    g.fillStyle = ink; g.beginPath(); g.arc(-12, -12, 6, 0, 7); g.arc(12, -12, 6, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 16, 0, 7); g.fill(); g.stroke();
    g.fillStyle = ink; g.beginPath(); g.ellipse(-6, 0, 5, 4, -0.4, 0, 7); g.ellipse(6, 0, 5, 4, 0.4, 0, 7); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-8, 0); g.lineTo(-4, 1); g.moveTo(4, 1); g.lineTo(8, 0); g.stroke();
    g.restore();
    g.fillStyle = '#6B5F8A'; g.font = "400 14px Jua, sans-serif"; g.textAlign = 'center'; g.fillText('z z z', x + 20, y - 82 - Math.sin(t * 3) * 4);
  } else if (f === 'pigeon') {
    // 비둘기 떼: 땅바닥을 콕콕
    [-16, 2, 18].forEach((dx, k) => {
      const pk = Math.sin(t * 10 + k * 2) > 0.3 ? 4 : 0;
      g.fillStyle = '#9AA6B6'; g.beginPath(); g.ellipse(x + dx, y - 10, 11, 8, 0, 0, 7); g.fill(); g.stroke();
      g.fillStyle = '#7D8899'; g.beginPath(); g.arc(x + dx + 8, y - 18 + pk, 6, 0, 7); g.fill(); g.stroke();
      g.fillStyle = '#F2A01E'; g.beginPath(); g.moveTo(x + dx + 13, y - 18 + pk); g.lineTo(x + dx + 18, y - 16 + pk); g.lineTo(x + dx + 13, y - 15 + pk); g.fill();
      g.fillStyle = ink; g.beginPath(); g.arc(x + dx + 9, y - 19 + pk, 1.3, 0, 7); g.fill();
    });
  }
  g.lineCap = 'butt';
}

/** 귀여운 땅 장애물 (점프로 넘기): 달팽이 · 고슴도치 · 버섯 */
function drawCute(g, k, x, gy, t) {
  const ink = '#2B2350'; g.lineWidth = 2.2; g.strokeStyle = ink; g.lineJoin = 'round';
  if (k === 'snail') {
    g.fillStyle = '#FFD9A0'; g.beginPath(); g.ellipse(x, gy - 5, 18, 6, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#E4801A'; g.beginPath(); g.arc(x - 2, gy - 17, 13, 0, 7); g.fill(); g.stroke();
    g.strokeStyle = '#FFD43B'; g.lineWidth = 2; g.beginPath(); for (let a = 0; a < 9; a += 0.3) { const r = 10 - a; g.lineTo(x - 2 + Math.cos(a) * r, gy - 17 + Math.sin(a) * r); } g.stroke();
    g.strokeStyle = ink; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + 14, gy - 8); g.lineTo(x + 17, gy - 20 + Math.sin(t * 5)); g.moveTo(x + 11, gy - 8); g.lineTo(x + 11, gy - 21); g.stroke();
    g.fillStyle = ink; g.beginPath(); g.arc(x + 17, gy - 21 + Math.sin(t * 5), 1.8, 0, 7); g.arc(x + 11, gy - 22, 1.8, 0, 7); g.fill();
  } else if (k === 'hedgehog') {
    g.fillStyle = '#8A5A35'; g.beginPath(); for (let a = Math.PI; a <= Math.PI * 2.01; a += 0.32) { const r = a % 0.64 < 0.32 ? 20 : 14; g.lineTo(x - 2 + Math.cos(a) * r, gy - 2 + Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#F2C9A0'; g.beginPath(); g.ellipse(x + 13, gy - 8, 8, 7, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = ink; g.beginPath(); g.arc(x + 15, gy - 10, 1.6, 0, 7); g.arc(x + 21, gy - 8, 2, 0, 7); g.fill();
  } else {
    g.fillStyle = '#FFF4E0'; g.fillRect(x - 6, gy - 16, 12, 16); g.strokeRect(x - 6, gy - 16, 12, 16);
    g.fillStyle = '#E0453A'; g.beginPath(); g.arc(x, gy - 16, 16, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#fff'; [[-7, -22], [5, -25], [9, -18]].forEach(([dx, dy]) => { g.beginPath(); g.arc(x + dx, gy + dy, 3, 0, 7); g.fill(); });
    g.fillStyle = ink; g.beginPath(); g.arc(x - 2, gy - 8, 1.3, 0, 7); g.arc(x + 2, gy - 8, 1.3, 0, 7); g.fill();
  }
}
/** 머리 높이 장애물 (슬라이드로 통과): 빨래줄 · 나뭇가지 · 새 · 풍선 · 막대 */
function drawSlideObs(g, e, gy, t) {
  const ink = '#2B2350'; const x = e.x; const y = e.y - e.h; g.lineWidth = 2.2; g.strokeStyle = ink;
  const label = () => tag(g, e.long ? '⬇ 꾹 길게!' : '⬇ 슬라이드', x, y - 14, { size: 11, bg: '#fff' });
  if (e.look === 'tunnel') { // 🚇 긴 터널: 기둥 여러 개 + 긴 지붕 (꾹 눌러 길게 슬라이드)
    const L = x - e.w / 2; g.fillStyle = '#8E6CF0'; g.beginPath(); g.roundRect(L, y - 8, e.w, e.h + 8, 8); g.fill(); g.stroke();
    g.fillStyle = '#FFD43B'; for (let k = 14; k < e.w - 10; k += 34) { g.beginPath(); g.arc(L + k, y + 4, 4, 0, 7); g.fill(); }
    g.fillStyle = '#6B4FC8'; for (let k = 0; k <= e.w; k += Math.max(60, e.w / 4)) { g.fillRect(Math.min(L + k, L + e.w - 8), y + e.h, 8, gy - y - e.h); }
    label(); return;
  }
  if (e.look === 'branch') {
    g.fillStyle = '#8A5A35'; g.fillRect(x - e.w / 2 - 20, y + 4, e.w + 20, 9); g.strokeRect(x - e.w / 2 - 20, y + 4, e.w + 20, 9);
    g.fillStyle = '#5FB85A'; [-24, -4, 16, 30].forEach((dx, k) => { g.beginPath(); g.ellipse(x + dx, y + 4 + (k % 2) * 4, 12, 7, 0.3, 0, 7); g.fill(); g.stroke(); });
  } else if (e.look === 'bird') {
    const fy = y + 8 + Math.sin(t * 8) * 3; const flap = Math.sin(t * 16) * 8;
    g.fillStyle = '#8FD8FF'; g.beginPath(); g.ellipse(x, fy, 16, 11, 0, 0, 7); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(x - 2, fy - 4); g.quadraticCurveTo(x - 10, fy - 16 - flap, x - 18, fy - 6); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#FFA94D'; g.beginPath(); g.moveTo(x - 16, fy); g.lineTo(x - 24, fy + 2); g.lineTo(x - 16, fy + 4); g.fill();
    g.fillStyle = ink; g.beginPath(); g.arc(x - 9, fy - 3, 1.8, 0, 7); g.fill();
  } else if (e.look === 'balloons') {
    [['#FF6FA8', -16], ['#FFD43B', 0], ['#8FD8FF', 16]].forEach(([c, dx], k) => { const by = y + 4 + Math.sin(t * 3 + k) * 3; g.strokeStyle = '#9A90B5'; g.beginPath(); g.moveTo(x + dx, by + 12); g.lineTo(x, y + 40); g.stroke(); g.fillStyle = c; g.strokeStyle = ink; g.beginPath(); g.ellipse(x + dx, by, 10, 12, 0, 0, 7); g.fill(); g.stroke(); });
  } else if (e.look === 'laundry') {
    g.strokeStyle = '#6B5F8A'; g.beginPath(); g.moveTo(x - e.w / 2, y); g.quadraticCurveTo(x, y + 8, x + e.w / 2, y); g.stroke();
    g.fillStyle = '#B07A4F'; g.fillRect(x - e.w / 2 - 3, y - 4, 6, gy - y + 4); g.fillRect(x + e.w / 2 - 3, y - 4, 6, gy - y + 4);
    [['#FF9ECB', -22], ['#8FE08A', 0], ['#FFD43B', 20]].forEach(([c, dx]) => { g.fillStyle = c; g.strokeStyle = ink; g.beginPath(); g.roundRect(x + dx - 8, y + 3, 16, 18, 3); g.fill(); g.stroke(); });
  } else {
    g.fillStyle = '#B07A4F'; g.fillRect(x - e.w / 2, y, 6, gy - y); g.fillRect(x + e.w / 2 - 6, y, 6, gy - y);
    g.beginPath(); g.roundRect(x - e.w / 2, y, e.w, e.h, 6); g.fillStyle = '#FF9ECB'; g.fill(); g.stroke();
  }
  label();
}
