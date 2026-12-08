// 🕹️ 게임별 데이터 모양 맞추기 + 형식 검사
// 원장님이 쓴 항목(own)과 기존 문제 은행 항목을 게임이 쓰는 한 가지 모양으로 바꾼다.
// 잘못 쓴 항목은 이유와 함께 problems 에 모인다 (npm run validate 가 보여 줌).
import {
  POS5, CODE2POS, readChunks, splitLabel, toPos5, underlined, bracketToU, collect, adaptOrder,
} from './bank.js';

const hasHangul = (s) => /[가-힣]/.test(s || '');
const need = (it, key, msg) => { if (it[key] === undefined || it[key] === null || it[key] === '') throw new Error(msg || `"${key}" 칸이 비어 있음`); };
const posName = (p, where = 'pos') => {
  if (!POS5.includes(p)) throw new Error(`${where} 값 "${p}"는 품사 이름이 아님 (명사 · 동사 · 형용사 · 부사 · 접속사 중 하나)`);
  return p;
};

/* ---------------- ① 품사 징검다리 ---------------- */
function bridgeItem(it, kind) {
  if (kind === 'own') {
    posName(it.pos);
    if (it.s) {
      const w = underlined(it.s);
      if (!w) throw new Error('s(문장)에 <u>밑줄 단어</u>가 없음');
      return { text: w, s: it.s, pos: it.pos, hint: it.ko || '', icon: it.icon || '', x: it.x || '' };
    }
    if (!it.en && !it.ko) throw new Error('en(영어 단어) 또는 ko(한글 단어)가 있어야 함');
    return { text: it.en || it.ko, hint: it.en ? it.ko || '' : '', icon: it.icon || '', pos: it.pos, x: it.x || '' };
  }
  if (kind === 'q01' || kind === 'q02') {
    if (!POS5.includes(it.answer) || (kind === 'q02' && it.answer === '접속사')) return null; // 대명사 · 전치사 · 감탄사는 징검다리에서 안 씀
    // 예문(context)이 있으면 꼭 함께: 같은 단어도 자리에 따라 품사가 바뀌므로 (run: 동사/명사)
    const ctx = String(it.context || '').replace(/\*\*(.+?)\*\*/g, '<u>$1</u>');
    return { text: it.word, s: underlined(ctx) ? ctx : undefined, hint: '', pos: it.answer, x: it.explain || '' };
  }
  if (kind === 'word') return POS5.includes(it.pos) ? { text: it.en, hint: it.ko || '', pos: it.pos, x: '' } : null;
  if (kind === 'pick') {
    const pos = it.o?.[it.a];
    const w = underlined(it.s);
    return POS5.includes(pos) && w ? { text: w, s: it.s, pos, hint: '', x: it.x || '' } : null;
  }
  return null;
}

/* ---------------- ② 청크 머지 ---------------- */
function mergeItem(it, kind) {
  let chunks; let lang; let ko = ''; let groups = [];
  if (kind === 'own') {
    need(it, 's', 's(청크 표기)가 비어 있음 — 예: "N:the pretty girl | V:smiled"');
    chunks = readChunks(it.s);
    lang = it.lang || (hasHangul(it.s) ? 'ko' : 'en');
    if (!['en', 'ko'].includes(lang)) throw new Error('lang 은 "en" 또는 "ko"');
    ko = it.ko || '';
    groups = (it.groups || []).map((g) => {
      if (!Array.isArray(g) || g.length < 3) throw new Error('groups 한 칸은 [시작 번호, 끝 번호, "이름"] 모양');
      const [a, b, label] = g;
      if (!(Number.isInteger(a) && Number.isInteger(b) && a >= 0 && b > a && b < chunks.length)) throw new Error(`groups [${a}, ${b}] 번호가 청크 범위(0~${chunks.length - 1})를 벗어남`);
      if (!splitLabel(label)) throw new Error(`groups 이름 "${label}"이 품사 이름이 아님 (예: 명사구)`);
      return { from: a, to: b, label };
    });
  } else if (kind === 'q09') { chunks = readChunks(it.en); lang = 'en'; }
  else if (kind === 'q08') { chunks = readChunks(it.ko); lang = 'ko'; }
  else if (kind === 'q11') { chunks = readChunks(it.en); lang = 'en'; ko = it.ko; }
  else if (kind === 'split') { chunks = readChunks(it.ch); lang = 'en'; ko = String(it.ko || '').replace(/\s*\/\s*/g, ' '); }
  else return null;
  if (chunks.length < 2) throw new Error('청크가 2개 이상이어야 함');
  return { lang, chunks, groups, ko, end: it.end || '.', x: it.x || it.explain || '' };
}

