// 문제 은행 검사: node scripts/validate.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateBank } from '../src/quiz/validate.js';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'questions');
const bank = {};
for (const f of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
  const type = Number(f.replace('.json', ''));
  bank[type] = JSON.parse(readFileSync(join(dir, f), 'utf8'));
}
const report = validateBank(bank);
const total = Object.values(bank).reduce((s, l) => s + l.length, 0);
for (const [t, l] of Object.entries(bank)) console.log(`유형 ${String(t).padStart(2)}: ${l.length}문제`);
console.log(`합계 ${total}문제`);
if (report.length) {
  report.forEach((r) => console.error(`✘ ${r.id}: ${r.errs.join(' / ')}`));
  process.exit(1);
}
console.log('✔ 검사 통과');

// ---------------------------------------------------------------
// 🕹️ 품사 아케이드 데이터 형식 검사 (data/arcade/*.json)
//   빠진 칸 · 잘못된 품사 이름 · 잘못된 청크 표기 · 없는 문제 은행 연결 → 어느 파일 몇 번째 항목인지 알려 준다
// ---------------------------------------------------------------
const { loadGameData, GAMES } = await import('../src/arcade/common/adapters.js');
const { checkHub } = await import('../src/arcade/common/hubcheck.js');
const dataDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'data');
const readJSON = (p) => JSON.parse(readFileSync(join(dataDir, p), 'utf8'));
const bankCache = {};
const getBank = (name) => (bankCache[name] ||= readJSON(`${name}.json`));
const arcadeErrs = [];
for (const id of Object.keys(GAMES)) {
  let json;
  try { json = readJSON(`arcade/${id}.json`); } catch (e) { arcadeErrs.push(`data/arcade/${id}.json: 파일을 읽지 못함 — ${e.message} (쉼표 · 따옴표 · 괄호를 확인하세요)`); continue; }
  const { lists, problems } = loadGameData(id, json, getBank);
  arcadeErrs.push(...problems);
  const by = Object.keys(GAMES[id].lists).map((k) => { const v = lists[k];
    const d = [1, 2, 3].map((n) => v.filter((x) => (x.d ?? 2) === n).length);
    return `${k} ${v.length}개 (초등 ${d[0]} · 중등 ${d[1]} · 고등 ${d[2]})`;
  }).join(', ');
  console.log(`아케이드 ${id.padEnd(8)}: ${by}`);
}
for (const f of ['arcade', 'spirits']) {
  try { arcadeErrs.push(...checkHub(f, readJSON(`arcade/${f}.json`))); } catch (e) { arcadeErrs.push(`data/arcade/${f}.json: 파일을 읽지 못함 — ${e.message}`); }
}
if (arcadeErrs.length) {
  arcadeErrs.forEach((m) => console.error(`✘ ${m}`));
  process.exit(1);
}
console.log('✔ 아케이드 데이터 검사 통과');
