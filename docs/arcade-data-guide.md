# 품사 아케이드 — 문제 바꾸는 법 (원장님용 안내서)

> 코딩을 몰라도 됩니다. **글자만 바꾸면** 게임 내용이 바뀝니다.
> 바꾼 뒤 GitHub에 올리면(main) 몇 분 뒤 학생 화면에 자동으로 반영됩니다.

---

## 0. 먼저 알아 둘 것

### 파일은 어디에?
| 바꾸고 싶은 것 | 파일 |
|---|---|
| 허브 카드 이름 · 설명 · 추천 학년 · 난이도 이름 · 등급 · Ted 한마디 | `data/arcade/arcade.json` |
| 품사 정령 이름 · 성격 · 대사 | `data/arcade/spirits.json` |
| 품사 징검다리 단어 | `data/arcade/bridge.json` |
| 청크 머지 문장 | `data/arcade/merge.json` |
| 품사 타워 디펜스 몬스터 | `data/arcade/tower.json` |
| 청크 키친 주문 | `data/arcade/kitchen.json` |
| 청크 임포스터 라운드 | `data/arcade/imposter.json` |
| 청크 배틀 덱 주문 · 적 · OX 퀴즈 | `data/arcade/deck.json` |
| 그림 (정령 · 게임 아이콘 · 게임 그림) | `public/assets/arcade/` 안. **같은 파일 이름**으로 바꿔 넣으면 교체돼요 |

### 모든 파일에 공통
- 맨 위 `"_설명"` 칸은 **설명용**이에요. 게임은 읽지 않아요. 무엇을 어떻게 쓰는지 적혀 있어요.
- `"_예시"` 칸도 **설명용**이에요. 복사해서 아래 목록에 붙여 넣고 고쳐 쓰면 편해요.
- `d` = 난이도: **1 초등 · 2 중등 · 3 고등**. 안 쓰면 2(중등).
- `x` = 틀렸을 때 보여 줄 **해설**. 짧게, 교재 말투로. `<b>굵게</b>`, `<u>밑줄</u>`만 쓸 수 있어요.
- 품사 이름은 한글 그대로: `명사` `동사` `형용사` `부사` `접속사` (8품사가 필요한 곳은 `대명사` `전치사` `감탄사`까지)

### 청크 쓰는 법 (기존 문제 은행과 같아요)
```
N:The pretty girl | A:in the red clothes | V:was smiling | D:at me
```
- `N` 명사 ○ · `V` 동사 □ · `A` 형용사 ( ) · `D` 부사 < > · `C` 접속사 △
- 청크와 청크 사이는 `|` (세로 막대)
- 절은 글자 뒤에 `절`을 붙여요: `D절:when I came home` (청크 머지에서 「부사절 완성!」으로 나와요)
- 끝 마침표는 안 써도 돼요(`"end": "."`로 따로).

### ⚠ 자주 하는 실수 (JSON 규칙)
- 글자는 꼭 **큰따옴표** `" "` 안에. 작은따옴표 `' '`는 안 돼요.
- 항목과 항목 사이에 **쉼표** `,` — 단, **마지막 항목 뒤에는 쉼표를 쓰지 않아요.**
- 괄호 `{ }` `[ ]` 짝이 맞아야 해요.
- 문장 안에 큰따옴표가 필요하면 `\"` 로 써요.

### 고친 뒤 확인
`npm run validate` 를 실행하면 형식 검사를 해요. 잘못된 곳이 있으면 이렇게 알려 줘요:
```
✘ data/arcade/bridge.json · words 7번째: pos 값 "형용시"는 품사 이름이 아님 (명사 · 동사 · 형용사 · 부사 · 접속사 중 하나)
```
→ bridge.json의 words 목록 7번째 항목의 `pos`를 고치면 돼요. (Claude에게 "검사 돌려 줘"라고 해도 됩니다.)

---

## 1. 기존 문제 은행 끌어다 쓰기 — `from`

새로 쓰지 않아도, 이미 만든 문제(품사 원정대 1,000여 문제 · 언어의 이해 고)를 연결해 쓸 수 있어요.
모든 게임 파일 아래쪽에 `"from"` 목록이 있어요.

```json
"from": [
  { "bank": "questions/11" },
  { "bank": "pos-hs", "stage": 3, "t": "compose" },
  { "bank": "questions/01", "d": [1] }
]
```

| 쓸 수 있는 은행 (`bank`) | 내용 |
|---|---|
| `questions/01` ~ `questions/12` | 품사 원정대 문제 은행 (`data/questions/01.json` ~ `12.json`) |
| `pos-hs` | 언어의 이해 고 (`data/pos-hs.json`). `"stage": 1~3` 단계, `"t": "pick"` 같은 문제 종류로 거를 수 있어요. `"drumWords": true` 는 품사별 단어 |
| `minigames` | 미니게임 단어 (`data/minigames.json`). `"pos": true` 로 품사별 단어 + 뜻 |