/* ---------------- ③ 품사 타워 디펜스 ---------------- */
/** 타워용 품사: 대명사 → 명사, 전치사 · 감탄사는 빼기 (원장님 결정 2026-12) */
function towerPos(label) {
  const sl = splitLabel(label);
  if (sl) return sl.pos;
  return toPos5(label);
}
function towerItem(it, kind) {
  if (kind === 'own') {
    const forms = [it, ...(it.morph || [])].map((f, k) => {
      const where = k ? `morph ${k}번째` : '';
      if (!f.s && !f.word) throw new Error(`${where} s(문장) 또는 word(단어)가 있어야 함`.trim());
      if (f.s && !underlined(f.s)) throw new Error(`${where} s 문장에 <u>밑줄 단어</u>가 없음`.trim());
      const pos = towerPos(f.pos);
      if (!pos) throw new Error(`${where} pos 값 "${f.pos}" — 타워는 명사 · 동사 · 형용사 · 부사 · 접속사만 (대명사는 명사로)`.trim());
      return { s: f.s ? bracketToU(f.s) : '', pos, x: f.x || '' };
    });
    return { word: it.word || underlined(forms[0].s), forms, hint: it.ko || '' };
  }
  if (kind === 'pick') {
    const pos = towerPos(it.o?.[it.a]);
    const w = underlined(it.s);
    return pos && w ? { word: w, forms: [{ s: it.s, pos, x: it.x || '' }], hint: '' } : null;
  }
  if (kind === 'q01' || kind === 'q02') {
    const pos = towerPos(it.answer);
    const ctx = String(it.context || '').replace(/\*\*(.+?)\*\*/g, '<u>$1</u>'); // 예문이 있으면 함께 (자리가 품사를 정한다)
    return pos ? { word: it.word, forms: [{ s: underlined(ctx) ? ctx : '', pos, x: it.explain || '' }], hint: '' } : null;
  }
  if (kind === 'q06') {
    const pos = towerPos(it.answer);
    return pos ? { word: it.chunk, forms: [{ s: '', pos, x: it.explain || '' }], hint: '', label: it.answer } : null;
  }
  if (kind === 'q07') {
    const pos = towerPos(it.answer);
    const s = bracketToU(it.sentence);
    return pos ? { word: underlined(s), forms: [{ s, pos, x: it.explain || '' }], hint: '', label: it.answer } : null;
  }
  return null;
}
/** 같은 단어(밑줄)끼리 묶어 변신 몬스터 만들기: hard(부사) ↔ hard(형용사) */
export function groupMorphs(items) {
  const by = new Map();
  const out = [];
  items.forEach((m) => {
    const k = String(m.word).toLowerCase();
    if (!m.forms[0].s) { out.push(m); return; }
    if (!by.has(k)) { const g = { ...m, forms: [...m.forms] }; by.set(k, g); out.push(g); return; }
    const g = by.get(k);
    m.forms.forEach((f) => { if (!g.forms.some((x) => x.s === f.s)) g.forms.push(f); });
  });
  return out;
}

/* ---------------- ④ 청크 키친 · ⑥ 청크 배틀 덱 (문장 순서) ---------------- */
function orderItem(it, kind) {
  if (!['own', 'q11', 'q12', 'compose', 'split'].includes(kind)) return null;
  const o = adaptOrder(it, kind);
  if (o && o.chunks.length < 2) throw new Error('청크가 2개 이상이어야 함');
  return o;
}

/* ---------------- ⑤ 청크 임포스터 ---------------- */
function imposterErrors(chunks, err) {
  const list = Array.isArray(err) ? err : [err];
  if (!list.length || !list[0]) throw new Error('error(어디를 틀리게 보여 줄지)가 없음');
  return list.map((e, k) => {
    const where = list.length > 1 ? `error ${k + 1}번째` : 'error';
    const c = chunks[e.chunk];
    if (!c) throw new Error(`${where}.chunk 번호 ${e.chunk}가 청크 범위(0~${chunks.length - 1})를 벗어남`);
    if (e.kind === 'label') {
      if (!CODE2POS[e.shown]) throw new Error(`${where}.shown 은 N · V · A · D · C 중 하나`);
      if (e.shown === c.pos) throw new Error(`${where}.shown 이 바른 품사와 같음 (틀린 품사를 적어야 함)`);
      return { kind: 'label', chunk: e.chunk, shown: e.shown };
    }
    if (e.kind === 'split') {
      if (!(e.after >= 1 && e.after < c.words.length)) throw new Error(`${where}.after 는 1 ~ ${c.words.length - 1} (청크 "${c.text}" 안에서 몇 번째 단어 뒤를 자를지)`);
      if (!Array.isArray(e.shown) || e.shown.length !== 2 || !e.shown.every((x) => CODE2POS[x])) throw new Error(`${where}.shown 은 잘린 두 조각의 품사 ["A","N"] 모양`);
      return { kind: 'split', chunk: e.chunk, after: e.after, shown: e.shown };
    }
    throw new Error(`${where}.kind 는 "label"(품사 오류) 또는 "split"(경계 오류)`);
  });
}
function imposterItem(it, kind) {
  if (kind === 'own' || kind === 'q10') {
    need(it, 'en', 'en(바른 청크 분석)이 비어 있음');
    const chunks = readChunks(it.en);
    const errors = imposterErrors(chunks, it.error);
    const chunkSet = new Set(errors.map((e) => e.chunk));
    if (chunkSet.size !== errors.length) throw new Error('같은 청크에 오류를 두 번 적음');
    return { type: 'crew', chunks, errors, end: it.end || '.', ko: it.ko || '', x: it.explain || it.x || '' };
  }
  if (kind === 'grid') {
    const r0 = it.rows?.[0]; const r1 = it.rows?.[1];
    if (!r0 || !Array.isArray(it.a)) return null;
    const pos = r0[it.a[0]];
    const unit = r1 ? r1[it.a[1]] : '단어';
    if (!POS5.includes(pos)) return null;
    const label = pos === '동사' || pos === '접속사' || unit === '단어' ? pos : `${pos}${unit}`;
    return { type: 'badge', s: it.s, label, x: it.x || '' };
  }
  return null;
}

