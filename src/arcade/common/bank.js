// 🕹️ 품사 아케이드 — 데이터 읽기의 순수한 부분 (브라우저 · 검사 스크립트 · 테스트가 함께 씀)
// 문제 내용은 코드에 쓰지 않는다. data/arcade/<게임>.json 과 기존 문제 은행(data/questions, pos-hs, minigames)에서만 읽는다.

/** 5품사 (청크 단위) */
export const POS5 = ['명사', '동사', '형용사', '부사', '접속사'];
/** 8품사 */
export const POS8 = ['명사', '대명사', '동사', '형용사', '부사', '전치사', '접속사', '감탄사'];
/** 청크 코드 ↔ 품사 이름 */
export const CODE2POS = { N: '명사', V: '동사', A: '형용사', D: '부사', C: '접속사' };
export const POS2CODE = { 명사: 'N', 동사: 'V', 형용사: 'A', 부사: 'D', 접속사: 'C' };
/** pos-hs 의 소문자 청크 키 */
const LOWER = { n: 'N', v: 'V', a: 'A', ad: 'D', d: 'D', c: 'C' };

/** '명사구' '부사절' '형용사' → { pos:'명사', unit:'구' } (5품사 이름이 아니면 null) */
export function splitLabel(label) {
  const m = /^(명사|동사|형용사|부사|접속사)(구|절)?$/.exec(String(label || '').trim());
  return m ? { pos: m[1], unit: m[2] || '' } : null;
}

/** 5품사 체계로 바꾸기: 대명사 → 명사. 전치사 · 감탄사는 null (아케이드에서 쓰지 않음) */
export function toPos5(name) {
  if (name === '대명사') return '명사';
  return POS5.includes(name) ? name : null;
}

/**
 * 청크 읽기 — 세 가지 모양을 모두 받는다.
 *  ① "N:The pretty girl | A:in the red clothes | D절:when I came home"   (기존 문제 은행 표기 + 구/절 표시)
 *  ② [["n","The pretty girl"], ["ad","very slowly"]]                      (pos-hs 표기)
 *  ③ [{pos:"N", text:"..."}]                                               (이미 읽은 것)
 * 번역의 탑 표기 "N:나는=I/me" 는 = 앞을 text, 뒤를 answers 로.
 * @returns {{pos:'N'|'V'|'A'|'D'|'C', text:string, words:string[], unit:'단어'|'구'|'절', answers?:string[]}[]}
 */
export function readChunks(src) {
  let list;
  if (typeof src === 'string') {
    list = src.split('|').map((raw) => {
      const s = raw.trim();
      const m = /^([NVADC])(구|절)?\s*:(.+)$/.exec(s);
      if (!m) throw new Error(`청크 표기 오류: "${s}" (예: N:the pretty girl)`);
      const [textPart, ansPart] = m[3].split('=');
      const c = { pos: m[1], text: textPart.trim(), unit: m[2] || '' };
      if (ansPart !== undefined) c.answers = ansPart.split('/').map((a) => a.trim()).filter(Boolean);
      return c;
    });
  } else if (Array.isArray(src)) {
    list = src.map((x) => {
      if (Array.isArray(x)) {
        const code = LOWER[String(x[0]).toLowerCase()] || String(x[0]).toUpperCase();
        if (!CODE2POS[code]) throw new Error(`청크 품사 오류: "${x[0]}"`);
        return { pos: code, text: String(x[1]).trim(), unit: '' };
      }
      if (x && typeof x === 'object' && CODE2POS[x.pos]) return { ...x, text: String(x.text).trim(), unit: x.unit || '' };
      throw new Error('청크 모양 오류');
    });
  } else throw new Error('청크가 없음');
  return list.map((c) => {
    const text = c.text.replace(/[.,!?]+$/, '').trim() || c.text; // 끝의 마침표·쉼표는 떼어 둔다 (문장 끝은 end 로 따로)
    const words = text.split(/\s+/).filter(Boolean);
    const unit = c.unit || (words.length <= 1 ? '단어' : '구');
    return { ...c, text, words, unit };
  });
}

/** 청크 이름표: 명사구 · 부사절 · 동사 */
export function chunkLabel(c) {
  const p = CODE2POS[c.pos];
  if (c.pos === 'V' || c.pos === 'C') return p;
  return c.unit === '단어' ? p : `${p}${c.unit}`;
}