거르는 칸 (아무것도 안 쓰면 전부):
- `"d": [1, 2]` — 이 난이도만
- `"asD": 3` — 이 묶음을 모두 이 난이도로 취급
- `"limit": 20` — 앞에서부터 최대 20개

👉 **원장님이 `data/questions/`에 새 문제를 넣으면, 연결된 게임 여러 개가 그 문제를 함께 씁니다.**
👉 연결을 끊고 싶으면 그 줄을 지우면 돼요. 게임 파일의 자기 목록(words, monsters …)만 쓰려면 `"from": []`.

각 게임이 어떤 은행 문제를 쓸 수 있는지:
| 게임 | 쓸 수 있는 은행 |
|---|---|
| 징검다리 | `questions/01`, `questions/02`(한글 단어), `pos-hs`의 `pick` · `drumWords`, `minigames`의 `pos` |
| 머지 | `questions/08`(한글), `09`, `11`, `pos-hs`의 `split` |
| 타워 | `questions/01`, `02`, `06`, `07`, `pos-hs`의 `pick` |
| 키친 · 덱 | `questions/11`, `12`, `pos-hs`의 `compose` · `split` |
| 임포스터 | `questions/10`, `pos-hs`의 `grid` |

(맞지 않는 종류를 연결하면 그냥 건너뛰어요. 타워에서는 대명사를 명사로 쓰고, 징검다리에서는 대명사 문제를 빼요. 전치사 · 감탄사가 정답인 문제는 두 게임 모두에서 빠져요.)

---

## 2. 게임별 — 어느 칸을 고치면 되나

### 🌉 품사 징검다리 `bridge.json` → `words`
```json
{ "en": "happy", "ko": "행복한", "pos": "형용사", "icon": "😊", "d": 1 }
```
| 칸 | 뜻 |
|---|---|
| `en` | 돌에 쓸 영어 단어 (한글 단어 돌이면 `en` 대신 `ko`만) |
| `ko` | 초등 모드에서 단어 아래 보이는 한글 뜻 |
| `pos` | 정답 품사 |
| `icon` | 초등 모드 그림 (이모지 한 글자) |
| `s` | (고등 모드) 문장. 돌에 나올 단어를 `<u>hard</u>`처럼 밑줄 |

설정: `missions`(미션으로 나올 품사), `missionsHigh`(고등 모드 미션), `rows`(돌 줄 수), `changeEvery`(몇 칸마다 미션 바꾸기), `hearts`(목숨), `rowSeconds`(난이도별 한 줄 제한시간 `[처음 초, 마지막 초]` — 예: `"1": [6, 3]`은 초등에서 6초로 시작해 끝에는 3초).

### 🍉 청크 머지 `merge.json` → `sentences`
```json
{ "d": 1, "ko": "빨간 옷을 입은 예쁜 소녀가 나를 보고 웃었다.",
  "s": "N:the pretty girl | A:in the red clothes | V:smiled | D:at me",
  "groups": [[0, 1, "명사구"]] }
```
| 칸 | 뜻 |
|---|---|
| `s` | 문장을 청크로 (블록은 이 문장의 단어들) |
| `ko` | 위쪽 문장 카드에 보이는 한글 뜻 |
| `lang` | `"ko"`로 쓰면 한글 블록(초등). 비우면 자동 |
| `groups` | 청크끼리 더 크게 합칠 묶음. `[0, 1, "명사구"]` = 0번 청크(the pretty girl)와 1번 청크(in the red clothes)를 합치면 「명사구」. 번호는 **0부터** |

규칙: 블록은 **같은 문장 안에서 바로 이웃한 조각끼리만** 합쳐져요. 청크 하나가 다 모이면 「명사구 완성!」, 문장 전체가 모이면 「문장 완성!」.
덜 된 조각(`a pretty`)에는 이름표가 붙지 않아요(원장님 결정).
설정: `seconds`(한 판 시간), `maxWords`(청크가 이 단어 수보다 길면 미리 두 조각으로 묶어 떨어뜨림).

### 🎲 품사 타워 디펜스 `tower.json` → `monsters`
```json
{ "d": 2, "s": "She works <u>hard</u> every day.", "pos": "부사", "x": "동사 works를 꾸밈 → < 부사 >",
  "morph": [ { "s": "It was a <u>hard</u> question.", "pos": "형용사", "x": "명사 question을 꾸밈 → ( 형용사 )" } ] }
```
| 칸 | 뜻 |
|---|---|
| `s` | 문장. 몬스터 몸에는 `<u>밑줄 단어</u>`만 써져요 |
| `pos` | 정답 품사 (그 품사 타워만 이 몬스터를 공격) |
| `morph` | 변신: 같은 단어의 다른 문장 목록 — 문장이 바뀌면 품사도 바뀌어요 |
| `word` | 문장 없이 단어만 쓰려면 `s` 대신 |

