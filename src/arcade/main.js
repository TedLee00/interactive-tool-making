// 🕹️ 품사 아케이드 — 시작 · 주소(#게임id) 따라 열기
import '../styles/base.css';
import './arcade.css';
import '../rank/rank.css';
import './common/music.js';
import { unlockAudio, syncMute, bgm } from '../fx/fx.js';
import { setPlayer } from '../rank/rank.js';
import { renderHub } from './hub/hub.js';
import { openProfile } from './common/picker.js';
import { getProfile, isReady } from './common/profile.js';
import { showResult } from './common/result.js';
import { toast } from './common/toast.js';

/** 만들어진 게임 (게임마다 따로 내려받는다) — 게임이 완성될 때마다 여기에 한 줄씩 */
const GAMES = {
  bridge: () => import('./bridge/index.js'),
  merge: () => import('./merge/index.js'),
  tower: () => import('./tower/index.js'),
  kitchen: () => import('./kitchen/index.js'),
  imposter: () => import('./imposter/index.js'),
  deck: () => import('./deck/index.js'),
};
const ready = (id) => !!GAMES[id];

const root = document.getElementById('app');
document.addEventListener('pointerdown', () => { unlockAudio(); syncMute(); }, { once: true });

async function playGame(id) {
  if (!ready(id)) { location.hash = ''; return; }
  const mod = await GAMES[id]();
  const p = getProfile();
  root.innerHTML = '';
  const res = await mod.play({ root, profile: p });
  location.hash = '';
  if (res === 'again') return playGame(id);
  return showHub();
}

function showHub() { renderHub(root, { onPlay: (id) => { location.hash = id; }, ready }); }

/** 🖼️ 시안 미리보기 (기록 안 함): arcade.html#preview-result */
async function previewResult() {
  showHub();
  const wrongs = [
    { q: 'It was a <u>hard</u> question.', mine: '부사', answer: '형용사', x: '명사 question을 꾸밈 → ( 형용사 ) · 자리가 품사를 정한다!', options: ['명사', '동사', '형용사', '부사'] },
    { q: '[after school] — 품사와 단위는?', mine: '형용사구', answer: '부사구', x: '동사를 꾸미니까 < 부사구 >. 주어 + 동사가 없으니 구!' },
    { q: 'I can\'t believe <u>what she said</u>.', mine: '부사절', answer: '명사절', x: 'believe의 목적어 자리 + 주어 she · 동사 said → <b>명사절</b>', options: ['명사절', '부사절', '명사구', '형용사구'] },
  ];
  setTimeout(() => toast({ title: '정답: ( 형용사 )', body: '명사 question을 꾸밈 → 자리가 품사를 정한다!', kind: 'no', ms: 2600 }), 300);
  await new Promise((r) => setTimeout(r, 900));
  await showResult({ game: 'bridge', level: getProfile().level || 2, score: 2480, correct: 17, total: 20, bestCombo: 9, wrongs, headline: '반대편 섬 도착!', lines: ['⏱ 기록 1분 52초 · ❤ 남은 하트 2개'], noRank: true });
  location.hash = '';
}

async function route() {
  const h = location.hash.replace('#', '');
  if (h === 'preview-result') return previewResult();
  if (h && ready(h)) return playGame(h);
  return showHub();
}

(async () => {
  syncMute();
  let p = getProfile();
  if (!isReady(p)) { root.innerHTML = '<div class="arc-hub"></div>'; bgm('arcHub'); p = await openProfile({ first: true }); }
  setPlayer(p.name);
  window.addEventListener('hashchange', route);
  route();
})();
