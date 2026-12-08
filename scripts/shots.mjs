// 📸 (개발용) 아케이드 화면 자동 스크린샷 — 아이폰 세로(390×844) · 태블릿(820×1180)
// 사용: npx vite --port 5173 &  →  node scripts/shots.mjs [저장 폴더]
// Playwright 는 개발 환경에 미리 깔린 것을 쓴다 (package.json 에 넣지 않음).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const out = process.argv[2] || 'shots';
const URL = process.env.ARC_URL || 'http://localhost:5173/arcade.html';
mkdirSync(out, { recursive: true });
const SIZES = { phone: { width: 390, height: 844 }, tablet: { width: 820, height: 1180 } };
const PROFILE = JSON.stringify({ name: '지우', char: 'braids', level: 2 });

const errors = [];
const b = await chromium.launch();
for (const [sz, vp] of Object.entries(SIZES)) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${sz}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`${sz} console: ${m.text()}`); });
  // 1) 처음 들어왔을 때 (프로필 고르기)
  await p.goto(URL); await p.waitForTimeout(1500);
  await p.screenshot({ path: `${out}/${sz}-1-first.png` });
  await p.fill('#pkName', '지우'); await p.click('.pk-ch[data-id="braids"]'); await p.click('.pk-lv[data-lv="2"]');
  await p.screenshot({ path: `${out}/${sz}-2-picked.png` });
  await p.click('#pkOk'); await p.waitForTimeout(1600);
  // 2) 허브
  await p.screenshot({ path: `${out}/${sz}-3-hub.png` });
  await p.screenshot({ path: `${out}/${sz}-4-hub-full.png`, fullPage: true });
  await p.locator('.hb-sp').nth(3).dispatchEvent('pointerdown'); await p.waitForTimeout(400);
  await p.screenshot({ path: `${out}/${sz}-5-spirit-talk.png` });
  await p.click('.hb-card[data-id="merge"]'); await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}/${sz}-6-soon-toast.png` });
  // 3) 결과 화면 시안
  await p.evaluate((pr) => localStorage.setItem('arc.profile.v1', pr), PROFILE);
  await p.goto(`${URL}#preview-result`); await p.waitForTimeout(3400);
  await p.screenshot({ path: `${out}/${sz}-7-result.png` });
  await p.locator('.ar-scroll').evaluate((e) => e.scrollTo(0, 99999)); await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}/${sz}-8-result-bottom.png` });
  await p.click('#arRetry'); await p.waitForTimeout(400);
  await p.screenshot({ path: `${out}/${sz}-9-retry.png` });
  await ctx.close();
}
await b.close();
console.log(errors.length ? `⚠ 오류 ${errors.length}개\n${errors.join('\n')}` : '✔ 오류 없음');
