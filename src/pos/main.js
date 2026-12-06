// 🔤 영문법 기초 · 언어의 이해 고 — 품사 · 5품사 청크독해 (엔진: ./app.js)
import data from '../../data/pos-hs.json';
import { startPosApp } from './app.js';

startPosApp({
  id: 'poshs', demo: 'ted4086', data, tab: '언어의이해고_품사',
  hero: { kick: '백년지대계 · 영문법 기초 · 언어의 이해 고', h1: '품사 <b>·</b> 5품사<br>청크독해', sub: '8품사 → 5품사(구·절) → 청크 나누기 · 청크 영작' },
});
