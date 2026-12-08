// 이름 · 캐릭터 · 난이도 고르기 (허브에서 한 번 정하면 모든 게임에 적용)
import chars from '../../../data/characters.json';
import hub from '../../../data/arcade/arcade.json';
import { fillFaces } from '../../board/charart.js';
import { sfx } from '../../quiz/sound.js';
import { safeHTML } from './bank.js';
import { getProfile, saveProfile } from './profile.js';

const PLAYERS = [...chars.players, { id: 'ted', name: 'Ted 선생님', title: chars.guide?.title || '안내' }];

/** @param {{first?:boolean, only?:'level'|'char'|null}} o @returns {Promise<object>} 저장된 프로필 */
export function openProfile({ first = false, only = null } = {}) {
  return new Promise((resolve) => {
    const p = getProfile();
    let name = p.name || '';
    let char = p.char || '';
    let level = p.level || 0;
    const ov = document.createElement('div');
    ov.className = 'arc-sheet-ov';
    ov.innerHTML = `<div class="arc-sheet pk">
      ${first ? '<div class="pk-hello"><img data-face="ted" alt=""><p>어서 와! <b>품사 아케이드</b>에 온 걸 환영해.<br>이름 · 캐릭터 · 난이도를 정하면 모든 게임에 적용돼!</p></div>' : ''}
      <section ${only && only !== 'name' ? 'hidden' : ''}><h4>1. 이름 (닉네임)</h4>
        <input id="pkName" maxlength="12" autocomplete="off" placeholder="순위표에 나올 이름" value="${safeHTML(name)}"></section>
      <section ${only && only !== 'char' ? 'hidden' : ''}><h4>2. 캐릭터</h4>
        <div class="pk-chars">${PLAYERS.map((c) => `<button class="pk-ch ${c.id === char ? 'on' : ''}" data-id="${c.id}"><img data-face="${c.id}" alt=""><b>${safeHTML(c.name)}</b></button>`).join('')}</div></section>
      <section ${only && only !== 'level' ? 'hidden' : ''}><h4>3. 난이도</h4>
        <div class="pk-lvs">${hub.levels.map((l) => `<button class="pk-lv lv${l.id} ${l.id === level ? 'on' : ''}" data-lv="${l.id}"><b>${safeHTML(l.label)}</b><small>${safeHTML(l.desc)}</small></button>`).join('')}</div></section>
      <p class="pk-err" id="pkErr"></p>
      <div class="pk-btns">${first ? '' : '<button class="arc-btn ghost" id="pkX">닫기</button>'}<button class="arc-btn gold" id="pkOk">${first ? '시작! ▶' : '저장'}</button></div>
    </div>`;
    document.body.appendChild(ov);
    fillFaces(ov);
    const err = ov.querySelector('#pkErr');
    ov.querySelectorAll('.pk-ch').forEach((b) => b.addEventListener('click', () => {
      char = b.dataset.id; sfx('tap');
      ov.querySelectorAll('.pk-ch').forEach((x) => x.classList.toggle('on', x === b));
    }));
    ov.querySelectorAll('.pk-lv').forEach((b) => b.addEventListener('click', () => {
      level = Number(b.dataset.lv); sfx('tap');
      ov.querySelectorAll('.pk-lv').forEach((x) => x.classList.toggle('on', x === b));
    }));
    ov.querySelector('#pkX')?.addEventListener('click', () => { ov.remove(); resolve(getProfile()); });
    ov.querySelector('#pkOk').addEventListener('click', () => {
      name = ov.querySelector('#pkName').value.trim();
      if (!name) { err.textContent = '이름을 적어 주세요!'; ov.querySelector('#pkName').focus(); sfx('no'); return; }
      if (!char) { err.textContent = '캐릭터를 골라 주세요!'; sfx('no'); return; }
      if (!level) { err.textContent = '난이도를 골라 주세요!'; sfx('no'); return; }
      sfx('ok');
      const saved = saveProfile({ name, char, level });
      ov.remove();
      resolve(saved);
    });
  });
}