/** <u>단어</u> 또는 [단어] 표시에서 밑줄 단어 꺼내기 */
export function underlined(s) {
  const m = /<u>(.*?)<\/u>/.exec(s || '') || /\[([^\]]+)\]/.exec(s || '');
  return m ? m[1].trim() : null;
}
/** [단어] → <u>단어</u> */
export const bracketToU = (s) => String(s || '').replace(/\[([^\]]+)\]/g, '<u>$1</u>');

/** HTML 중 <b> <u> 만 남기기 (해설·문장에 허용하는 태그) */
export function safeHTML(s) {
  const esc = String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  return esc.replace(/&lt;(\/?)(b|u)&gt;/g, '<$1$2>');
}
/** 태그 없는 글자 */
export const plain = (s) => String(s ?? '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** 난이도 값 맞추기: d 또는 level (1~3), 없으면 2 */
export const dOf = (it, fallback = 2) => {
  const v = Number(it?.d ?? it?.level);
  return v >= 1 && v <= 3 ? v : fallback;
};

/* ------------------------------------------------------------------
   기존 문제 은행 연결 (from)
   { "bank": "questions/11" }                         → data/questions/11.json 전체
   { "bank": "pos-hs", "stage": 3, "t": "compose" }   → pos-hs 3단계의 compose 문제만
   { "bank": "pos-hs", "drumWords": true }            → pos-hs 품사별 단어
   { "bank": "minigames", "pos": true }               → minigames 품사별 단어 + 뜻
   공통 거르기: "d": [1,2] (이 난이도만), "asD": 3 (이 묶음을 모두 이 난이도로), "limit": 20 (앞에서부터 최대 개수)
   ------------------------------------------------------------------ */
export const BANK_NAMES = ['questions/01', 'questions/02', 'questions/03', 'questions/04', 'questions/05', 'questions/06', 'questions/07', 'questions/08', 'questions/09', 'questions/10', 'questions/11', 'questions/12', 'pos-hs', 'minigames'];

/**
 * @param {object} entry from 항목
 * @param {(name:string)=>any} getBank 은행 이름 → JSON
 * @returns {{kind:string, raw:any, d:number, src:string}[]}  kind = 'q01'..'q12' | 'pick' | 'mc' | 'grid' | 'split' | 'compose' | 'word'
 */
export function fromBank(entry, getBank) {
  const name = entry?.bank;
  if (!BANK_NAMES.includes(name)) throw new Error(`없는 문제 은행: "${name}" (쓸 수 있는 것: ${BANK_NAMES.join(', ')})`);
  const B = getBank(name);
  if (!B) throw new Error(`문제 은행을 읽지 못함: ${name}`);
  let out = [];
  if (name.startsWith('questions/')) {
    const kind = `q${name.slice(-2)}`;
    out = B.map((q) => ({ kind, raw: q, d: dOf(q), src: `${name} ${q.id || ''}`.trim() }));
  } else if (name === 'pos-hs') {
    if (entry.drumWords) {
      Object.entries(B.drumWords || {}).forEach(([pos, list]) => list.forEach((w) => out.push({ kind: 'word', raw: { en: w.en, ko: w.ko, pos }, d: 3, src: 'pos-hs 드럼 단어' })));
    } else {
      (B.stages || []).forEach((st, si) => {
        if (entry.stage && entry.stage !== si + 1) return;
        st.items.forEach((it, k) => {
          if (entry.t && it.t !== entry.t) return;
          out.push({ kind: it.t, raw: it, d: dOf(it), src: `pos-hs ${si + 1}단계 ${k + 1}번` });
        });
      });
    }
  } else if (name === 'minigames') {
    if (entry.pos) {
      const ko = B.ko || {};
      Object.entries(B.pos || {}).forEach(([pos, list]) => list.forEach((en) => out.push({ kind: 'word', raw: { en, ko: ko[en] || '', pos }, d: 1, src: 'minigames 품사 단어' })));
    }
  }
  if (entry.asD) out.forEach((o) => { o.d = Number(entry.asD); });
  if (Array.isArray(entry.d)) out = out.filter((o) => entry.d.includes(o.d));
  if (entry.limit) out = out.slice(0, Number(entry.limit));
  return out;
}

/**
 * 게임 JSON 의 자기 항목(key) + from 연결을 합쳐서 adapt 로 바꾼다. 잘못된 항목은 건너뛰고 problems 에 적는다.
 * @param {object} json      data/arcade/<게임>.json
 * @param {string} key       자기 항목 배열 이름 (words, monsters, sentences …)
 * @param {(it:object, kind:string)=>object|object[]|null} adapt   항목 하나 → 게임용 모양 (null 이면 이 게임에서 안 씀)
 * @param {(name:string)=>any} getBank
 */
export function collect(json, key, adapt, getBank, file = '') {
  const items = [];
  const problems = [];
  (json[key] || []).forEach((it, i) => {
    try {
      const r = adapt(it, 'own');
      [].concat(r || []).forEach((x) => items.push({ d: dOf(it), ...x, src: `${file} ${key} ${i + 1}번째` }));
    } catch (e) { problems.push(`${file} · ${key} ${i + 1}번째: ${e.message}`); }
  });
  (json.from || []).forEach((entry, i) => {
    let list = [];
    try { list = fromBank(entry, getBank); } catch (e) { problems.push(`${file} · from ${i + 1}번째: ${e.message}`); return; }
    list.forEach((o) => {
      try {
        const r = adapt(o.raw, o.kind);
        [].concat(r || []).forEach((x) => items.push({ d: o.d, ...x, src: o.src }));
      } catch (e) { problems.push(`${o.src}: ${e.message}`); }
    });
  });
  return { items, problems };
}

/** 난이도(1 초등 · 2 중등 · 3 고등)에 맞는 항목 고르기 — 모자라면 가까운 난이도로 채운다 */
export function forLevel(items, lv, min = 8) {
  const near = { 1: [1, 2, 3], 2: [2, 1, 3], 3: [3, 2, 1] }[lv] || [2, 1, 3];
  let out = [];
  for (const d of near) {
    out = out.concat(items.filter((x) => x.d === d));
    if (out.length >= min) break;
  }
  return out.length ? out : items.slice();
}

/** 문장 순서 문제(키친 · 덱) 공통 모양: { ko, chunks, orders:[[0,1,2…]], end, x } */
export function adaptOrder(it, kind) {
  if (kind === 'q12') {
    const ko = readChunks(it.ko);
    const order = it.order || ko.map((_, i) => i);
    const chunks = order.map((k) => {
      const c = ko[k];
      if (!c.answers?.length) throw new Error('번역의 탑 표기에 = 뒤 영어 답이 없음');
      return { ...readChunks([{ pos: c.pos, text: c.answers[0] }])[0], ko: c.text };
    });
    const alts = (it.alts || []).map((a) => a.map((k) => order.indexOf(k)));
    return { ko: ko.map((c) => c.text).join(' ') + (it.end || ''), chunks, orders: [chunks.map((_, i) => i), ...alts], end: it.end || '.', x: it.explain || it.x || '' };
  }
  if (kind === 'compose') {
    const chunks = readChunks(it.ch);
    return { ko: (it.ko || []).join(' '), chunks, orders: [chunks.map((_, i) => i)], end: it.end || '.', x: it.x || '' };
  }
  if (kind === 'split') {
    const chunks = readChunks(it.ch);
    const m = /[.!?]$/.exec(String(it.ch[it.ch.length - 1][1]).trim());
    return { ko: String(it.ko || '').replace(/\s*\/\s*/g, ' '), chunks, orders: [chunks.map((_, i) => i)], end: m ? m[0] : '.', x: it.x || '' };
  }
  if (kind === 'q11' || kind === 'own') {
    if (!it.ko) throw new Error('ko(한글 문장) 없음');
    if (!it.en) throw new Error('en(영어 청크) 없음');
    const chunks = readChunks(it.en);
    const alts = (it.alts || []).map((a) => (typeof a === 'string' ? readChunks(a).map((c) => chunks.findIndex((d) => d.text === c.text && d.pos === c.pos)) : a));
    if (alts.some((a) => a.includes(-1) || a.length !== chunks.length)) throw new Error('alts 순서에 en 에 없는 청크가 있음');
    const trap = (it.trap || []).map((t) => readChunks(t)[0]);
    return { ko: it.ko, chunks, orders: [chunks.map((_, i) => i), ...alts], end: it.end || '.', x: it.explain || it.x || '', trap };
  }
  return null;
}
