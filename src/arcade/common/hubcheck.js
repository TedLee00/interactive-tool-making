// 허브 설정(arcade.json) · 품사 정령(spirits.json) 형식 검사
import { POS5 } from './bank.js';

const IDS = ['bridge', 'merge', 'tower', 'kitchen', 'imposter', 'deck'];
const SPIRITS = ['nemi', 'buby', 'adi', 'whiri', 'conny'];

export function checkHub(kind, j) {
  const errs = [];
  const f = `data/arcade/${kind}.json`;
  if (kind === 'arcade') {
    (j.games || []).forEach((g, i) => {
      const at = `${f} · games ${i + 1}번째`;
      if (!IDS.includes(g.id)) errs.push(`${at}: id 는 ${IDS.join(' · ')} 중 하나 (바꾸지 마세요)`);
      if (!g.name) errs.push(`${at}: name(게임 이름) 없음`);
      if (!g.desc) errs.push(`${at}: desc(한 줄 설명) 없음`);
    });
    if ((j.levels || []).length !== 3) errs.push(`${f} · levels: 난이도는 3개 (초등 · 중등 · 고등)`);
    const ats = (l) => (l || []).map((x) => x.at);
    [['grades', j.grades], ['ted', j.ted]].forEach(([k, l]) => {
      const a = ats(l);
      if (!a.length || a[0] !== 0) errs.push(`${f} · ${k}: 첫 칸의 at 은 0`);
      if (a.some((v, i) => i && v <= a[i - 1])) errs.push(`${f} · ${k}: at 은 작은 수부터 차례로 (0 ~ 1)`);
    });
    (j.ted || []).forEach((t, i) => { if (!t.lines?.length) errs.push(`${f} · ted ${i + 1}번째: lines(대사) 없음`); });
  } else {
    const list = j.spirits || [];
    SPIRITS.forEach((id) => { if (!list.some((s) => s.id === id)) errs.push(`${f}: 정령 "${id}"가 없음 (id 는 바꾸지 마세요)`); });
    list.forEach((s, i) => {
      const at = `${f} · spirits ${i + 1}번째`;
      if (!POS5.includes(s.pos)) errs.push(`${at}: pos "${s.pos}"는 품사 이름이 아님`);
      if (!s.name) errs.push(`${at}: name(이름) 없음`);
      if (!s.lines?.length) errs.push(`${at}: lines(대사) 없음`);
    });
  }
  return errs;
}
