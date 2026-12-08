// 📊 아케이드 기록을 선생님 구글 시트 「아케이드기록」 탭으로 (data/config.json 의 rankApi 가 있을 때만)
// 시트 쪽 Apps Script 를 새 버전으로 배포하기 전에는 기기에 보관했다가 배포 뒤 자동으로 보낸다.
import config from '../../../data/config.json';
import { callApi, queueSend, flushPending } from '../../rank/rank.js';
import { plain } from './bank.js';

export function reportArcade(row) {
  if (!config.rankApi) return;
  const r = {
    name: row.name, game: row.gameName, level: row.levelName, score: row.score,
    correct: row.correct, total: row.total, acc: row.total ? Math.round((row.correct / row.total) * 100) : '',
    combo: row.bestCombo || 0, seconds: row.seconds || '',
    wrongs: (row.wrongs || []).slice(0, 12).map((w) => `${plain(w.q)} → 내 답: ${plain(w.mine)} / 정답: ${plain(w.answer)}`).join('\n'),
  };
  callApi('reportArcade', [r]).then(() => flushPending()).catch(() => queueSend('reportArcade', [r]));
}