기존 은행에서 같은 밑줄 단어가 여러 번 나오면 **자동으로 변신 몬스터**가 돼요.
설정: `towers`(쓸 타워), `waves`(웨이브 수), `castleHearts`(성의 생명).

### 🍳 청크 키친 `kitchen.json` → `orders`
```json
{ "d": 2, "ko": "빨간 옷을 입은 예쁜 소녀가 학교 정문 앞에서 나를 보고 웃고 있었다.",
  "en": "N:The pretty girl | A:in the red clothes | V:was smiling | D:at me | D:in front of the school gate",
  "trap": ["D:pretty", "V:smiles"], "x": "주어 → 동사 → <누구에게> → <어디서>" }
```
| 칸 | 뜻 |
|---|---|
| `ko` | 손님 주문서 (한글 문장) |
| `en` | 영어 청크를 **영어 순서대로** = 정답 |
| `alts` | 정답 순서가 여러 개면 다른 순서를 `en`과 같은 모양으로 (같은 청크, 순서만 다르게 — `deck.json` 첫 주문 참고) |
| `trap` | 일부러 섞는 틀린 재료 (없어도 됨) |

### 🕵️ 청크 임포스터 `imposter.json` → `rounds`
```json
{ "d": 1, "ko": "파란 모자를 쓴 소년은 내 친구이다.", "en": "N:The boy | A:in the blue cap | V:is | N:my friend", "end": ".",
  "error": { "kind": "label", "chunk": 1, "shown": "D" }, "x": "명사 boy를 꾸미니까 ( 형용사구 )" }
```
| 칸 | 뜻 |
|---|---|
| `en` | **바른** 청크 분석 |
| `error` | 임포스터 = 어디를 틀리게 보여 줄지 |
| ↳ 품사 오류 | `{ "kind": "label", "chunk": 1, "shown": "D" }` → 1번 청크(0부터)를 부사로 잘못 보여 줌 |
| ↳ 경계 오류 | `{ "kind": "split", "chunk": 0, "after": 2, "shown": ["A", "N"] }` → 0번 청크를 2번째 단어 뒤에서 잘못 잘라, 앞 조각은 형용사 · 뒤 조각은 명사로 보여 줌 |
| 임포스터 2명 | `"error": [ {…}, {…} ]` 처럼 목록으로 (서로 다른 청크) |

설정: `roundsPerGame`(한 판 라운드 수).

### 🃏 청크 배틀 덱 `deck.json`
- `spells` — 적의 주문. 모양은 **청크 키친 `orders`와 똑같아요** (`ko`, `en`, `alts`, `x`, `d`).
- `enemies` — 적.
  ```json
  { "id": "jumble", "name": "엉망진창 문장 괴물", "hp": 30, "art": "deck/jumble.svg", "skill": "shuffleHand" }
  ```
  `hp` 체력 · `art` 그림 파일(`public/assets/arcade/` 안) · `skill` 특기: `shuffleHand`(손패 섞기) · `bindMods`(꾸밈 카드 묶기) · `stealVerb`(동사 카드 훔치기) · 보스는 `"boss": true`, `"minChunks": 5`(보스 주문 최소 청크 수)
- `events` — 갈림길 이벤트 OX 퀴즈. `{ "q": "however는 접속사이다.", "a": false, "x": "however = 부사!" }` (`a`: `true` = O, `false` = X)
- 설정: `floors`(층 수).

---

## 3. 허브 · 정령 · 결과 화면

### `arcade.json`
- `games` — 허브 카드 6장. `name` 이름 · `desc` 한 줄 설명 · `grade` 추천 학년 · `color` 카드 색. **`id`는 바꾸지 마세요.**
- `levels` — 난이도 3단계 이름과 설명.
- `grades` — 결과 등급. `at`은 정답률(0~1) 기준. 예: `0.75` 이상이면 🥇.
- `ted` — 결과 화면 Ted 선생님 한마디. 정답률 구간(`at`)마다 `lines` 중 하나가 무작위로 나와요.

### `spirits.json`
- `name` 이름 · `personality` 성격 · `lines` 대사(허브에서 정령을 누르면 하나씩).
- **`id`와 `pos`는 바꾸지 마세요** (그림 파일 · 품사 색과 연결돼 있어요).

### 그림 바꾸기
- 정령: `public/assets/arcade/spirits/nemi.svg` (네미) · `buby.svg` (버비) · `adi.svg` (아디) · `whiri.svg` (휘리) · `conny.svg` (커니)
- 게임 아이콘: `public/assets/arcade/icons/bridge.svg` 등
- AI 일러스트로 바꿀 때는 **같은 이름의 SVG**로 넣는 것이 가장 안전해요. (표정 · 눈 깜빡임 움직임은 지금 SVG 구조에 맞춰져 있어서, 새 그림은 표정 변화 없이 통통 튀는 움직임만 나올 수 있어요.)