/* ---------------- 게임 목록 (데이터 파일 · 항목 칸 이름 · 바꾸는 함수 · 설정 칸) ---------------- */
const num = (min, max) => (v) => (typeof v === 'number' && v >= min && v <= max ? null : `${min}~${max} 사이 숫자`);
/** 난이도별 [처음 초, 마지막 초] — { "1": [6, 3], "2": [5, 2.5], "3": [8, 4.5] } */
const secPairs = (v) => (v && typeof v === 'object' && Object.entries(v).every(([k, p]) => ['1', '2', '3'].includes(k) && Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && n >= 1 && n <= 30))
  ? null : '{ "1": [처음 초, 마지막 초], "2": […], "3": […] } 모양 (1~30초)');
const posList = (v) => (Array.isArray(v) && v.length && v.every((p) => POS5.includes(p)) ? null : '품사 이름 목록 (예: ["명사","동사"])');

export const GAMES = {
  bridge: { lists: { words: bridgeItem }, settings: { rows: num(6, 99), changeEvery: num(1, 20), hearts: num(1, 9), rowSeconds: secPairs, missions: posList, missionsHigh: posList } },
  merge: { lists: { sentences: mergeItem }, settings: { seconds: num(30, 600), maxWords: num(2, 12) } },
  tower: { lists: { monsters: towerItem }, settings: { waves: num(1, 30), castleHearts: num(1, 50), towers: posList } },
  kitchen: { lists: { orders: orderItem }, settings: { seconds: num(30, 600) } },
  imposter: { lists: { rounds: imposterItem }, settings: { roundsPerGame: num(1, 30) } },
  deck: { lists: { spells: orderItem }, settings: { floors: num(1, 9) } },
};

function checkEnemies(list, problems, file) {
  const SKILLS = ['', 'shuffleHand', 'bindMods', 'stealVerb', 'none'];
  (list || []).forEach((e, i) => {
    const at = `${file} · enemies ${i + 1}번째`;
    if (!e.id) problems.push(`${at}: id 없음`);
    if (!e.name) problems.push(`${at}: name(이름) 없음`);
    if (!(e.hp > 0)) problems.push(`${at}: hp(체력)는 1 이상 숫자`);
    if (e.skill !== undefined && !SKILLS.includes(e.skill)) problems.push(`${at}: skill 은 ${SKILLS.filter(Boolean).join(' · ')} 중 하나`);
  });
}
function checkEvents(list, problems, file) {
  (list || []).forEach((e, i) => {
    const at = `${file} · events ${i + 1}번째`;
    if (!e.q) problems.push(`${at}: q(OX 문제) 없음`);
    if (typeof e.a !== 'boolean') problems.push(`${at}: a 는 true(O) 또는 false(X)`);
  });
}

/**
 * 게임 데이터 하나 읽기 → { lists:{words:[…]}, problems:[…] }
 * @param {string} id 게임 id
 * @param {object} json data/arcade/<id>.json
 * @param {(name)=>any} getBank
 */
export function loadGameData(id, json, getBank) {
  const G = GAMES[id];
  if (!G) throw new Error(`모르는 게임: ${id}`);
  const file = `data/arcade/${id}.json`;
  const problems = [];
  const lists = {};
  Object.entries(G.lists).forEach(([key, fn]) => {
    const r = collect(json, key, fn, getBank, file);
    lists[key] = id === 'tower' ? groupMorphs(r.items) : r.items;
    problems.push(...r.problems);
    if (!lists[key].length) problems.push(`${file}: "${key}"에 쓸 항목이 하나도 없음 (직접 쓰거나 from 으로 연결하세요)`);
  });
  Object.entries(G.settings).forEach(([k, check]) => {
    if (json[k] === undefined) return;
    const msg = check(json[k]);
    if (msg) problems.push(`${file} · ${k}: ${msg}`);
  });
  if (id === 'deck') { checkEnemies(json.enemies, problems, file); checkEvents(json.events, problems, file); lists.enemies = json.enemies || []; lists.events = json.events || []; }
  if (json.from !== undefined && !Array.isArray(json.from)) problems.push(`${file} · from: [ { "bank": … } ] 모양의 목록이어야 함`);
  return { lists, settings: json, problems };
}
