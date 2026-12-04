// 📚 정관중 2학년 2학기 기말 · Lesson 7·8 학습 앱 (공용 엔진: ../jg/app.js)
// 단어는 기본 단어를 빼고 까다로운 30개만 (영영풀이 + 문장 넣기 = 60문제)
import data from '../../data/jg2-l78.json';
import { startLesson } from '../jg/app.js';

startLesson({
  id: 'jg2l78', demo: 'ted8264', data, tab: '정관중2_L78', kartQ: 7,
  hero: { kick: '정관중학교 2학년 · 2학기 기말', h1: 'Lesson <b>7·8</b><br>단어 · 문법 · 영작', sub: 'Seasonal Festivals · Time Travel' },
  // 🥁 곡마다 네 가지 문법 + 하나 더 (1곡 현재완료 · 2곡 가주어 it · 3곡 -thing+형용사)
  extraCats: ['현재완료', 'It ~ to부정사 (가주어)', '-thing + 형용사'],
  gramLabel: '가주어 It ~ to부정사 · call + 목적어 + 명사 · 현재완료 · -thing + 형용사',
  gramShort: '가주어 it · call O 명사 · 현재완료 · -thing+형용사',
  // 🛣️ 카트 단어 레인에 나올 어려운 단어들
  hard: ['symbolize', 'participate', 'matter', 'hardly', 'take place', 'altar', 'statue', 'costume', 'breathe', 'except', 'founder', 'instruction', 'panic', 'stare', 'terrified', 'shocked', 'unthinkable', 'whisper', 'confused', 'cause'],
  // 🛣️ 단어 레인 매력적인 오답 (ko = 영어→뜻 레인, en = 뜻→영어 레인)
  conf: {
    symbolize: { ko: ['상징', '요약하다'], en: ['symbol', 'summarize'] },
    participate: { ko: ['특별한', '부분'], en: ['particular', 'part'] },
    matter: { ko: ['측정하다', '성숙한'], en: ['measure', 'mature'] },
    hardly: { ko: ['열심히', '단단한'], en: ['hard', 'highly'] },
    'take place': { ko: ['~에 참가하다', '~을 돌보다'], en: ['take part in', 'take care of'] },
    altar: { ko: ['바꾸다', '대안'], en: ['alter', 'alternative'] },
    statue: { ko: ['지위, 상태', '국가, 주'], en: ['status', 'state'] },
    costume: { ko: ['관습, 풍습', '고객'], en: ['custom', 'customer'] },
    breathe: { ko: ['숨, 호흡', '빵'], en: ['breath', 'bread'] },
    except: { ko: ['받아들이다', '기대하다'], en: ['accept', 'expect'] },
    founder: { ko: ['기초, 토대', '찾는 사람'], en: ['foundation', 'finder'] },
    instruction: { ko: ['악기, 도구', '건설'], en: ['instrument', 'construction'] },
    panic: { ko: ['소풍', '당황스러운'], en: ['picnic', 'puzzle'] },
    stare: { ko: ['별', '계단'], en: ['star', 'stair'] },
    terrified: { ko: ['끔찍한', '아주 멋진'], en: ['terrible', 'terrific'] },
    shocked: { ko: ['충격적인', '겁먹은'], en: ['shocking', 'scared'] },
    unthinkable: { ko: ['믿을 수 없는', '생각이 깊은'], en: ['unbelievable', 'thoughtful'] },
    whisper: { ko: ['소리치다', '휘파람 불다'], en: ['shout', 'whistle'] },
    confused: { ko: ['혼란스럽게 하는', '자신감 있는'], en: ['confusing', 'confident'] },
    cause: { ko: ['과정, 강좌', '~ 때문에'], en: ['course', 'because'] },
  },
  phrPos: { 'take place': '동사', 'be covered in': '동사', 'by accident': '부사', 'at any time': '부사' },
  conj: [['because', '~ 때문에'], ['so', '그래서'], ['and', '그리고'], ['but', '하지만'], ['when', '~할 때'], ['until', '~할 때까지'], ['that', '~라는 것']],
});
