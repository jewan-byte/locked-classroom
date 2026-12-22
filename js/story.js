'use strict';
// ─────────────────────────────────────────────
// story.js — 「CLASS X」 이야기 진행
// 프롤로그: 집 → 버스 → 2학년 4반 (미신 수다, 내기)
// 1장 「잠긴 교실」: 방과 후 → 자물쇠 → 열쇠함 → 다목적교실2 창문 → 잠긴 교실 → 앨범 → 교감 → 저녁 집
//
// 대사는 '문자열'(서술) 또는 { who: '이름', text: '대사' }
// 스크립트는 async 함수라서 위에서 아래로 차례대로 읽으면 된다.
// 전체 설계: docs/스토리.md
// ─────────────────────────────────────────────

// 주인공: 서지후 (대전동산중 2학년 4반)
// 아빠: 서준호 — 대전동산중 1998년 졸업, 1996년 2학년 4반. 「미스터리 추리동아리」 부원
// 동행: 변상욱 — 내기 상대. 입이 가볍고 학교 커뮤니티 '대전동산중 익명 게시판' 단골
const ME = '지후';
const FRIEND = '상욱';

// 선택에 따라 쌓이는 숨은 값 — 플레이어에겐 보여 주지 않고 엔딩만 가른다
//   evidence: 밝혀낸 진실
//   rumor:    상욱이가 익명 게시판에 글을 올리려는 정도 (높으면 허진이 먼저 움직인다)
//   heart:    아빠 / 이수아 선생님 / 정재민이 지후를 믿는 정도
const route = { evidence: 0, rumor: 0, heart: { dad: 0, suah: 0, jaemin: 0 } };
const addEvidence = n => { route.evidence += n; };
const addRumor = n => { route.rumor += n; };
const addHeart = (who, n) => { route.heart[who] += n; };

// 이야기 진행 상태 (조사·대화로 바뀐다)
const flags = {};
const nag = { sig: '', n: 0 };
function resetFlags() {
  lastClue = null;
  Object.assign(nag, {n:0,sig:''});
  Object.assign(route, { evidence: 0, rumor: 0, heart: { dad: 0, suah: 0, jaemin: 0 } });
  for (const k of Object.keys(flags)) delete flags[k];
  Object.assign(flags, {
    bread: 0, hoop: 0, elevatorUses: 0,
    elevSeq: 0,          // 엘리베이터를 1→2→3→4층 차례로 탄 데까지 (4가 되면 옥상 버튼)
    roofOpen: false,     // 옥상(5층) 버튼이 생김
    // 프롤로그 (월요일 아침)
    talkedDad: false,    // 아침 먹으며 아빠와 얘기함
    calledBack: false,   // 밥 안 먹고 나가려다 아빠한테 불려옴
    sawAlbum: false,     // 장식장의 아빠 졸업앨범을 봄
    askedAlbum: false,   // 아빠에게 앨범에 대해 물어봄
    pushedDad: false,    // 앨범 얘기를 캐물음
    dadStory: false,     // 아빠가 중학교 때 얘기를 조금 해 줌 ("친구랑 추리소설")
    betLost: false,      // 상욱이와의 내기에서 짐 (교실 장면 끝)
    // 1장 (월요일 방과 후)
    afterSchool: false,  // 방과 후, 상욱이와 함께
    friendJoined: false, // 상욱이가 따라다님 (Q)
    triedDoor: false,    // 잠긴 교실 자물쇠를 봄
    checkedKeys: false,  // 행정실 열쇠함: 잠긴 교실 열쇠는 교감 보관
    inRoom: false,       // 다목적교실2 창문 → 운동장 쪽 난간 → 잠긴 교실 창문 → 잠긴 교실 안
    foundAlbum: false,   // 사물함에서 학급 앨범 (파인 사진, 아빠)
    tookAlbum: false,    // 앨범을 통째로 가져옴 (아니면 사진만 찍음)
    leftRoom: false,     // 잠긴 교실에서 나옴
    rumorOk: false,      // 상욱이에게 익명 게시판 글을 허락함
    mondayEvening: false,// 월요일 저녁, 집
    toldDad: false,      // 아빠에게 사진을 보여 줌
    day1Done: false,     // 1장 끝
    // 2장 「사라진 얼굴」
    ch2: false,          // 11월 17일 화요일 점심시간
    sawReport: false,    // 자료실: 추리동아리 활동 보고서 (정재민)
    tueEvening: false,   // 화요일 저녁, 집
    askedJaemin: false,  // 아빠에게 정재민을 물어봄
    bandDone: false,     // 동창 밴드에 메시지 (아무도 모른다)
    wed: false,          // 11월 18일 수요일 점심시간
    toBroadcast: false,  // 가은이가 방송실로 먼저 감
    heardTape: false,    // 1996년 사연 녹음을 들음
    decoded: false,      // 사연 해독 대결 승리: "앨범 내 얼굴 뒤"
    roomAgain: false,    // 앨범이 잠긴 교실에 있어서 방과 후 다시 들어가야 한다
    inRoom2: false,      // 두 번째로 잠긴 교실 안
    foundNote: false,    // 파인 사진 뒤에서 쪽지 원본 + 재민의 메모
    leftRoom2: false,    // 두 번째로 잠긴 교실에서 나옴
    rumorNote: false,    // 쪽지 얘기까지 익명 게시판에 올려도 된다고 함
    ch2Done: false,      // 2장 끝
    // 3장 「1996년의 시험」 — 11월 19일 목요일
    ch3: false,          // 목요일 1교시 국어
    memory: null,        // 지금 누구의 기억 속인지 ('suah' | 'gyogam'), 현실이면 null
    suahClass: false,    // 국어 시간: 판서의 ③ 꼬리 = 쪽지 글씨
    suahMet: false,      // 교무실: 쪽지를 보여 줌 → 이수아의 기억
    shHall: false,       // 기억 속: 복도의 허진 패거리 (부탁 → 협박으로 뒤집힘)
    shExam: false,       // 기억 속: 2교시 국어, 쪽지, 재민의 눈, 창밖을 보던 감독
    suahMemDone: false,  // 기억에서 돌아옴 (모순 2개)
    gotGuestbook: false, // 체육관 방명록: 허진의 서명
    suahWon: false,      // 필체 대조 승리
    suahTestify: false,  // 이수아 선생님이 금요일에 직접 말하겠다고 함
    gyogamSeen: false,   // 교감의 기억을 봤다 (감독표 대결 직전 재시작 지점)
    gyogamWon: false,    // 교감의 기억 + 감독표 대조 승리
    thuEvening: false,   // 목요일 저녁, 집
    dadRefused: false,   // 아빠가 말을 피함 (마음이 낮을 때)
    readDiary: false,    // 아빠 가방 속 일기를 몰래 읽음
    dadConfessed: false, // 아빠의 고백 (1996년 12월)
    dadComes: false,     // 아빠가 내일 기념식에 온다
    calledJaemin: false, // 해원경찰서 정재민 경위와 통화
    jaeminMaybe: false,  // 재민이 "기억해 둘게" (올 수도 있다)
    ch3Done: false,      // 3장 끝
    // 4장 「다시 열린 교실」 — 11월 20일 금요일
    ch4: false,          // 금요일 아침
    finalChoice: null,   // 'public' | 'private' | 'dad'
    ch4Room: false,      // 엔딩: 쇠사슬이 풀린 잠긴 교실
    // 이스터에그
    lockPokes: 0,        // 잠긴 교실 자물쇠를 건드린 횟수
    breakfastSkips: 0,   // 아침을 안 먹고 나가려던 횟수
    clockLooks: 0,       // 월요일 아침에 시계를 본 횟수
    lockerEgg: false,    // 사물함 앞에 가만히 서 있기 (교감 흉내)
    mythCaught: false,   // 가은이에게 지어낸 미신을 들킴
    myth5: false, myth6: false, myth7: false,   // 상욱이가 지어낸 미신 다섯·여섯·일곱
    myth8: false,        // 일곱 개를 다 모은 뒤 잠긴 교실 문 앞에서 들은 여덟 번째 미신
    sawCalendar: false, sawDec23: false,        // 잠긴 교실 달력을 한 번 더 보면 12월 23일
    dadAt: 'table',      // 집에서 아빠가 있는 자리 (DAD_SPOTS 의 키, 'gone' 이면 집에 없다)
    toldEunbi: false,    // 2장 수요일: 가은이에게 전부 털어놓음 → 금요일에 방송부 녹음을 틀어 준다
    fridayCheckpoint: false, // 금요일 작전 회의 직전 재시작 지점을 남겼다
    ending: 0,           // 1 다시 열린 교실 · 2 미스터리 추리동아리 · 3 소문 · 4 다시 잠긴 교실
  });
  companion.visible = false;
  companion.following = false;
  actors.length = 0;
  ambient = null;
  setPlayerLook(null);
  showPadlock(true);
  syncDad();
}

// 잠긴 교실 문의 자물쇠: 엔딩에서 쇠사슬이 풀리면 그림에서 뺀다
var PADLOCK = null;
function showPadlock(on) {
  const ps = FLOORS[3].props;
  PADLOCK = PADLOCK || ps.find(p => p.script === 'lockedDoor');
  for(let y=PADLOCK.y;y<PADLOCK.y+PADLOCK.h;y++) for(let x=PADLOCK.x;x<PADLOCK.x+PADLOCK.w;x++) FLOORS[3].map.setSolid(x,y,on);
  const i = ps.indexOf(PADLOCK);
  if (on && i < 0) ps.push(PADLOCK);
  if (!on && i >= 0) ps.splice(i, 1);
}

// ── 집 안의 아빠 ──
// 대사에서 "방으로 들어갔다", "싱크대로 갔다"고 하면 실제로 그 자리로 옮겨 간다.
// 맵의 npc 사물 하나를 flags.dadAt 에 맞는 자리로 옮겨 쓴다 (저장·불러오기에도 그대로 남는다)
const DAD_SPOTS = {
  table: { x: 21, y: 6, dir: 'down' },    // 식탁
  sink: { x: 25, y: 5, dir: 'up' },       // 부엌 싱크대 앞
  room: { x: 34, y: 9, dir: 'up' },       // 안방 (등을 돌리고 있다)
  living: { x: 27, y: 10, dir: 'down' },  // 거실 (검은 가방 근처)
  sofa: { x: 16, y: 9, dir: 'down' },     // 소파 앞
};
var DAD = null;
function syncDad() {
  const f = FLOORS.home;
  if (!DAD) {
    const prop = f.props.find(p => p.type === 'npc' && p.who === 'dad');
    DAD = { prop, spot: f.spots.find(s => s.prop === prop) };
  }
  const { prop, spot } = DAD, r = spot.ref;
  f.map.setSolid(r.x, r.y, false);
  const ip = f.props.indexOf(prop), is = f.spots.indexOf(spot);
  if (ip >= 0) f.props.splice(ip, 1);
  if (is >= 0) f.spots.splice(is, 1);
  const at = DAD_SPOTS[flags.dadAt];
  if (!at) return;   // 집에 없거나, 걸어가는 중 (그동안은 컷신용 인물이 대신 보인다)
  Object.assign(r, { x: at.x, y: at.y, dir: at.dir, who: dadLook() });
  Object.assign(prop, r, makeObjectSprite(r));
  spot.src = prop.canvas;
  spot.highlight = makeHighlight(prop.canvas);
  f.map.setSolid(r.x, r.y, true);
  f.props.push(prop);
  f.spots.push(spot);
}
// 금요일, 기념식에 가기로 한 아빠는 양복 차림
const dadLook = () => (flags.ch4 && flags.dadComes ? 'dadSuit' : 'dad');

// 아빠가 지금 자리에서 to 까지 걸어간다. path: [x, y, 초] … (발밑 위치, 타일 단위)
async function dadWalk(to, path) {
  const from = DAD_SPOTS[flags.dadAt] || DAD_SPOTS.table;
  flags.dadAt = 'walking';
  syncDad();
  flags.dadAt = to;   // 도중에 이야기가 끊겨도 도착한 것으로 친다
  const a = addActor(dadLook(), from.x + 0.5, from.y + 0.95, from.dir, 'home');
  for (const [x, y, sec] of path) await walkActor(a, x, y, sec);
  removeActor(a);
  syncDad();
}
const DAD_TO_ROOM = [[23.6, 6.95, 0.5], [23.6, 10.9, 0.8], [31, 10.9, 1.3], [34.5, 9.95, 0.8]];

// 사물에 붙지 않고 이야기로 얻는 단서 (수첩에는 처음부터 ??? 로 보인다)
// story: true — 조사로는 못 얻는다. 상욱이의 "여기 아직 안 본 게 있어" 힌트에서 뺀다
function storyClue(name, place, ...text) {
  const c = { name, text, place, found: false, story: true };
  CLUES.push(c);
  return c;
}
const ALBUM_CLUE = storyClue('파인 사진', '3층 · 잠긴 교실',
  '1996년 2학년 4반 학급 앨범. 어깨동무한 두 남학생.',
  '왼쪽 학생의 얼굴은 칼로 네모나게 파였다. 이름 칸도 긁혔다.',
  '오른쪽에서 웃는 건 열다섯 살의 아빠, "서준호".');
const ROLL_CLUE = storyClue('빈칸 하나', '3층 · 잠긴 교실',
  '앨범 맨 뒤의 반 명렬표. 서른여섯 명.',
  '"서준호" 바로 위 한 줄만 수정액으로 하얗게 지워져 있다.');

// 화면 색 (main.js 의 ambient)
const DUST = ['rgba(255,150,70,0.16)', 'rgba(30,20,12,0.38)'];   // 해 질 녘, 먼지 낀 잠긴 교실

// 2장 단서
const REPORT_CLUE = storyClue('추리동아리 활동 보고서', '1층 · 자료실',
  '「미스터리 추리동아리」 1996년 보고서. 부장 정재민, 기록 서준호. 규칙은 부장이 직접 썼다.',
  '규칙 하나, 답은 언제나 맨 앞에 있다. 둘, 증거 없이는 말하지 않는다. 셋, 친구를 버리지 않는다.',
  '12월 활동: "2학년 4반 기말고사 건 — 조사 중. 증거 확보.". 마지막 줄: "12월 20일. 부장 전학. 활동 중지."');
const BAND_CLUE = storyClue('동창들의 답장', '집 · 내 방',
  '대전동산중 졸업생 밴드. 정재민의 연락처를 아는 사람은 아무도 없었다.',
  '이동욱의 답장에 따르면 시험 때 무슨 일이 있었고, 이후 재민의 이야기는 금기였다.');
const TAPE_CLUE = storyClue('사연 녹음', '1층 · 방송실',
  '"96.12.18 점심 — 사연". 2학년 4반 J의 작별 사연.',
  '앨리스처럼 이상한 나라에 떨어진 기분이야. / 범인 찾기가 내 취미였던 거, 다들 알지? / 내가 이 학교를 떠나는 날은 금요일이야.',
  '얼마 안 됐지만 정말 즐거웠어. / 굴러다니던 추리소설은 동아리방에 두고 갈게. / 뒤돌아보지 말라는데, 자꾸 돌아보게 되네.',
  '"그리고 J에게. 우리 첫 번째 규칙, 잊지 마."');
const NOTE_CLUE = storyClue('쪽지 원본', '학급 앨범 · 파인 사진 뒤',
  '파인 사진 뒤, 앨범 대지 틈에 숨겨져 있던 작은 쪽지. 국어 기말고사 답이 깔끔한 글씨로 적혀 있다.',
  '뒷면엔 거친 글씨. "다음 시간도 똑같이. 안 하면 알지? — 허진"');
const MEMO_CLUE = storyClue('재민의 메모', '학급 앨범 · 파인 사진 뒤',
  '"1996.12.17 2교시 국어. 허진 책상 밑에서 주움. 답 글씨는 이수아. 수아는 협박당하고 있다."',
  '"담임 선생님께 말씀드렸지만 덮였다."',
  '"준호야, 이걸 찾았다면— 미안하다. 너까지 휘말리게 해서. 그리고 부탁한다. — J"');

// 3장 단서
const CONTRA_SH_THREAT = storyClue('모순: 친절한 부탁', '3장 · 이수아의 기억',
  '수아 선생님의 기억 속 진이에게 수아가 먼저 답을 보여 주겠다고 했다.',
  '…하지만 기억이 뒤집혔을 때, 진이는 사물함을 차며 "안 하면 알지?"라고 했다.');
const CONTRA_SH_WINDOW = storyClue('모순: 창밖을 보던 감독', '3장 · 이수아의 기억',
  '2교시 국어 시험 내내, 감독 권도윤 선생님은 창밖만 보고 있었다.',
  '맨 뒷자리의 재민도 본 쪽지를, 감독만 못 봤다.');
const GUEST_CLUE = storyClue('기념식 방명록', '1층 · 체육관',
  '"모교의 무궁한 발전을 기원합니다. — 동문회장 허진"',
  '비스듬히 누운 획. 갈고리처럼 꺾인 줄표.');
const CONTRA_GG_SEAT = storyClue('모순: 감독석의 담임', '3장 · 권도윤의 기억',
  '기록은 "10시 55분, 2층 복도". 그 시각 권도윤은 2학년 4반 감독석에 있었다.',
  '정재민은 맨 뒷자리에서 시험을 보고 있었다.');
const CONTRA_GG_GUEST = storyClue('모순: 그날 저녁의 손님', '3장 · 권도윤의 기억',
  '그날 저녁, 빈 교실에 학교운영위원장 허승원(허진의 아버지)이 찾아왔다.',
  '"기록은 이렇게 쓰시죠, 선생님."');
const CONFESSION = storyClue('교감의 자백', '2층 · 교무실',
  '권도윤 교감은 허진의 아버지 허승원의 지시로 폭행 기록을 거짓으로 썼다고 인정했다.');
const DAD_CLUE = storyClue('아빠의 고백', '집 · 아빠와의 대화',
  '12월 18일 옥상 계단에서 허진 패거리가 "너도 전학 가고 싶냐"고 협박했다.', '19일, 아빠는 담임 앞에서 "아무것도 못 봤어요"라고 했다.',
  '사연의 첫 글자를 알아챘지만, 앨범을 열지 않았다. 재민의 전화도 받지 않았다.');
const NEWS_CLUE = storyClue('정재민 경위 기사', '집 · 내 방',
  '"해원중 출신 정재민 경위, 10년 추적 끝에 보이스피싱 조직 검거" (2024년 지역 신문)',
  '"증거 없이는 말하지 않는다. 학창 시절 동아리 규칙이었죠."');

// ── 추리 대결 (experiment.js 의 '추리 노트' 화면) — 주장마다 대사와 단서 반응 ──
const EXPERIMENTS = {
  // 4장 금요일 — 동문회장 허진 (기념식 무대, 또는 무대 옆에서 단둘이)
  final: {
    title: '최종 반박',
    mini: 'rebut',
    miniHelp: 'W/S 단서 고르기 · F 들이밀기',
    portrait: 'hyungseok',
    prop: 'paper',
    speaker: '허진',
    claim: '"애들 장난을 협박으로 둔갑시켜? 누가 널 시켰니?"',
    source: '— 동문회장 허진 (1998년 졸업)',
    intro: [
      '허진이 여유롭게 웃고 있다. 30년 동안 한 번도 흔들린 적 없는 웃음.',
      '이제, 모든 단서를 꺼낼 차례다.',
    ],
    observe: [
      ['주장을 다시 듣는다.', '"애들 장난이었다. 협박? 그런 단어는 처음 듣는다."'],
      ['허진은 하나하나 빠져나갈 구멍을 준비해 왔다.', '쪽지, 글씨, 기록, 아버지… 하나씩 막아야 한다.'],
      ['먼저, 이 사람 손으로 쓴 그 쪽지부터. ([단서 제시])'],
    ],
    clues: {
      '쪽지 원본': {
        dmg: 25, unlock: true,
        text: [
          '쪽지 원본을 꺼내 들었다. 뒷면이 보이게.',
          { who: ME, text: '"다음 시간도 똑같이. 안 하면 알지? — 허진" 이게 장난이에요?' },
          '허진의 눈썹이 꿈틀했다. 이제 [추리]로 변명을 하나씩 무너뜨릴 수 있다!',
        ],
      },
      '재민의 메모': {
        dmg: 10,
        text: [{ who: ME, text: '"수아는 협박당하고 있다." 열다섯 살 정재민 씨가 남긴 기록이에요.' }],
      },
      '아빠의 고백': {
        dmg: 10,
        text: [{ who: ME, text: '"너도 전학 가고 싶냐." 옥상 계단에서 당신 패거리가 우리 아빠한테 한 말이에요.' }, { who: ME, text: '그 패거리가 누구 말을 듣고 움직였는지, 다들 알아요.' }, '허진이 처음으로 웃음을 멈췄다.'],
      },
      '교감의 자백': {
        dmg: 10,
        text: [{ who: ME, text: '교감 선생님이 직접 인정하셨어요. 거짓 기록을 쓰라고 지시한 사람이 누구인지요.' }],
      },
      '사연 녹음': {
        dmg: 5,
        text: [{ who: ME, text: '정재민 씨는 전학 가기 이틀 전, 암호로 증거 위치를 남겼어요. 왜 그렇게까지 해야 했을까요?' }],
      },
      '옥상 벽의 낙서': {
        dmg: 10,
        text: [
          { who: ME, text: '3층 중앙 계단 오른쪽 벽에 아직 남아 있어요. "너도 전학 가고 싶냐?"' },
          { who: ME, text: '30년이 지나도 안 지워진 그 말을, 누가 했을까요?' },
          '허진이 웃음을 잠깐 멈췄다.',
        ],
      },
      '정재민 경위 기사': {
        dmg: 5,
        text: [{ who: ME, text: '당신이 "폭력 학생"이라고 한 사람은, 지금 경찰이에요. 증거 없이는 말하지 않는.' }],
      },
    },
    wrongClue: name => [`내민 단서: 「${name}」`, '…허진이 코웃음을 쳤다. 이걸로는 안 된다.'],
    noTarget: ['어디서부터 무너뜨려야 할까.', '먼저, 이 사람이 직접 쓴 증거부터. ([단서 제시])'],
    expDone: ['이미 네 마디 변명을 모두 무너뜨렸다.'],
    notYet: ['아직 근거가 부족하다.', '성급했다. 허진은 아직 웃고 있다.'],
    broken: ['"애들 장난"의 신뢰도가 바닥났다.', '지금이라면… [반박]할 수 있다!'],
    taunts: ['학생, 명예훼손이 뭔지 알아?', '30년 전 종이 쪼가리로 뭘 하겠다는 거지?', '우리 변호사들이 이 장면을 아주 좋아하겠군.'],
    tauntsWeak: ['…그건, 그냥.', '아버지가… 아버지가 알아서 한 일이야.'],
    win: [
      { who: ME, text: '협박은 당신이 했고, 당신 아버지의 지시로 담임이 기록을 바꿨고, 침묵은 모두가 강요당했어요.' },
      { who: ME, text: '30년 전 그 교실에서 쫓겨나야 했던 건 정재민 씨가 아니었어요.' },
      '허진이 주먹을 쥐었다. 손등에 핏줄이 솟았다.',
      '「애들 장난이었다」를 반박했다!',
    ],
  },

  // 3장 목요일, 교무실 — 이수아 선생님의 30년 된 자책
  handwriting: {
    title: '필체 대조',
    mini: 'handwriting',
    miniHelp: 'A/D 견본·답 선택 · F 확정',
    portrait: 'suah98',
    prop: 'paper',
    speaker: '기억 속 수아',
    claim: '"진이는 시킨 적 없어. 내가 먼저 보여 줬어."',
    source: '— 이수아 (1996년 2학년 4반)',
    intro: [
      '기억 속 열다섯 살의 수아가 쪽지를 꼭 쥐고 있다.',
      '30년 동안, 이 아이는 모든 게 자기 탓이라고 말해 왔다.',
    ],
    observe: [
      ['주장을 다시 듣는다.', '"내가 먼저 보여 줬어. 진이는 걱정만 했어."'],
      ['쪽지는 두 면이다. 앞면엔 답, 뒷면엔 "다음 시간도 똑같이. 안 하면 알지?"', '앞면은 수아의 글씨다. 그럼 뒷면은?'],
      ['뒷면 글씨가 누구 것인지 증명하려면… 허진의 글씨 견본이 필요하다. ([단서 제시])'],
    ],
    clues: {
      '기념식 방명록': {
        dmg: 25, unlock: true,
        text: [
          '방명록 사진을 꺼냈다.',
          { who: ME, text: '어제 허진 회장이 체육관 방명록에 쓴 서명이에요. 비스듬한 획, 꺾인 줄표.' },
          '비교할 견본을 손에 넣었다. 이제 [추리]로 직접 맞춰 볼 수 있다!',
        ],
      },
      '쪽지 원본': {
        dmg: 15,
        text: [{ who: ME, text: '"안 하면 알지?" 이건 부탁이 아니에요. 협박이에요.' }, '수아가 쪽지를 뒤집어 쥐었다.'],
      },
      '재민의 메모': {
        dmg: 15,
        text: [{ who: ME, text: '"수아는 협박당하고 있다." 재민 씨는 그때 이미 알고 있었어요.' }],
      },
      '모순: 친절한 부탁': {
        dmg: 15,
        text: [{ who: ME, text: '선생님 기억 속에서도, 진이는 부탁하지 않았어요. 사물함을 찼어요.' }, '"…그건." 수아의 목소리가 갈라졌다.'],
      },
      '모순: 창밖을 보던 감독': {
        dmg: 5,
        text: [{ who: ME, text: '감독 선생님도 일부러 안 본 거예요. 혼자 막을 수 있는 일이 아니었어요.' }],
      },
    },
    wrongClue: name => [`내민 단서: 「${name}」`, '…이 주장과는 관계가 없다.'],
    noTarget: ['무엇과 비교해야 할지 모르겠다.', '허진의 글씨 견본이 있다면… ([단서 제시])'],
    expDone: ['이미 확인했다. 뒷면은 허진의 글씨다.'],
    notYet: ['아직 근거가 부족하다.', '성급했다. 수아는 아직 자기 탓이라고 믿고 있다.'],
    broken: ['"내가 먼저"의 신뢰도가 바닥났다.', '지금이라면… [반박]할 수 있다!'],
    taunts: ['내가 쓴 거야. 내 글씨잖아.', '진이는 걱정만 했어. 내가 먼저 도와준 거야.', '다 내 잘못이야. 그러니까 이제 그만해.'],
    tauntsWeak: ['…그 애 발소리가 아직도 들려.', '무서웠어. …무서웠다고 말하면, 뭐가 달라져?'],
    win: [
      { who: ME, text: '선생님은 먼저 보여 준 게 아니에요. 협박당한 거예요. 쪽지 뒷면이 그 증거예요.' },
      { who: ME, text: '30년 동안 선생님이 지고 있던 건, 선생님 잘못이 아니었어요.' },
      '기억 속 수아가 쪽지를 놓았다. 손이 더는 떨리지 않았다.',
      '「내가 먼저 보여 줬어」를 반박했다!',
    ],
  },

  // 3장 목요일, 교무실 — 권도윤 교감의 생활기록부
  timetable: {
    title: '감독표 대조',
    mini: 'timetable',
    miniHelp: '방향키 칸 고르기 · F 확정',
    portrait: 'gyogam98',
    prop: 'paper',
    speaker: '기억 속 권도윤',
    claim: '"정재민이 허진을 때렸다. 내가 직접 봤다."',
    source: '— 생활기록부 1996.12.17 (담임 권도윤)',
    intro: [
      '기억 속 젊은 권도윤이 생활기록부를 펼쳐 든다.',
      '"10시 55분, 2층 복도." 30년 동안 아무도 의심하지 않은 한 줄.',
    ],
    observe: [
      ['기록을 다시 읽는다.', '"1996년 12월 17일 10시 55분, 2층 복도에서 정재민이 허진을 폭행. 담임 직접 목격."'],
      ['12월 17일은 기말고사 둘째 날이다.', '시험 날 그 시각에, 모두 어디 있었을까?'],
      ['시험 시간표와 감독 배정이 적힌 표가 있다면… ([단서 제시])'],
    ],
    clues: {
      '기말고사 감독표': {
        dmg: 25, unlock: true,
        text: [
          '감독표를 펼쳤다. "1996학년도 2학기 기말고사 — 2학년 4반"',
          { who: ME, text: '시험 시간표와 감독 배정이 다 적혀 있어요. 선생님 이름도요.' },
          '기록의 시각을 맞춰 볼 수 있다. [추리]로 직접 확인하자!',
        ],
      },
      '모순: 감독석의 담임': {
        dmg: 15,
        text: [{ who: ME, text: '선생님 기억 속에서도, 그 시각 선생님은 감독석에 계셨어요.' }, '젊은 권도윤이 눈을 피했다.'],
      },
      '모순: 그날 저녁의 손님': {
        dmg: 15,
        text: [{ who: ME, text: '"기록은 이렇게 쓰시죠, 선생님." 그날 저녁, 누가 그 말을 했죠?' }],
      },
      '재민의 메모': {
        dmg: 10,
        text: [{ who: ME, text: '"담임 선생님께 말씀드렸지만 덮였다." 정재민 씨는 선생님한테 먼저 갔어요.' }],
      },
      '동창들의 답장': {
        dmg: 5,
        text: [{ who: ME, text: '"그 뒤로 걔 얘기 하면 안 되는 분위기였어요." 그 분위기, 누가 만든 거예요?' }],
      },
      '옥상 벽의 낙서': {
        dmg: 5,
        text: [{ who: ME, text: '"너도 전학 가고 싶냐?" 옥상 벽에 남은 말이에요. 아이들은 협박당하고 있었어요. 선생님은 몰랐어요?' }],
      },
    },
    wrongClue: name => [`내민 단서: 「${name}」`, '…이 기록과는 관계가 없다.'],
    noTarget: ['무엇과 맞춰 봐야 할지 모르겠다.', '그날의 시험 시간표가 있다면… ([단서 제시])'],
    expDone: ['이미 확인했다. 10시 55분은 3교시 시험 중이었다.'],
    notYet: ['아직 근거가 부족하다.', '성급했다. 기록은 아직 굳건하다.'],
    broken: ['"내가 직접 봤다"의 신뢰도가 바닥났다.', '지금이라면… [반박]할 수 있다!'],
    taunts: ['내가 담임이었다. 내 눈으로 봤어.', '기록은 기록이다. 30년간 아무도 문제 삼지 않았어.', '학생이 교사의 기록을 의심하는 건가?'],
    tauntsWeak: ['…10시 55분. 그래, 그때는…', '복도였어. 복도였을 거야…'],
    win: [
      { who: ME, text: '10시 55분, 선생님은 교실 감독석에 계셨어요. 정재민 씨는 시험을 보고 있었고요.' },
      { who: ME, text: '그 기록은 본 걸 쓴 게 아니라, 받아 적은 거예요. 그날 저녁 찾아온 사람이 불러 주는 대로.' },
      '젊은 권도윤의 손에서 생활기록부가 떨어졌다.',
      '「내가 직접 봤다」를 반박했다!',
    ],
  },

  // 2장 수요일, 방송실 — 1996년 12월 18일 점심 방송의 사연
  acrostic: {
    title: '사연 해독',
    mini: 'acrostic',
    miniHelp: 'A/D 읽는 법 · W/S 순서 · F 확정',
    portrait: 'dj98',
    prop: 'tape',
    speaker: '1996년 방송부 DJ',
    claim: '"그냥 평범한 작별 인사였어."',
    source: '— 1996.12.18 점심 방송',
    intro: [
      '낡은 녹음기에서 지지직거리는 목소리가 흘러나온다. 30년 전 점심시간.',
      '기억 속 방송부 DJ가 카세트테이프를 흔든다. 별것 아닌 사연이었다고.',
      '[첫 추리 대결] [관찰]로 힌트 찾기 → [단서 제시]로 [추리] 열기 → 신뢰도가 0이 되면 [반박]!',
    ],
    observe: [
      ['사연을 다시 떠올린다.', '여섯 문장. 말투가 이상하게 딱딱 끊긴다. 한 문장, 한 문장.'],
      ['마지막 인사가 걸린다.', '"J에게. 우리 첫 번째 규칙, 잊지 마."', '평범한 작별 인사에 왜 "규칙" 얘기를 할까?'],
      ['첫 번째 규칙… 동아리 규칙이라면 어딘가 적혀 있을 것이다. ([단서 제시])'],
    ],
    clues: {
      '추리동아리 활동 보고서': {
        dmg: 25, unlock: true,
        text: [
          '활동 보고서를 펼쳤다.',
          { who: ME, text: '추리동아리 규칙 하나. "답은 언제나 맨 앞에 있다."' },
          { who: ME, text: '"J에게"의 J는 준호, 우리 아빠예요. 규칙을 잊지 말라는 건… 맨 앞을 읽으라는 거예요.' },
          '읽는 법을 알아냈다. 이제 [추리]로 직접 풀 수 있다!',
        ],
      },
      '동창들의 답장': {
        dmg: 15,
        text: [
          { who: ME, text: '"그때 학교에서 무슨 일 있었잖아요. 시험 때." 동창이 그랬어요.' },
          { who: ME, text: '평범한 전학이 아니었어요. 그 뒤로 이름도 꺼내면 안 되는 분위기였대요.' },
          'DJ가 카세트테이프를 쥔 손을 멈칫했다.',
        ],
      },
      '1996년 달력': {
        dmg: 10,
        text: [
          { who: ME, text: '방송은 12월 18일. 달력의 "J 마지막 날"은 12월 20일.' },
          { who: ME, text: '떠나기 이틀 전에, 친구한테 꼭 남겨야 할 말이 있었던 거예요.' },
        ],
      },
      '파인 사진': {
        dmg: 15,
        text: [
          { who: ME, text: '평범하게 전학 간 사람이면, 앨범 사진이 왜 칼로 파여 있어요?' },
          '"…그건 나도 몰라." DJ의 목소리가 작아졌다.',
        ],
      },
      '빈칸 하나': {
        dmg: 10,
        text: [{ who: ME, text: '명렬표에서도 이름이 지워졌어요. 누군가 이 사람을 없었던 일로 만들려고 했어요.' }],
      },
      '1996년 학교신문': {
        dmg: 10,
        text: [
          { who: ME, text: '학교신문에도 나와요. 이 사연은 전학을 앞둔 J가 보낸 거예요.' },
          { who: ME, text: '그리고 바로 그 뒤에 추리동아리가 활동을 멈췄어요. 평범한 작별이면 왜 동아리까지 멈춰요?' },
          'DJ가 대답 대신 헤드폰을 만지작거렸다.',
        ],
      },
      '책상의 J & J': {
        dmg: 5,
        text: [{ who: ME, text: '"J & J — 추리동아리 영원히." 이 사연은 두 사람만 아는 말로 쓰였어요.' }],
      },
      '사연 녹음': {
        dmg: 0, hint: true,
        text: ['녹음을 다시 들려줬다.', '이건 분석할 대상이야. 규칙이 적힌 다른 기록을 찾아보자.'],
      },
    },
    wrongClue: name => [`내민 단서: 「${name}」`, '…이 사연과는 관계가 없다.'],
    noTarget: ['어떻게 읽어야 할지 모르겠다.', '"첫 번째 규칙"이 뭔지 먼저 알아내자. ([단서 제시])'],
    expDone: ['이미 풀었다. "앨범 내 얼굴 뒤."'],
    notYet: ['아직 근거가 부족하다.', '보고서 말고도 전학이나 사라진 이름을 뒷받침할 단서를 더 제시하자.'],
    broken: ['"평범한 작별 인사"의 신뢰도가 바닥났다.', '지금이라면… [반박]할 수 있다!'],
    taunts: ['전학 가는 애들 사연, 일주일에 세 통은 왔어.', '그냥 감성 터진 중딩 편지야.', '숨은 뜻? 추리소설을 너무 많이 봤네.'],
    tauntsWeak: ['…그러고 보니 그 애, 사연 낼 때 표정이 이상했어.', '읽는 내내 누군가한테 말하는 것 같긴 했어…'],
    win: [
      { who: ME, text: '이건 작별 인사가 아니라 암호예요. 추리동아리 규칙대로, 맨 앞 글자만 읽으면 돼요.' },
      { who: ME, text: '"앨범 내 얼굴 뒤." 정재민 씨는 증거를 앨범 속 자기 사진 뒤에 숨겼어요.' },
      { who: ME, text: '얼굴을 판 건 누가 미워해서가 아니에요. 본인이 숨길 자리를 만든 거예요.' },
      'DJ의 손에서 카세트테이프가 툭 떨어졌다.',
      '「평범한 작별 인사」를 반박했다!',
    ],
  },
};

// 기억 속 (1996년): 빛바랜 사진 색
const PAST = ['rgba(200,160,90,0.20)', 'rgba(30,24,40,0.10)'];
const MEMORY_LOOK = { suah: 'suah98', gyogam: 'gyogam98' };

// 누군가의 기억으로: 상욱·현재 인물은 사라지고, 지후는 그 사람이 된다
function beginMemory(who, where, at) {
  ambient = PAST;
  actors.length = 0;
  companion.following = false;
  companion.visible = false;
  flags.memory = who;
  setPlayerLook(MEMORY_LOOK[who]);
  setFloor(where, at);
  addMemoryActors();
}

// 시험 때만 책상 36개를 촘촘히 배치한다. 평소에는 수아가 통로를 걸을 수 있다.
function seatExamClass(asSuah) {
  actors.length = 0;
  camFocus = { x: 47 * TILE, y: 27.6 * TILE };
  const special = { 20: 'suah98', 26: 'hyungseok98', 29: 'junho98', 35: 'jaemin98' };
  for (let i = 0; i < 36; i++) {
    const row = Math.floor(i / 6);
    const x = EXAM_COLUMNS[i % 6] + .5;
    const y = EXAM_ROWS[Math.floor(row / 2)] + 1 + row % 2;
    if (asSuah && i === 20) {
      Object.assign(player, { x: x * TILE, y: y * TILE, dir: 'up' });
    } else {
      addActor(special[i] || 'student98', x, y, 'up', 'p2').seated = true;
    }
  }
  if (asSuah) addActor('gyogam98', 48.5, 22.8, 'down', 'p2');
}

// 기억 속에 처음부터 있는 사람들
function addMemoryActors() {
  if (flags.memory !== 'suah') return;
  for (const [x, y] of [[42, 24.2], [44, 26.2], [48, 24.2], [50, 28.2], [42, 28.2]]) addActor('student98', x, y, 'up', 'p2');
  addActor('junho98', 51.6, 28.2, 'left', 'p2');
  addActor('jaemin98', 51.6, 29.5, 'left', 'p2');
  if (!flags.shHall) {
    addActor('hyungseok98', 41.5, 17.4, 'down', 'p2');
    addActor('gang98', 40.2, 17.9, 'right', 'p2');
    addActor('gang98', 42.8, 17.9, 'left', 'p2');
  } else {
    addActor('hyungseok98', 44, 28.2, 'up', 'p2');
  }
}

// 기억에서 현재로
function endMemory() {
  flags.memory = null;
  actors.length = 0;
  setPlayerLook(null);
  ambient = sceneAmbient();
}

// 장면마다 화면 색 (저장을 불러올 때도 쓴다)
function sceneAmbient() {
  if (flags.memory) return PAST;
  if (flags.ch3) return flags.thuEvening ? EVENING : null;
  if (flags.ch2) {
    if (flags.inRoom2 && !flags.leftRoom2) return DUST;
    if (flags.roomAgain && !flags.ch2Done) return DUSK;
    if (flags.tueEvening && !flags.wed) return EVENING;
    return null;
  }
  if (flags.mondayEvening) return EVENING;
  if (flags.inRoom && !flags.leftRoom) return DUST;
  return flags.afterSchool ? DUSK : null;
}

resetFlags();

// ── 스크립트에서 쓰는 도구 ──
// 이야기가 새로 시작되거나 건너뛰면(storyRun 이 바뀌면) say·wait 다음에서 STOP 을 던져 스크립트를 끊는다
const STOP = Symbol('stop');
const alive = run => { if (run !== storyRun) throw STOP; };
const say = (...pages) => { const run = storyRun; return openDialog(pages).then(() => alive(run)); };
// 선택지: 마지막 페이지에서 options 중 하나를 고르면 그 번호로 끝난다
const choose = (pages, options) => {
  const run = storyRun;
  return new Promise(r => openDialog(pages, { options, index: 0, onPick: r })).then(i => { alive(run); return i; });
};
const wait = sec => { const run = storyRun; return new Promise(r => setTimeout(r, sec * 1000)).then(() => alive(run)); };
const fadeAsync = action => new Promise(r => fadeTo(action, r));
const fadeInAsync = () => new Promise(r => fadeIn(r));
// 어두워진 채로 멈춘다 (장 제목 카드 등을 띄울 때)
const fadeBlack = () => new Promise(r => fadeTo(() => { fade.dir = 0; r(); }));

const HOME_START = { x: 5, y: 8, dir: 'down' };       // 침대 옆
const HOME_DOOR = { x: 20, y: 18.5, dir: 'up' };      // 집 현관 (저녁에 돌아오면)
const BUS_SEAT = { x: 13.5, y: 4.95, dir: 'up' };     // 창가 자리
const CLASS_SEAT = { x: 45.9, y: 13.4, dir: 'up' };     // 2학년 4반 뒷줄 통로
const ROOM_LAND = { x: 113, y: 4.8, dir: 'down' };
const COMMON_BACK = { x: 109, y: 4.8, dir: 'down' };
async function crossRail(back) {
  const scene = railScene = { t:0, back };
  try {
    for(let i=0;i<=84;i++) { scene.t=i/84; await wait(1/60); }
  } finally { if(railScene===scene) railScene=null; }
}

const hasClue = name => CLUES.some(c => c.name === name && c.found);
const giveClue = (c, msg = `새 단서: ${c.name}  ${notebookHint()}`) => {
  if (c.found) return;
  c.found = true;
  lastClue = c;
  Toast.show(msg, clueImage(c.name));
};

// 방과 후: 노을, 상욱이가 따라다닌다
function setupAfterSchool(where = 3, at = CLASS_SEAT) {
  ambient = DUSK;
  actors.length = 0;
  flags.friendJoined = true;
  companion.visible = true;
  companion.following = true;
  setFloor(where, at);
}

// 금요일 오전 10시, 체육관 기념식: 무대엔 허진과 교감, 객석엔 학생들, 교사석엔 이수아 선생님, (온다면) 뒤쪽에 아빠
function setupCeremony() {
  ambient = null;
  actors.length = 0;
  companion.visible = true;
  companion.following = false;
  setFloor(1, { x: 98.5, y: 68.5, dir: 'up' });
  camFocus = { x: 98.5 * TILE, y: 64 * TILE };
  Object.assign(companion, { floor: 1, x: 100 * TILE, y: 68.6 * TILE, dir: 'up' });
  addActor('hyungseok', 99.5, 59.7, 'down', 1);   // 무대 앞 (무대 그림에 가리지 않게)
  addActor('gyogam', 96, 59.7, 'down', 1);
  for (const [x, y] of [[91.5,63.5], [93.5,63.5], [95.5,63.5], [101.5,63.5], [103.5,63.5], [105.5,63.5], [92.5,65.5], [94.5,65.5], [96.5,65.5], [100.5,65.5], [102.5,65.5], [104.5,65.5]]) {
    addActor(['student1', 'student2', 'student3'][Math.floor(x + y) % 3], x, y, 'up', 1);
  }
  addActor('eunbi', 107.5, 61.5, 'left', 1);
  addActor('suah', 89, 62.5, 'right', 1);
  if (flags.dadComes) addActor('dadSuit', 94.5, 69.5, 'up', 1);
}

// 낮 장면 (점심시간 등): 상욱이가 따라다닌다. amb: 화면 색 (없으면 null)
function setupDay(where, at, amb = null) {
  ambient = amb;
  actors.length = 0;
  flags.friendJoined = true;
  companion.visible = true;
  companion.following = true;
  setFloor(where, at);
}

// 인물(상욱 또는 컷신용 NPC)을 (x, y)까지 sec초 동안 걷게 (타일 단위)
async function walkActor(a, x, y, sec) {
  const sx = a.x, sy = a.y, ex = x * TILE, ey = y * TILE;
  const animKey = a === player ? 'scriptAnim' : 'anim';
  a.dir = Math.abs(ex - sx) > Math.abs(ey - sy) ? (ex > sx ? 'right' : 'left') : (ey > sy ? 'down' : 'up');
  a.moving = true;
  a[animKey] = FRAME_TIME;
  const steps = Math.max(1, Math.round(sec * 60));
  try {
    for (let i = 1; i <= steps; i++) {
      a.x = sx + (ex - sx) * i / steps;
      a.y = sy + (ey - sy) * i / steps;
      a[animKey] += 1 / 60;
      await wait(1 / 60);
    }
  } finally {
    a.moving = false;
    a[animKey] = 0;
  }
}
const walkCompanion = (x, y, sec) => walkActor(companion, x, y, sec);

// 이야기가 새로 시작되거나 개발자 메뉴로 건너뛰면 번호가 바뀐다 → 진행 중이던 스크립트는 멈춘다
let storyRun = 0;

// 컷신: 실행 중엔 플레이어가 못 움직인다
async function runScript(name, arg) {
  if (cutscene) return;
  cutscene = true;
  const run = storyRun;
  try {
    await SCRIPTS[name](arg);
  } catch (e) {
    if (e !== STOP) throw e;
  } finally {
    if (run === storyRun) cutscene = false;
  }
}

// 왼쪽 위 "지금 하고 있는 일" — 할 일 한 줄 + 상욱이가 어디 있는지
function statusLines() {
  const lines = [];
  const here = floor.map.n;
  let doing = null;
  if (flags.memory === 'suah') {
    return [{ text: '이수아의 기억 — 1996년 12월 17일' }, { text: flags.shHall ? '2교시 시작 — 내 자리로' : '쉬는 시간 — 잠깐 복도로 나가자' }];
  }
  if (flags.memory) return [{ text: '1996년 — 기억 속' }];
  if (flags.ending) return [];
  if (flags.ch4) doing = '11월 20일 금요일 — 개교기념식';
  else if (flags.ch3Done) doing = '…내일은 기념식';
  else if (flags.ch3) doing = ch3Doing();
  else if (flags.ch2Done) doing = '3장 「1996년의 시험」';
  else if (flags.ch2) doing = ch2Doing();
  else if (flags.mondayEvening) doing = '저녁 — 아빠한테 물어볼까';
  else if (flags.leftRoom) doing = '1층 현관에서 집에 가기 선택';
  else if (flags.foundAlbum) doing = '잠긴 교실 왼쪽 위 창문으로 빠져나가기';
  else if (flags.inRoom) doing = '잠긴 교실 안 둘러보기 — 인증샷 찍을 만한 것';
  else if (flags.checkedKeys) doing = '3층 다목적교실2 운동장 쪽 창문 → 난간 → 잠긴 교실';
  else if (flags.triedDoor) doing = '1층 행정실에서 잠긴 교실 열쇠 확인하기';
  else if (flags.afterSchool) doing = '내기 벌칙 — 3층 잠긴 교실에 들어가기';
  else if (here === 'home') doing = flags.talkedDad ? '현관으로 나가서 등교하기' : '거실 식탁에서 아빠에게 아침 인사';
  else if (here === 'bus') doing = '학교 가는 중';
  if (doing) lines.push({ text: doing });
  if (companion.following) lines.push({ text: '상욱이와 동행 중', key: 'Q', kind: 'friend' });
  return lines;
}

// 전체 지도(M)에 노란 점으로 찍을 "지금 가야 할 곳" — { floor, x, y } (타일), 없으면 null
function mapMarker() {
  const at = (floor, x, y) => ({ floor, x, y });
  if (flags.memory === 'suah' && flags.shHall) return at('p2', EXAM_COLUMNS[2], EXAM_ROWS[1]);
  if (flags.memory || flags.ch4 || !flags.afterSchool) return null;
  if ((flags.inRoom && !flags.leftRoom && flags.foundAlbum) ||
      (flags.inRoom2 && !flags.leftRoom2 && flags.foundNote)) return at(3, 113, 4);
  if (flags.ch3) {
    if (flags.thuEvening) return null;
    if (flags.gyogamSeen && !flags.gyogamWon) return at(2, 76, 9);     // 교무실 (감독표 대조)
    if (flags.gotGuestbook && !flags.suahWon) return at(2, 76, 9);     // 교무실
    if (flags.suahMemDone && !flags.gotGuestbook) return at(1, 93, 60); // 체육관 방명록
    if (flags.suahClass && !flags.suahMet) return at(2, 76, 9);
    return null;
  }
  if (flags.ch2) {
    if (flags.roomAgain && !flags.inRoom2) return at(3, 109, 4);       // 다목적교실2 창문
    if (flags.toBroadcast && !flags.heardTape) return at(1, 73, 42);   // 방송실
    if (!flags.sawReport) return at(1, 29, 26);                        // 자료실
    return null;
  }
  if (flags.mondayEvening) return null;
  if (flags.leftRoom) return at(1, 60, 45);                            // 현관
  if (flags.inRoom) return null;
  if (flags.checkedKeys) return at(3, 109, 4);                         // 다목적교실2 창문 (열쇠함부터 봤어도)
  if (!flags.triedDoor) return at(3, 122, 15);                          // 잠긴 교실 문
  return at(1, 41, 36);                                                // 행정실 열쇠함
}

// 3장에서 지금 할 일
function ch3Doing() {
  if (flags.calledJaemin) return '…내일은 기념식';
  if (flags.dadConfessed) return '내 방 책상 — 해원중 정재민 찾아보기';
  if (flags.dadRefused && !flags.readDiary) return '안방에서 메모 보여 주기 또는 거실 가방 확인';
  if (flags.thuEvening) return '저녁 — 아빠와 이야기하기';
  if (flags.gyogamSeen && !flags.gyogamWon) return '2층 제1연구실(교무실) — 교감 선생님과 감독표 대조';
  if (flags.gotGuestbook && !flags.suahWon) return '2층 제1연구실(교무실) — 수아 선생님께 필체 대조';
  if (flags.suahMemDone) return '체육관 — 기념식 방명록 (허진의 글씨)';
  if (flags.suahClass) return '2층 제1연구실(교무실) — 이수아 선생님 찾아가기';
  return '1교시 국어';
}

// 2장에서 지금 할 일
function ch2Doing() {
  if (flags.foundNote && flags.inRoom2 && !flags.leftRoom2) return '잠긴 교실 왼쪽 위 창문으로 나가기';
  if (flags.foundNote) return '상욱이와 이야기하기';
  if (flags.inRoom2) return '잠긴 교실 사물함 — 앨범 속 파인 사진 뒤';
  if (flags.roomAgain) return '앨범은 잠긴 교실에 — 3층 다목적교실2 운동장 쪽 창문으로 다시';
  if (flags.decoded) return '앨범 내 얼굴 뒤';
  if (flags.toBroadcast) return '1층 방송실 — 자료 캐비닛 조사하기';
  if (flags.wed) return '수요일 점심시간';
  if (flags.bandDone) return '…자자';
  if (flags.askedJaemin) return '내 방 책상 — 아빠의 중학교 동창 찾아보기';
  if (flags.tueEvening) return '저녁 — 아빠에게 정재민에 대해 묻기';
  if (flags.sawReport) return '오후 수업';
  return '1층 서쪽 자료실 — 1996년 기록';
}

// 지금 장면에 맞는 배경음악 (main.js 가 매 프레임 묻는다 — audio.js 가 바뀔 때만 넘어간다)
function musicTrack() {
  if (Zombie.active) return 'tension';   // 옥상 좀비 게임
  // 완전 처음(타이틀)부터 1장 방과 후 노을 전까지는 원래 곡
  if (titleEl.classList.contains('show') || !flags.afterSchool) return 'original';
  if (Experiment.isOpen) return 'tension';
  if (flags.ending) return 'home';
  if (flags.memory) return 'memory';
  const here = floor.map.n;
  if (here === 'home') return ambient === EVENING ? 'home' : 'day';
  if (flags.ch4 && here === 1) return 'ceremony';
  if (ambient === DUST || ambient === DUSK) return 'mystery';
  return 'day';
}

// 단서를 새로 찾을 때마다 (대사가 끝난 뒤)
function onClueFound() {}

// ── 타이틀 · 날짜 화면 ──
const titleEl = document.getElementById('title');
const chapterEl = document.getElementById('chapter');

// 아무 키나 (개발자 메뉴 키 ` 는 빼고), 패드에선 화면 터치
function waitAnyKey() {
  return new Promise(r => {
    const onKey = e => {
      if (e.target?.id === 'touch-restore' || e.target?.id === 'dev-indicator' || portraitTouch.matches || DevMenu.isOpen || e.code === 'Backquote') return;
      removeEventListener('keydown', onKey);
      removeEventListener('pointerdown', onKey);
      r();
    };
    addEventListener('keydown', onKey);
    addEventListener('pointerdown', onKey);
  });
}


function saveScene() {
  if (!Save.checkpoint({floor:floor.map.n,x:player.x/TILE,y:player.y/TILE,dir:player.dir}))
    Save.warn('재시작 지점을 저장하지 못했습니다.');
}
function missingRoomClues() {
  return CLUES.filter(c => c.place === '3층 · 잠긴 교실' && !c.story && !c.found);
}

// 이스터에그: 엔딩 다섯(숨은 에필로그 포함)을 모두 보면 타이틀이 바뀐다
// (첫 타이틀은 save.js 가 읽히기 전에 뜨므로, 문서를 다 읽은 뒤에 한 번 더 확인한다)
function markTitleComplete() {
  const all = typeof Progress !== 'undefined' && Progress.count >= 5;
  titleEl.classList.toggle('complete', all);
  titleEl.querySelector('.tt-sub').textContent = all ? '다시 열린 교실' : '사라진 교실';
}
addEventListener('DOMContentLoaded', markTitleComplete);

async function showTitle() {
  markTitleComplete();
  // 휴대폰·태블릿은 키보드가 없으니 "화면을 눌러"
  const touchy = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  titleEl.querySelector('.tt-press').textContent = touchy ? '화면을 눌러 시작하세요' : '아무 키나 누르세요';
  titleEl.classList.add('show');
  await waitAnyKey();
  titleEl.classList.remove('show');
  document.getElementById('storage-warning').hidden = true;
  await wait(0.6);
}

async function showChapter(text, sec) {
  chapterEl.textContent = text;
  chapterEl.classList.add('show');
  await wait(Math.max(1.2, sec * 0.7));
  chapterEl.classList.remove('show');
  await wait(0.35);
}

// ── 스크립트 ──
const SCRIPTS = {
  // ───────── 프롤로그: 월요일 아침 ─────────
  async wakeUp() {
    await showChapter('프롤로그\n내기', 2.2);
    await showChapter('2026년 11월 16일 월요일\n오전 7시 40분', 2.2);
    await fadeInAsync();
    await wait(0.4);
    await say(
      '삐비빅— 삐비빅—',
      '…알람 소리에 눈을 떴다.',
      '씻고 나오니 벌써 12분이 지났다. 부엌에서 달그락거리는 소리가 들린다.',
    );
  },

  // 아빠 (식탁)
  async dad() {
    if (flags.ch3) return SCRIPTS.dadThu();
    if (flags.ch2) return SCRIPTS.dadTue();
    if (flags.mondayEvening) return SCRIPTS.dadEvening();
    if (!flags.talkedDad) {
      flags.talkedDad = true;
      await say(flags.calledBack
        ? { who: '아빠', text: '아침 거르면 3교시부터 머리 안 돌아간다. 앉아.' }
        : { who: '아빠', text: '일어났어? 국 식는다, 얼른 앉아.' });
      await say(
        { who: ME, text: '잘 먹겠습니다.' },
        '김치찌개에 계란프라이. 아빠는 맞은편에서 휴대폰으로 뉴스를 넘긴다.',
        { who: '아빠', text: '기말고사 한 달도 안 남았지? 공부는 좀 하고 있고?' },
        { who: ME, text: '…하고 있어. 대충.' },
        { who: '아빠', text: '대충은. 아빠 때는 동산중 시험이 엄청 어려웠어.' },
      );
      // 선택 (집 ①): 아빠의 학교 얘기 — 아빠의 마음
      const ask = await choose(['아빠가 "아빠 때"라는 말을 꺼내는 건 드문 일이다.'],
        ['"아빠 학교 다닐 때 얘기 해 줘."', '"…알았어, 할게."']) === 0;
      if (ask) {
        addHeart('dad', 1);
        flags.dadStory = true;
        await say(
          { who: ME, text: '아빠 학교 다닐 때 얘기 해 줘. 아빠도 대전동산중이었잖아.' },
          { who: '아빠', text: '얘기랄 게 있나. 공부하고… 친구랑 맨날 추리소설 돌려 읽고.' },
          { who: ME, text: '친구? 아빠, 중학교 때 친한 친구가 있었어? 한 번도 못 봤는데.' },
          '아빠가 숟가락을 내려놓았다.',
          { who: '아빠', text: '…있었지. 옛날 얘기야. 얼른 먹어.' },
        );
      } else {
        await say({ who: ME, text: '…알았어, 할게.' }, { who: '아빠', text: '그래. 학생은 공부가 남는 거다.' });
      }
      if (flags.sawAlbum) await SCRIPTS.askAlbum();
    } else if (flags.sawAlbum && !flags.askedAlbum) {
      await SCRIPTS.askAlbum();
    } else {
      await say(flags.dadAt === 'sink'
        ? { who: '아빠', text: '…얼른 가. 버스 놓친다.' }
        : { who: '아빠', text: '다 먹었으면 얼른 가. 버스 놓친다.' });
    }
  },

  // 아빠의 졸업앨범에 대해 묻기
  async askAlbum() {
    flags.askedAlbum = true;
    await say(
      { who: ME, text: '아빠, 장식장에 있는 졸업앨범 봤는데.' },
      { who: ME, text: '왜 아빠 사진은 다 혼자 찍은 거야? 친구랑 찍은 사진이 하나도 없던데.' },
      '휴대폰을 넘기던 아빠의 손가락이 멈췄다.',
      { who: '아빠', text: '……사진 찍는 거 싫어했어, 아빠가.' },
    );
    // 선택 (집 ②): 캐물을지, 넘어갈지 — 아빠의 마음
    const patient = await choose(['…이상하다. 지금은 가족사진 찍을 때마다 제일 신나 하는데.'],
      ['"…그렇구나."', '"에이, 아빠 사진 찍는 거 좋아하잖아."']) === 0;
    flags.pushedDad = !patient;
    if (patient) {
      addHeart('dad', 1);
      await say({ who: ME, text: '…그렇구나.' }, { who: '아빠', text: '…버스 시간 다 됐다. 얼른 가.' });
    } else {
      await say(
        { who: ME, text: '에이, 아빠 사진 찍는 거 좋아하잖아. 맨날 가족사진 찍자고 하면서.' },
        { who: '아빠', text: '지후야.' },
        { who: '아빠', text: '…늦겠다.' },
      );
      await dadWalk('sink', [[23.6, 6.95, 0.5], [25.5, 5.95, 0.6]]);
      await say('아빠는 일어나서 빈 그릇을 싱크대로 가져갔다. 등만 보인다.');
    }
  },

  async examBoard() {
    const days = flags.ch4 ? 19 : flags.ch3 ? 20 : flags.wed ? 21 : flags.ch2 ? 22 : 23;
    await say(`2학년 게시판. "기말고사 D-${days}"`);
  },

  // 집 거실 시계
  async homeClock() {
    if (flags.ch4) await say('금요일 아침. 오늘이 기념식이다.');
    else if (flags.thuEvening) await say('목요일 밤. 내일이면 기념식이다.');
    else if (flags.tueEvening && !flags.wed) await say('밤 10시 30분.', '…30년 전에도 이 시간은 똑같이 흘렀겠지.');
    else if (flags.mondayEvening) await say('밤 9시 10분.');
    else {
      flags.clockLooks++;
      if (flags.clockLooks === 3) await say('7시 52분.', '…아까도 7시 52분이었는데.');
      else if (flags.clockLooks === 5) await say('7시 52분.', '…시계가 멈춘 게 아니다. 내가 서 있는 거다.');
      else if (flags.clockLooks > 5) await say('7시 52분.', '…이 집의 시간은 내가 현관을 나서야 흐르는 것 같다.');
      else await say('7시 52분.', '…버스 시간이 빠듯하다.');
    }
  },

  // 현관으로 나가기 → 버스 → 교실
  async leaveHome() {
    if (flags.mondayEvening) {
      player.y -= 10;
      player.dir = 'up';
      await say('…이 시간에 나가 봐야 갈 데도 없다.');
      return;
    }
    if (!flags.talkedDad) {
      player.y -= 10;
      player.dir = 'up';
      flags.breakfastSkips++;
      if (!flags.calledBack) {
        flags.calledBack = true;
        await say({ who: '아빠', text: '서지후! 아침은 먹고 가야지!' }, { who: ME, text: '아, 맞다…' });
        return;
      }
      if (flags.breakfastSkips < 5) {
        await say({ who: '아빠', text: ['밥은 먹고 가라니까.', '국 다 식는다.', '…너 진짜 안 먹을 거야?'][flags.breakfastSkips - 2] });
        return;
      }
      // 다섯 번째: 아빠가 진다. 아침을 거르고 나간다 (아빠와의 아침 대화는 놓친다)
      await say(
        { who: '아빠', text: '…알아서 해라.' },
        '아빠가 한숨을 쉬더니, 식빵 한 장을 던져 줬다. 얼른 받아 입에 물었다.',
        { who: '아빠', text: '고집은 누굴 닮아서.' },
      );
      flags.talkedDad = true;
    }
    if (flags.talkedDad && flags.sawAlbum && !flags.askedAlbum &&
        await choose(['졸업앨범 얘기를 아빠한테 물어볼까?'], ['물어본다', '그냥 나간다']) === 0) await SCRIPTS.askAlbum();
    await say({ who: ME, text: flags.breakfastSkips >= 5 ? '다녀오겠스읍니다! (식빵을 문 채로)' : '다녀오겠습니다!' }, flags.dadAt === 'sink' ? '아빠는 돌아보지 않고 손만 들어 보였다.' : { who: '아빠', text: '그래. 차 조심하고.' });
    await fadeAsync(() => setFloor('bus', BUS_SEAT));
    await wait(1.2);
    await say('버스 창밖으로 익숙한 동네가 흘러간다.');
    if (flags.askedAlbum) {
      await say('…혼자만 찍힌 졸업앨범.', flags.pushedDad ? '"지후야." 아빠 목소리가 이상하게 낮았다.' : '그땐 정말 사진이 싫었던 걸까.');
    } else if (flags.dadStory) {
      await say('"친구랑 맨날 추리소설 돌려 읽고."', '아빠한테 그런 친구가 있었다니. 지금은 왜 한 번도 안 만나는 걸까.');
    } else {
      await say('기말고사까지 23일.', '…생각하지 말자.');
    }
    await wait(0.6);
    await say({ who: '안내 방송', text: '이번 정류장은 대전동산중학교, 대전동산중학교입니다.' });
    await fadeAsync(() => {
      setFloor(3, CLASS_SEAT);
      addActor('dolsoe', 48.5, 13.4, 'left', 3);
      addActor('eunbi', 45.9, 10.8, 'down', 3);
      addActor('student1', 42.8, 8.6, 'up', 3);
      addActor('student3', 48.6, 8.6, 'up', 3);
    });
    await SCRIPTS.classroom();
  },

  // 2학년 4반 — 미신 수다와 내기
  async classroom() {
    await wait(0.4);
    await say(
      '8시 10분, 2학년 4반. 조회 전이라 교실이 시끄럽다.',
      { who: FRIEND, text: '서지후! 너 그거 알아? 잠긴 교실 얘기.' },
      '변상욱. 덩치는 반에서 제일 큰데 겁은 나보다 많다.',
      { who: FRIEND, text: '어제 익명 게시판에 또 올라왔다니까? 밤에 그 교실에서 누가 중얼거리는 소리가 들렸대.' },
      { who: '가은', text: '그거 방과 후 수업 끝난 3학년 선배들이 지어낸 거야.' },
      '이가은. 같은 반, 방송부. 미신 얘기만 나오면 팩트 체크를 한다.',
      { who: FRIEND, text: '아니거든? 잠긴 교실 7대 미신, 내가 정리했어. 들어 봐.' },
      { who: FRIEND, text: '하나, 밤마다 그 교실에서 말소리가 들린다.' },
      { who: FRIEND, text: '둘, 칠판 구석 글씨가 아무리 지워도 안 지워진다.' },
      { who: FRIEND, text: '셋, 그 안에 얼굴 파인 사진이 있는데, 그걸 본 사람은 전학 간다.' },
      { who: FRIEND, text: '넷, 문을 건드리면 교감 선생님이 나타난다.' },
      { who: ME, text: '…넷은 미신이 아니라 그냥 교감쌤이 부지런한 거잖아.' },
      { who: FRIEND, text: '다섯부터는 아직 못 정했어.' },
      { who: '가은', text: '방송부 선배 말로는, 옛날에 무슨 일이 있고 그 문은 삼십 년째 잠겨 있대.' },
      { who: FRIEND, text: '…지후야. 우리 내기할래? 가위바위보. 진 사람이 방과 후에 들어가서 인증샷 찍어 오기.' },
    );
    const pick = await choose(['상욱이가 주먹을 내민다.'], ['가위', '바위', '보']);
    const mine = ['가위', '바위', '보'][pick];
    const his = ['바위', '보', '가위'][pick];
    await say(
      { who: FRIEND, text: '가위, 바위— 보!' },
      `나는 ${mine}. 상욱이는… 한 박자 늦게 ${his}.`,
      { who: ME, text: '야, 너 방금 늦게 냈잖아!' },
      { who: FRIEND, text: '안 늦었는데? 가은아, 늦었어?' },
      { who: '가은', text: '…나는 못 봤어.' },
      { who: FRIEND, text: '봐! 진 사람이 들어가는 거다. 오늘 방과 후!' },
      { who: ME, text: '…너도 같이 가. 망은 봐 줘야 할 거 아냐.' },
      { who: FRIEND, text: '어, 어? 나, 나는 밖에서… 아, 알았어. 같이 가 줄게.' },
    );
    flags.betLost = true;
    Sound.sfx('chime');
    await say('딩동댕동—', { who: '가은', text: '조회 시작한다. 둘 다 자리에 앉아.' });
    await fadeBlack();
    actors.length = 0;
    await SCRIPTS.ch1Start();
  },

  // 1장 시작: 방과 후 (타이틀의 '장 고르기'도 여기서 시작한다)
  async ch1Start() {
    Progress.chapter(1);
    await showChapter('1장\n잠긴 교실', 2.4);
    await showChapter('같은 날, 방과 후\n오후 4시 20분', 2.2);
    setupAfterSchool(3, CLASS_SEAT);
    flags.afterSchool = true;
    await fadeInAsync();
    await say(
      '교실엔 우리 둘만 남았다. 창밖으로 해가 기울고 있다.',
      { who: FRIEND, text: '…진짜 가는 거야?' },
      { who: ME, text: '내기 하자고 한 사람이 누군데.' },
      { who: FRIEND, text: '그, 그렇지. 3층 동쪽으로 가면 2-5반 지나 다목적교실2 옆이야. 거긴 몇 년째 아무도 못 들어간대.' },
    );
    saveScene();
  },

  // ───────── 1장: 잠긴 교실 ─────────

  // 잠긴 교실 문의 자물쇠
  async lockedDoor() {
    if (flags.inRoom2 && !flags.leftRoom2) {
      await say('문틈으로 새 쇠사슬이 보인다. 나갈 땐 창문이다.');
      return;
    }
    if (!(flags.inRoom && !flags.leftRoom) && mythEightReady()) return SCRIPTS.mythEight();
    if (!flags.afterSchool) {
      await say('문에 자물쇠가 채워져 있다. "잠긴 교실 — 관계자 외 출입금지"');
      return;
    }
    if (flags.leftRoom) {
      await say('자물쇠는 여전히 채워져 있다.', '…안에서 본 걸 생각하면 이 문이 다르게 보인다.');
      return SCRIPTS.lockEgg();
    }
    if (flags.inRoom) {
      await say('안쪽에서 보니 문틈으로 쇠사슬이 보인다. 이쪽으로는 못 나간다.', '…나갈 때도 창문이다.');
      return;
    }
    const first = !flags.triedDoor;
    flags.triedDoor = true;
    Sound.sfx('lock');
    await say(
      '쇠사슬이 문고리를 두 바퀴 감고, 커다란 자물쇠가 채워져 있다.',
      '종이가 붙어 있다. "잠긴 교실 — 관계자 외 출입금지. 열쇠는 교감 보관"',
      '자물쇠는 녹슬었는데 쇠사슬은 반짝인다. …누가 최근에 새로 감았다.',
    );
    if (first && !flags.checkedKeys) {
      await say(
        { who: FRIEND, text: '거 봐, 미신 넷. 문 건드렸으니까 이제 교감쌤 나타난다?' },
        { who: ME, text: '행정실 열쇠함에 혹시 예비 열쇠가 있지 않을까?' },
        { who: FRIEND, text: '1층 행정실. 지금 직원분들 퇴근 준비하실 시간이야.' },
      );
    }
    await SCRIPTS.lockEgg();
  },

  async lockEgg() {
    flags.lockPokes++;
    if (flags.lockPokes === 5) {
      await say({ who: FRIEND, text: '그만 건드려! 미신 넷 까먹었어? 다섯 번째야, 다섯 번째!' });
    } else if (flags.lockPokes === 10) {
      await say(
        '옆에 예전에 쓰던 번호 자물쇠도 덜렁 매달려 있다.',
        { who: ME, text: '…설마 이 번호는 아니겠지.' },
        '돌려 봤다. 꿈쩍도 안 한다.',
        { who: FRIEND, text: '그 번호는 또 어디서 났어?' },
        { who: ME, text: '몰라. 그냥 머릿속에 떠올랐어.' },
      );
    }
  },

  // 1층 행정실 열쇠함
  async keyBox() {
    if (!flags.afterSchool || flags.leftRoom) {
      await say('벽에 붙은 열쇠함. 잠긴 교실 열쇠 자리는 비어 있다.');
      return;
    }
    if (flags.checkedKeys) {
      await say('"3층 잠긴 교실" 고리만 비어 있다. "교감 보관 — 무단 출입 시 징계"');
      return;
    }
    if (!flags.triedDoor) await say({ who: FRIEND, text: '문도 안 보고 열쇠부터 찾게? 아까 지나가며 봤는데 쇠사슬까지 걸려 있더라.' });
    flags.checkedKeys = true;
    await say(
      '행정실 직원분들은 벌써 퇴근했다. 열쇠함 문이 살짝 열려 있다.',
      '"2-1", "2-2", "과학실", "방송실"… 고리마다 열쇠가 걸려 있다.',
      '"3층 잠긴 교실" 고리만 비어 있다. 이름표에 볼펜 글씨.',
      '"교감 보관 — 무단 출입 시 징계"',
      { who: FRIEND, text: '…잠긴 교실 열쇠를 교감쌤이 직접 갖고 다닌다고? 대체 왜?' },
      { who: ME, text: '잠긴 교실에 뭐가 있길래.' },
      { who: FRIEND, text: '…야, 그냥 포기할까? 매점 빵은 내가 살게.' },
      { who: ME, text: '…아니. 이제 진짜 궁금해졌어.' },
      { who: FRIEND, text: '아, 하나 있긴 해. 3층 다목적교실2에 운동장 쪽으로 난 창문 있잖아.' },
      { who: FRIEND, text: '그 창밖 난간이 잠긴 교실 창문까지 이어져 있대.' },
    );
  },

  // 3층 다목적교실2 창문
  async communityWindow() {
    if (flags.roomAgain && !flags.inRoom2) return SCRIPTS.backToRoom();
    if (!flags.afterSchool || flags.leftRoom) {
      await say('다목적교실2 창밖으로 운동장이 내려다보인다. 난간 끝에 먼지 낀 창문이 보인다.');
      return;
    }
    if (!flags.checkedKeys) {
      await say('창문을 열자 난간 끝에 먼지 낀 창문이 보인다. 잠긴 교실 창문이다.', '…설마 여기로?', { who: FRIEND, text: '열쇠부터 찾아보자. 창문 넘는 건 진짜 최후의 수단이야.' });
      return;
    }
    const go = await choose(['운동장 쪽 창문을 넘어 난간을 잡고 잠긴 교실로 건너갈까? 들키면 진짜 끝이다.'], ['창문을 넘는다', '…조금만 더 생각한다']) === 0;
    if (!go) return;
    await say(
      '창문을 넘자 운동장의 함성이 멀어졌다. 난간을 잡은 손에 힘이 들어갔다.',
      { who: FRIEND, text: '야, 나도 같이 가!' },
      '잠긴 교실 창문… 걸쇠가 녹슬어서 제대로 안 잠겨 있다.',
      '끼이익—',
    );
    flags.inRoom = true;
    await crossRail(false);
    await fadeAsync(() => {
      setFloor(3, ROOM_LAND);
      ambient = DUST;
    });
    await say(
      '먼지 냄새. 오래된 나무 냄새. 해 질 녘 빛이 먼지 사이로 기울어 들어온다.',
      '뒤에서 상욱이도 간신히 창틀을 넘어왔다. 칠판도, 사물함도, 책상도 그대로다. 마치 어제까지 누가 수업을 들은 것 같다.',
      { who: FRIEND, text: '으아아… 나 진짜 들어왔어. 지후야, 사진만 빨리 찍고 나가자.' },
      { who: ME, text: '…잠깐만. 좀 둘러보고.' },
    );
  },

  // 잠긴 교실 사물함 — 학급 앨범
  async album() {
    if (flags.inRoom2) return flags.foundNote ? say('파인 사진 뒤의 틈은 이제 비어 있다.') : SCRIPTS.findNote();
    if (flags.foundAlbum) {
      await say(flags.tookAlbum ? '사물함은 비어 있다. 앨범은 가방 안에 있다.' : '사물함 안에 학급 앨범이 그대로 꽂혀 있다.', '파인 사진은… 다시 보고 싶지 않다.');
      return;
    }
    await say(
      '뒤쪽 사물함. 번호표가 누렇게 바랬다.',
      '다른 칸은 다 비었는데, 맨 끝 칸 하나만 문이 덜 닫혀 있다.',
      '안에 두꺼운 앨범이 한 권 꽂혀 있다.',
      '"1996 대전동산중 2학년 4반 — 우리들의 1년"',
      { who: FRIEND, text: '…1996년? 우리 태어나기도 전이잖아.' },
      '앨범을 펼쳤다. 소풍, 체육대회, 교실에서 장난치는 사진들.',
      '…그리고 한 장.',
      '쉬는 시간, 이 교실. 두 남학생이 책상에 앉아 어깨동무를 하고 있다.',
      '왼쪽 학생의 얼굴은… 칼로 네모나게 파여 나갔다.',
      { who: FRIEND, text: '야, 야, 야… 미신 셋. 얼굴 파인 사진. 진짜 있잖아…!' },
      '사진 밑 이름 칸도 날카로운 걸로 긁혀 있다.',
      '그리고 오른쪽에서 웃고 있는 학생은…',
      '……',
      { who: ME, text: '…아빠?' },
      { who: FRIEND, text: '뭐?' },
      { who: ME, text: '오른쪽. 우리 아빠야. 이름도… "서준호". 아빠 이름이야.' },
      { who: FRIEND, text: '너네 아빠가 이 반이었다고? 이 교실에?' },
    );
    if (flags.sawAlbum) await say('집에 있던 졸업앨범은 3학년 때였지. 이건 그 전해 사진이구나.');
    giveClue(ALBUM_CLUE);
    await say(
      '앨범 맨 뒤에 반 명렬표가 있다. 서른여섯 명.',
      '"서준호" 바로 위, 한 줄만 수정액으로 하얗게 지워져 있다.',
    );
    giveClue(ROLL_CLUE);
    flags.foundAlbum = true;
    addEvidence(1);
    await SCRIPTS.gyogamComes();
  },

  // 교감 선생님이 문을 연다
  async gyogamComes() {
    await wait(0.6);
    Sound.sfx('step');
    await wait(0.5);
    Sound.sfx('step');
    await say('…저벅. 저벅.', '복도에서 발소리가 다가온다.', { who: FRIEND, text: '(…미, 미신 넷!)' });
    await fadeAsync(() => {
      camFocus = { x: 118 * TILE, y: 9.6 * TILE };
      player.x = 115.5 * TILE;
      player.y = 4.9 * TILE;
      player.dir = 'down';
      Object.assign(companion, { x: 114.5 * TILE, y: 4.9 * TILE, dir: 'down', floor: 3 });
      trail = [{ x: companion.x, y: companion.y }, { x: player.x, y: player.y }];
    });
    await say('쌓아 둔 책상 더미 뒤로 몸을 숨겼다.');
    Sound.sfx('lock');
    await wait(0.6);
    showPadlock(false);
    const g = addActor('gyogam', 122.5, 15.5, 'up', 3);
    await walkActor(g, 122.5, 11.4, 1.2);
    await say('회색 양복 차림. 권도윤 교감 선생님이다.');
    await walkActor(g, 118, 11.4, 0.85);
    g.dir = 'down';
    await wait(0.8);
    await say(
      '교감 선생님이 사물함 앞에 멈췄다.',
      { who: '교감', text: '…아직 그대로군.' },
    );
    await wait(0.6);
    g.dir = 'up';
    await say('교감 선생님이 고개를 들어 칠판 쪽을 본다.', '바닥 먼지 위에… 우리 발자국이.');
    await wait(0.6);
    await say('지이잉— 교감 선생님의 휴대폰이 울렸다.', { who: '교감', text: '네, 회장님. …네, 금요일 기념식 준비는 다 됐습니다. 걱정 마십시오.' });
    await walkActor(g, 122.5, 11.4, 0.85);
    await walkActor(g, 122.5, 15.5, 1);
    removeActor(g);
    camFocus = null;
    showPadlock(true);
    Sound.sfx('lock');
    await say(
      '철컥. 자물쇠 채우는 소리.',
      { who: FRIEND, text: '……나, 나 숨 쉬어도 돼?' },
      { who: ME, text: '앨범은 내가 들고 있었잖아. 뭘 보고 그대로라고 한 거지?' },
      { who: FRIEND, text: '몰라! 그리고 "회장님"은 또 누구야. 지후야, 나가자, 제발.' },
    );
    // 선택 (1장 끝): 앨범을 가져갈지 — 증거
    const take = await choose(['찰칵. 상욱이가 파인 사진과 명렬표를 찍었다. 나한테도 보내 줬다.'], ['앨범을 통째로 가져간다', '사진과 명렬표만 남기고 앨범은 돌려놓는다']) === 0;
    flags.tookAlbum = take;
    if (take) {
      addEvidence(1);
      await say(
        '앨범을 가방에 넣었다.',
        { who: FRIEND, text: '그거 가져가도 돼? 교감쌤이 "아직 그대로"인지 확인하러 왔었잖아…' },
        { who: ME, text: '…그러니까 가져가는 거야. 아빠한테 물어봐야겠어.' },
      );
    } else {
      await say(
        '앨범은 제자리에 꽂아 두었다.',
        { who: FRIEND, text: '잘했어. 없어진 거 알면 큰일 나.' },
      );
    }
    await say({ who: FRIEND, text: '왼쪽 위 창문! 들어온 데로 나가자!' });
  },

  // 잠긴 교실 창문으로 나가기
  async roomWindow() {
    if (flags.inRoom2 && !flags.leftRoom2) return SCRIPTS.leaveRoom2();
    if (!flags.inRoom || flags.leftRoom) {
      await say('먼지 낀 창문.');
      return;
    }
    if (!flags.foundAlbum) {
      await say({ who: FRIEND, text: '벌써? 인증샷은 찍어야지. 그게 내기잖아.' }, { who: FRIEND, text: '…아까 사물함 하나 문이 덜 닫혀 있던데.' });
      return;
    }
    if (missingRoomClues().length && await choose(['아직 안 살펴본 물건이 있다. 나갈까?'], ['나간다', '더 둘러본다'])) return;
    flags.leftRoom = true;
    await say('다시 난간을 따라 다목적교실2로. 이번엔 하나도 떨리지 않았다.', '머릿속이 사진으로 꽉 차 있어서.');
    await crossRail(true);
    await fadeAsync(() => {
      ambient = DUSK;
      setFloor(3, COMMON_BACK);
    });
    await say(
      { who: FRIEND, text: '…근데 지후야. 그 사진. 너네 아빠 옆에 얼굴 파인 사람 말이야.' },
      { who: FRIEND, text: '어깨동무까지 했으면 엄청 친한 사이잖아. 근데 누가 왜 얼굴을 칼로 팠을까.' },
      { who: ME, text: '…명렬표에서도 지워져 있었어. 아빠 바로 위 한 줄.' },
      { who: FRIEND, text: '…이거 미신 아니다. 진짜 무슨 일이 있었던 거야.' },
      { who: FRIEND, text: '야, 이거 익명 게시판에 올리면 난리 난다. "잠긴 교실 진짜 들어가 봄 (사진 있음)". 올려도 돼?' },
    );
    // 선택: 익명 게시판 글 — 소문
    const ok = await choose(['상욱이가 벌써 휴대폰을 꺼내 들었다.'], ['"…아직 안 돼. 우리 아빠도 나와."', '"…마음대로 해."']) === 1;
    flags.rumorOk = ok;
    if (ok) {
      addRumor(2);
      await say(
        { who: ME, text: '…마음대로 해. 내기는 내기니까.' },
        { who: FRIEND, text: '오케이! 얼굴은 다 가리고 올릴게. 걱정 마.' },
        '…걱정이 된다.',
      );
    } else {
      await say(
        { who: ME, text: '아직 안 돼. 그 사진, 우리 아빠도 나와.' },
        { who: FRIEND, text: '…아, 맞네. 미안. 알았어, 입 꾹.' },
        { who: FRIEND, text: '대신 뭔지 알게 되면 나한테 제일 먼저 말해 줘야 돼.' },
      );
    }
    await say({ who: FRIEND, text: '1층 현관 화살표 앞에서 조사 버튼으로 ‘집에 가기’를 고르자.' });
  },

  // 1층 현관을 나서면
  async schoolExit() {
    if (!flags.leftRoom || flags.ch2 || flags.mondayEvening) return;
    if (await choose(['오늘은 집에 돌아갈까?'], ['집에 간다', '더 둘러본다'])) return;
    await say({ who: FRIEND, text: '내일 보자. …너네 아빠한테 물어보면 나한테도 알려 줘.' });
    await fadeAsync(() => {
      flags.mondayEvening = true;
      flags.dadAt = 'table';
      companion.visible = false;
      companion.following = false;
      ambient = EVENING;
      setFloor('home', HOME_DOOR);
    });
    await say('저녁 9시. 아빠는 식탁에서 노트북을 보고 있다.', flags.tookAlbum ? '가방 속 앨범이 돌덩이처럼 무겁다.' : '휴대폰 속 사진이 자꾸 떠오른다.');
  },

  // 월요일 저녁: 아빠에게 사진을 보여 줄지
  async dadEvening() {
    if (flags.day1Done || flags.toldDad) {
      await say('아빠는 노트북을 덮은 채 가만히 앉아 있다.');
      return;
    }
    await say('상욱이랑 저녁까지 먹고 오니 벌써 아홉 시가 넘었다.', { who: '아빠', text: '왔어? 밥은?' }, { who: ME, text: '먹었어. …아빠.' });
    const show = await choose(['물어볼까. 1996년 2학년 4반.'], ['사진을 보여 준다', '"…아니야, 아무것도."']) === 0;
    if (!show) {
      await say(
        { who: ME, text: '…아니야, 아무것도.' },
        { who: '아빠', text: '싱겁긴. 얼른 씻고 자.' },
        '…말하지 못했다.',
      );
      await SCRIPTS.endDay1();
      return;
    }
    flags.toldDad = true;
    await say(
      { who: ME, text: '아빠, 중학교 때 2학년 4반이었어?' },
      { who: '아빠', text: '…그건 어떻게 알아?' },
      flags.tookAlbum ? '가방에서 앨범을 꺼내 파인 사진을 펼쳤다.' : '휴대폰으로 찍은 사진을 내밀었다.',
      '아빠의 얼굴에서 핏기가 빠져나갔다.',
      { who: '아빠', text: '…이걸 어디서.' },
      { who: ME, text: '우리 학교 3층에 잠긴 교실 있잖아. 거기 사물함에 있었어.' },
      { who: '아빠', text: '그 교실에 들어갔어?' },
      '처음 듣는 목소리였다. 화난 것도 아니고, 무서워하는 것 같았다.',
      { who: ME, text: '…아빠 옆에 있는 사람, 누구야? 누가 얼굴을 이렇게…' },
      { who: '아빠', text: '…………' },
      { who: '아빠', text: '친구. 오래전에… 연락이 끊긴.' },
      { who: '아빠', text: '누가 그랬는지는 아빠도 몰라.' },
    );
    const gentle = await choose(['아빠는 사진에서 눈을 떼지 못한다.'], ['"…알았어. 더 안 물을게."', '"이름이 뭔데? 왜 연락이 끊겼어?"']) === 0;
    if (gentle) {
      addHeart('dad', 1);
      await say(
        { who: ME, text: '…알았어. 오늘은 더 안 물을게.' },
        { who: '아빠', text: '……고맙다.' },
        { who: '아빠', text: '그 교실엔… 다시 들어가지 마라. 부탁이야.' },
      );
      await dadWalk('room', DAD_TO_ROOM);
      await say('아빠는 방으로 들어갔다. 문틈으로 오래도록 불빛이 새어 나왔다.');
    } else {
      flags.pushedDad = true;
      flags.pressedMonday = true;
      await say(
        { who: ME, text: '이름이 뭔데? 왜 연락이 끊겼어? 명렬표에서도 지워져 있었다고.' },
        { who: '아빠', text: '지후야. 그만.' },
        { who: '아빠', text: '…다 지난 일이야. 그 교실엔 다시 들어가지 마.' },
      );
      await dadWalk('room', DAD_TO_ROOM);
      await say('아빠는 노트북을 덮고 방으로 들어가 버렸다.');
    }
    await SCRIPTS.endDay1();
  },

  async endDay1() {
    await say(
      '…방에 누워 천장을 봤다.',
      '얼굴이 파인 사진. 지워진 이름. "아직 그대로군."', flags.toldDad ? '그리고 하얗게 질린 아빠의 얼굴.' : '그리고 끝내 물어보지 못한 아빠.',
      '미신 셋. 얼굴 파인 사진을 본 사람은 전학 간다.',
      '…그 사람은, 어디로 간 걸까.',
    );
    flags.day1Done = true;
    await fadeBlack();
    await showChapter('1장 「잠긴 교실」 끝', 2.4);
    await SCRIPTS.ch2Start();
  },

  // ───────── 2장 「사라진 얼굴」 ─────────

  // 1층 방송실 캐비닛 (방송부 자료)
  async broadcastCabinet() {
    if (flags.toBroadcast && !flags.heardTape) return SCRIPTS.broadcastRoom();
    if (flags.heardTape) await say('1990년대 녹음 칸. "96.12 점심 — 사연" 자리만 비어 있다. 녹음기에 들어 있으니까.');
    else await say('철제 캐비닛. 문에 "방송부 자료 — 1990년대"라고 적혀 있다.', '잠겨 있다. 방송부 열쇠가 있어야 한다.');
  },

  // 화요일 점심, 2학년 4반
  async ch2Start() {
    Progress.chapter(2);
    await showChapter('2장\n사라진 얼굴', 2.4);
    await showChapter('11월 17일 화요일\n점심시간', 2.2);
    flags.ch2 = true;
    setupDay(3, CLASS_SEAT);
    addActor('student1', 42.8, 8.6, 'up', 3);
    addActor('student2', 48.6, 10.6, 'up', 3);
    await fadeInAsync();
    if (flags.rumorOk) {
      await say(
        { who: FRIEND, text: '지후야, 이거 봐. 다른 학교 애들한테까지 퍼졌어. 조회수 3천 넘었어!' },
        '"[잠긴 교실 진짜 들어가 봄] 얼굴 파인 사진 실존함 (사진 있음)"',
        '얼굴과 이름은 가렸지만 파인 자국과 앨범 표지는 그대로였다.',
        '댓글: "합성 아님?" "미신 셋 실화냐" "나 그 옆 다목적교실2 쓰는데 이제 못 감"',
        '그때, 교실 스피커가 지직거렸다.',
        { who: '교내 방송', text: '교감입니다. 어제 방과 후 3층 잠긴 교실에 무단으로 들어간 학생은, 오늘 중으로 교무실로 오기 바랍니다.' },
        { who: FRIEND, text: '……' },
        { who: FRIEND, text: '…글, 지금 지울게.' },
        { who: ME, text: '…이미 늦었어. 교감쌤도 본 거야.' },
      );
    } else {
      await say(
        { who: FRIEND, text: '지후야. 어제 그거… 나 진짜 아무한테도 말 안 했다?' },
        { who: ME, text: '…고마워.' },
      );
    }
    await say(
      { who: FRIEND, text: flags.toldDad ? '그래서, 아빠는 뭐래?' : '그래서, 아빠한테 물어봤어?' },
      flags.toldDad
        ? { who: ME, text: '"친구. 오래전에 연락이 끊긴." …그게 다야. 이름도 안 알려 줬어.' }
        : { who: ME, text: '…못 물어봤어. 아빠 얼굴 보니까 말이 안 나오더라.' },
      { who: FRIEND, text: '흠. 그럼 이름부터 알아내야겠네. 얼굴 파인 사람.' },
      { who: FRIEND, text: '1996년이면… 아! 동아리 활동 보고서. 1층 자료실에 없어진 동아리 서류가 다 쌓여 있대.' },
      hasClue('1996년 학교신문') ? { who: FRIEND, text: '학교신문에 나온 그 동아리부터 찾아보자.' } : hasClue('칠판 구석의 글씨')
        ? { who: FRIEND, text: '칠판의 "미스터리 추리동아리"가 동아리 이름이면, 거기 있을 거야.' }
        : { who: FRIEND, text: '그 교실 쓰던 사람들이 무슨 동아리였는지 알면, 거기 이름이 있을 거야.' },
    );
    saveScene();
  },

  // 1층 자료실 — 추리동아리 활동 보고서
  async reportShelf() {
    if (!flags.ch2) {
      await say('없어진 동아리들의 활동 보고서철이 꽂혀 있다.', '먼지가 너무 쌓여서 지금은 손대고 싶지 않다.');
      return;
    }
    if (flags.sawReport) {
      await say('「미스터리 추리동아리」 보고서철. 마지막 줄이 자꾸 눈에 밟힌다.', '"12월 20일. 부장 전학. 활동 중지."');
      return;
    }
    flags.sawReport = true;
    await say(
      '보고서철이 연도별로 꽂혀 있다. 천문부, 문예부, 바둑부… 전부 없어진 동아리들이다.',
      '"1996" 칸 맨 끝에 얇은 파일 하나.',
      '"「미스터리 추리동아리」 — 1996학년도 활동 보고서"',
      { who: FRIEND, text: '찾았다…!' },
      '첫 장, 부원 명단. "부장: 2학년 4반 정재민 / 기록: 2학년 4반 서준호" — 부원은 둘뿐이다.',
      '그 아래 붙은 동아리 사진. 두 남학생이 책상에 앉아 어깨동무를 하고 있다.',
      '앨범의 그 사진과 똑같은 자세. 그런데 이번엔… 왼쪽 학생의 얼굴이 있다.',
      '동그란 안경. 장난기 가득한 웃음. 정재민.',
      { who: ME, text: '…이 사람이었구나.' },
      '다음 장. 손글씨로 적힌 규칙.',
      '"추리동아리 규칙. 하나, 답은 언제나 맨 앞에 있다. 둘, 증거 없이는 말하지 않는다. 셋, 친구를 버리지 않는다."',
      '활동 기록. "10월 — 「사라진 체육복」 해결. 11월 — 「급식 우유 미스터리」 해결."',
      '"12월 — 「2학년 4반 기말고사 건」 조사 중. 증거 확보."',
      '그리고 마지막 줄. 아빠 글씨다. 꾹꾹 눌러 쓴, 흔들린 글씨.',
      '"12월 20일. 부장 전학. 활동 중지."',
    );
    await say('규칙 아래 작은 서명. 부장 정재민이 직접 쓴 글이다.');
    giveClue(REPORT_CLUE);
    addEvidence(1);
    await say(
      hasClue('책상의 J & J')
        ? { who: FRIEND, text: '…J & J. 재민이랑 준호. 책상에 새긴 거, 너네 아빠랑 이 사람이었어.' }
        : { who: FRIEND, text: '…재민이랑 준호. 둘 다 J네. 너네 아빠랑 이 사람, 단짝이었나 봐.' },
      hasClue('1996년 달력')
        ? { who: FRIEND, text: '달력의 "J 마지막 날"도. 12월 20일. 이 사람이 전학 간 날이야.' }
        : { who: FRIEND, text: '12월 20일에 전학… 겨울방학도 되기 전에 갑자기 떠난 거네.' },
      { who: ME, text: '"기말고사 건"을 조사하다가… 갑자기 전학.' },
      { who: FRIEND, text: '셋, 친구를 버리지 않는다… 근데 너네 아빠는 이 사람 얘기를 안 하잖아.' },
      { who: ME, text: '……' },
    );
    Sound.sfx('chime');
    await say('딩동댕동— 점심시간이 끝났다.', { who: FRIEND, text: '일단 수업 들어가자. 오늘 저녁엔 꼭 물어봐. 이제 이름을 알잖아.' });
    await fadeBlack();
    actors.length = 0;
    await showChapter('그날 저녁', 1.8);
    flags.tueEvening = true;
    flags.dadAt = 'table';
    companion.visible = companion.following = false;
    ambient = EVENING;
    setFloor('home', HOME_DOOR);
    await fadeInAsync();
    await say('아빠는 식탁에서 노트북을 보고 있다.', '…정재민. 그 이름을 꺼내 봐야 한다.');
  },

  // 화요일 저녁: 아빠에게 정재민을 묻는다
  async dadTue() {
    if (!flags.tueEvening || flags.wed) {
      await say({ who: '아빠', text: '…응?' });
      return;
    }
    if (flags.askedJaemin) {
      await say(flags.dadAt === 'room'
        ? '아빠는 침대 앞에 등을 돌리고 서 있다. …지금은 말을 걸 수 없다.'
        : '아빠는 닫힌 노트북 위에 손을 얹은 채 가만히 있다.');
      return;
    }
    if (!flags.toldDad) await say('어제 꺼내지 못한 사진을 아빠에게 보여 줬다.', { who: ME, text: '학교 잠긴 교실에서 찾은 학급 앨범이야.' });
    flags.askedJaemin = true;
    await say(
      { who: ME, text: '아빠. 정재민이 누구야?' },
      '타자를 치던 손이 멈췄다.',
      { who: '아빠', text: '…그 이름은 어디서.' },
      { who: ME, text: '학교 자료실에서 찾았어. 추리동아리 활동 보고서. 부장 정재민, 기록 서준호.' },
      { who: ME, text: '앨범에서 얼굴이 파인 사람, 그 사람이지?' },
      { who: '아빠', text: '……' },
      { who: '아빠', text: '초등학교 때부터 친구였어. 중학교도 같이 왔고. 맨날 붙어 다녔지.' },
      { who: '아빠', text: '추리소설 돌려 읽고, 쓸데없는 사건 쫓아다니고. …재민이가 추리하고, 아빠가 받아 적고.' },
      { who: ME, text: '근데 왜 연락 안 해?' },
      { who: '아빠', text: '언젠가부터 연락이 안 됐어.' },
    );
    // 선택: 기다릴지, 캐물을지 — 아빠의 마음
    const patient = await choose(['아빠는 그 이상 말할 생각이 없어 보인다.'],
      ['"…그렇구나."', '"그게 다일 리가 없잖아. 기말고사 건은 뭔데?"']) === 0;
    if (patient) {
      addHeart('dad', 1);
      await say({ who: ME, text: '…그렇구나.' });
      if (route.heart.dad >= 2) {
        await say(
          '한참 뒤, 아빠가 노트북을 덮었다.',
          { who: '아빠', text: '…재민이가 떠나던 날.' },
          { who: '아빠', text: '아빠는 배웅을 안 갔어. 못 간 게 아니라… 안 갔어.' },
          { who: '아빠', text: '오늘은 그게 다야.' },
        );
      } else {
        await say({ who: '아빠', text: '…일찍 자.' });
      }
    } else {
      flags.pushedDad = true;
      await say(
        { who: ME, text: '그게 다일 리가 없잖아. 보고서에 "기말고사 건 조사 중"이라고 돼 있었어. 그러고 바로 전학 갔고.' },
        { who: '아빠', text: '지후야.' },
        { who: '아빠', text: '…그 일은 너랑 상관없어.' },
      );
      await dadWalk('room', DAD_TO_ROOM);
      await say('아빠는 노트북을 들고 방으로 들어가 버렸다.');
    }
    await say('…아빠한테서는 더 들을 수 없다.', '정재민. 지금 어디 있을까. 중학교 동창이라면… 내 방에서 찾아보자.');
  },

  // 내 방 책상 (화요일 밤: 동창 밴드)
  async myDesk() {
    if (flags.ch3) {
      if (flags.thuEvening && flags.dadConfessed && !flags.calledJaemin) return SCRIPTS.callJaemin();
      if (flags.thuEvening && !flags.dadConfessed) await say('…먼저 아빠와 이야기해야 한다.');
      else await say('책상 위에 수학 학습지가 펼쳐져 있다.');
      return;
    }
    if (!flags.tueEvening || flags.wed) {
      await say('책상 위에 수학 학습지가 펼쳐져 있다.', '…주말 내내 한 문제도 안 풀었다.');
      return;
    }
    if (!flags.askedJaemin) {
      await say('…먼저 아빠한테 물어보자.');
      return;
    }
    if (flags.bandDone) return;
    await say(
      '휴대폰으로 검색했다. "대전동산중학교 1998년 졸업".',
      '…있다. 공개 밴드. "대전동산중 52회 졸업생 모임 — 멤버 84명"',
      '"정재민" 검색. 결과 없음. 대신 아빠 이름이 있다. 서준호 — 가입만 하고 글은 하나도 없다.',
      '최근에 글을 쓴 세 사람에게 메시지를 보냈다.',
      '"안녕하세요, 서준호 씨 아들 서지후입니다. 혹시 정재민 씨 연락처를 아시나요? 저희 아버지의 옛 친구분이셔서요."',
      '……',
      '띠링. 김태호.',
      '"정재민? 아, 2학년 때 갑자기 전학 간 애. 그 뒤로는 몰라요. 반 앨범 정리할 때 이름까지 지웠다니까요."',
      '띠링. 박선영.',
      '"재민이… 오랜만에 듣는 이름이네요. 동창회에 한 번도 안 나왔어요. 번호 아는 사람 없을 거예요. 준호는 잘 지내요?"',
      '…한참 뒤, 밤 11시 52분. 이동욱.',
      '"재민이 얘기는 좀 그래요. 그때 학교에서 무슨 일 있었잖아요. 시험 때."',
      '"그 뒤로 걔 얘기 하면 안 되는 분위기였어요. 학생도 그만 찾는 게 좋을 거예요. 좋은 일 아니에요."',
    );
    giveClue(BAND_CLUE);
    flags.bandDone = true;
    addEvidence(1);
    await say(
      '…적어도 연락이 닿은 사람들은 몰랐다.',
      '…다들 잊고 지낸 걸까.',
      '"그 뒤로 걔 얘기 하면 안 되는 분위기였어요."',
      '…누가, 그런 분위기를 만든 걸까.',
    );
    await SCRIPTS.wedStart();
  },

  // 수요일 점심: 가은이와 미신 하나
  async wedStart() {
    await fadeBlack();
    await showChapter('11월 18일 수요일\n점심시간', 2.2);
    flags.wed = true;
    setupDay(3, CLASS_SEAT);
    const eunbi = addActor('eunbi', 45.9, 10.8, 'down', 3);
    await fadeInAsync();
    await say(
      { who: FRIEND, text: '…그래서 동창들도 아무도 모른다고?' },
      { who: ME, text: '응. 한 명은 "시험 때 무슨 일"이 있었다면서, 그만 찾으래.' },
      { who: FRIEND, text: '기말고사 건, 시험 때 무슨 일… 다 같은 얘기잖아.' },
      { who: '가은', text: '너네 요즘 둘이서 뭘 그렇게 수군거려?' },
      flags.rumorOk
        ? { who: '가은', text: '익명 게시판 글, 너네지? 교감쌤 방송까지 나왔잖아.' }
        : { who: '가은', text: '잠긴 교실 쪽에서 너네 봤다는 애 있던데.' },
    );
    if ((flags.myth5 || flags.myth6 || flags.myth7) && !flags.mythCaught) {
      flags.mythCaught = true;
      await say(
        { who: '가은', text: '아까 보여 준 「7대 미신」 메모 말이야. 새로 추가한 거, 네가 지어낸 거지?' },
          { who: '가은', text: '출처가 전부 "내가 봄"이잖아.' },
      );
    }
    const tell = await choose(['가은이는 방송부다. 그리고 미신 얘기만 나오면 팩트 체크를 한다.'],
      ['사건을 설명하고 도움을 부탁한다', '방송 자료만 부탁한다']) === 0;
    flags.toldEunbi = tell;
    if (tell) {
      await say(
        '잠긴 교실, 앨범, 파인 사진, 미스터리 추리동아리, 정재민. 가은이는 끝까지 한마디도 끼어들지 않았다.',
        { who: '가은', text: '…알았어. 아무한테도 말 안 할게. 필요하면 방송부가 도와줄게.' },
        { who: '가은', text: '근데 그거 알아? 미신 하나. 밤에 그 교실에서 말소리 들린다는 거.' },
      );
    } else {
      await say({ who: ME, text: '미신 하나. 밤에 그 교실에서 말소리 들린다는 거, 너 뭐 알아?' }, { who: '가은', text: '…그거 왜?' });
    }
    await say(
      { who: '가은', text: '그거 방송부 전설이야. 지금 쓰는 장비 옆에 철거 안 한 옛 녹음기가 있거든.' },
      { who: '가은', text: '고장 나서 가끔 혼자 켜져. 근데 배선이 옛날 그대로라, 그 소리가 잠긴 교실 스피커로만 나간대.' },
      { who: FRIEND, text: '뭐가 나오는데?' },
      { who: '가은', text: '선배들 말로는… 옛날 점심 방송. 사연 읽어 주는 거.' },
      { who: ME, text: '…사연.' },
      { who: '가은', text: '방송부 자료 캐비닛에 1990년대 녹음테이프 다 있어. 열쇠는 나한테 있고.' },
      { who: '가은', text: '점심 방송 끝났으니까… 가 볼래? 1층 방송실. 먼저 가 있을게.' },
    );
    await walkActor(eunbi, 45.9, 13.4, 0.8);
    await walkActor(eunbi, 45.9, 15.6, 0.5);
    removeActor(eunbi);
    flags.toBroadcast = true;
    addActor('eunbi', 71.5, 39.8, 'down', 1);
    saveScene();
  },

  // 1층 방송실 캐비닛을 조사하면: 1996년 사연 녹음 → 사연 해독
  async broadcastRoom() {
    if (!flags.toBroadcast || flags.heardTape) return;
    flags.heardTape = true;
    await say(
      { who: '가은', text: '왔어? 여기, 1990년대 칸.' },
      '가은이가 캐비닛을 열었다. 라벨 붙은 카세트테이프 케이스가 빼곡하다.',
      '"95.3 입학식", "96.5 체육대회", … "96.12 점심 — 사연". 그 케이스만 비어 있다.',
      { who: '가은', text: '역시. 그 테이프는 30년째 녹음기에 들어 있어. 녹음기가 혼자 켜진다는 미신의 범인.' },
      '가은이가 테이프를 되감고 낡은 녹음기의 재생 버튼을 눌렀다. 딸깍. 지지지직—',
      { who: '1996년 DJ', text: '…네, 점심 맛있게 드셨나요? 오늘의 마지막 사연입니다.' },
      { who: '1996년 DJ', text: '2학년 4반 J 학생이 보내 주셨어요. 이번 주에 전학을 간대요.' },
      { who: '1996년 DJ', text: '"앨리스처럼 이상한 나라에 떨어진 기분이야."' },
      { who: '1996년 DJ', text: '"범인 찾기가 내 취미였던 거, 다들 알지?"' },
      { who: '1996년 DJ', text: '"내가 이 학교를 떠나는 날은 금요일이야."' },
      { who: '1996년 DJ', text: '"얼마 안 됐지만 정말 즐거웠어."' },
      { who: '1996년 DJ', text: '"굴러다니던 추리소설은 동아리방에 두고 갈게."' },
      { who: '1996년 DJ', text: '"뒤돌아보지 말라는데, 자꾸 돌아보게 되네."' },
      { who: '1996년 DJ', text: '"그리고 J에게. 우리 첫 번째 규칙, 잊지 마." …라고 하네요. J 학생, 어디 가서든 잘 지내요!' },
      '지지직— 노래가 흘러나오다 끊겼다.',
      { who: FRIEND, text: '…J가 J한테. 재민 씨가 너희 아빠한테 보낸 거네.' },
      { who: '가은', text: '그냥 작별 인사 같은데?' },
      { who: ME, text: '…아니. 말투가 이상해. 문장이 딱딱 끊겨. 그리고 작별 인사에 규칙 얘기는 왜 해?' },
    );
    giveClue(TAPE_CLUE);
    await say('녹음 속 DJ가 테이프를 들고 사연을 읽는 모습을 떠올렸다. 먼저 보고서의 규칙부터 짚어 보자.');
    await wait(0.3);
    if (!await Experiment.start(EXPERIMENTS.acrostic)) return;
    flags.decoded = true;
    addEvidence(1);
    await say(
      { who: '가은', text: '…앨범 내 얼굴 뒤. 소름 돋았어.' },
      { who: FRIEND, text: '얼굴 판 게 본인이었던 거야? 증거를 숨기려고?' },
    );
    await say({ who: '가은', text: '금요일 기념식 생중계는 방송부가 맡아. 혹시 모르니까 기억해 둬.' });
    if (flags.tookAlbum) {
      await say({ who: ME, text: '앨범… 내 가방에 있어.' });
      await SCRIPTS.findNote();
      return;
    }
    await say(
      { who: ME, text: '앨범은… 잠긴 교실 사물함에 두고 왔어.' },
      { who: FRIEND, text: '…또 가야 돼? 그 창문?' },
      { who: '가은', text: '다목적교실2 창문으로 잠긴 교실을? 너네 진짜 미쳤구나.' },
      { who: ME, text: '방과 후에. 이번엔 진짜 마지막이야.' },
    );
    Sound.sfx('chime');
    await fadeBlack();
    actors.length = 0;
    await showChapter('같은 날, 방과 후\n오후 4시 30분', 2);
    flags.roomAgain = true;
    setupDay(3, {x:106,y:18.5,dir:'up'}, DUSK);
    await fadeInAsync();
    await say({ who: FRIEND, text: '…가자. 빨리 끝내자. 다목적교실2 창문.' });
  },

  // 방과 후, 두 번째 창문 넘기
  async backToRoom() {
    if (await choose(['잠긴 교실로 다시 넘어갈까?'], ['넘어간다', '좀 더 둘러본다'])) return;
    await say(
      '다시 창틀에 올라섰다.',
      { who: FRIEND, text: '안 낀다. 안 낀다. …나 스스로한테 하는 말이야.' },
    );
    if (Math.random() < 0.5) await SCRIPTS.friendStuck();
    flags.inRoom2 = true;
    await crossRail(false);
    await fadeAsync(() => {
      setFloor(3, ROOM_LAND);
      ambient = DUST;
    });
    await say(
      '잠긴 교실 안. 그제와 똑같은 먼지 냄새.',
      '…아니. 바닥이 다르다.',
      '그제 교감 선생님이 남긴 구두 자국 위에 새 발자국이 겹쳐 있다. 사물함 앞까지 갔다가 돌아 나갔다.',
      { who: FRIEND, text: '교감쌤… 또 왔다 갔나?' },
      { who: ME, text: '…앨범이 아직 있어야 할 텐데.' },
    );
  },

  // 파인 사진 뒤 — 쪽지 원본과 재민의 메모
  async findNote() {
    if (flags.inRoom2) await say('사물함 맨 끝 칸. …앨범은 그대로 있다.', '사진 뒤에 뭐가 있는지는 모르는 모양이다.');
    await say(
      '앨범을 펼쳐 파인 사진을 찾았다.',
      '네모나게 파인 자리. 손끝으로 가장자리를 만져 봤다.',
      '…두꺼운 대지가 두 겹이다. 파인 자리 안쪽, 겹 사이가 살짝 벌어져 있다.',
      '그 틈으로 접힌 종이 끝이 보인다.',
      { who: FRIEND, text: '…진짜 있어.' },
      '조심스럽게 꺼냈다. 작은 쪽지 하나, 그리고 반으로 접힌 공책 한 장.',
      '쪽지에는 번호와 동그라미가 깔끔한 글씨로 적혀 있다. "국어 — 1.③ 2.① 3.④ 4.② 5.⑤ …"',
      '시험 답이다.',
      '뒷면엔 전혀 다른, 거친 글씨. "다음 시간도 똑같이. 안 하면 알지? — 허진"',
    );
    giveClue(NOTE_CLUE);
    await say(
      '공책 종이를 펼쳤다. 보고서 규칙과 같은 글씨. 정재민의 글씨다.',
      '"1996.12.17 2교시 국어 기말. 허진 책상 밑에서 주움."',
      '"답 글씨는 이수아. 수아는 협박당하고 있다."',
      '"담임 선생님께 말씀드렸지만 덮였다. 나는 금요일에 전학 간다."',
      '"준호야, 이걸 찾았다면— 미안하다. 너까지 휘말리게 해서."',
      '"그리고 부탁한다. — J"',
    );
    giveClue(MEMO_CLUE);
    flags.foundNote = true;
    addEvidence(2);
    await say(
      { who: ME, text: '…시험 부정. 허진이 이수아를 협박해서, 시험 중에 쪽지로 답을 받았어.' },
      { who: ME, text: '재민 씨가 그걸 알아내서 담임한테 말했는데… 덮였어. 그리고 재민 씨만 전학 갔어.' },
      hasClue('개교기념식 안내')
        ? { who: FRIEND, text: '아까 본 기념식 안내 기억나? 허진… 학교에 기부까지 한 사람이잖아! 금요일 기념식에서 감사패 받는 동문회장 이름이 허진이야!' }
        : { who: FRIEND, text: '잠깐. 허진… 어디서 봤는데. 아! 1층 게시판. 금요일 기념식에서 감사패 받는 동문회장!' },
      { who: ME, text: '그리고 이수아는…' },
      { who: ME, text: '…우리 국어 선생님 이름이잖아.' },
      { who: FRIEND, text: '……' },
      hasClue('기말고사 감독표')
        ? { who: ME, text: '담임은 감독표에 있던 권도윤. …지금 교감.' }
        : { who: ME, text: '그리고 그때 담임은… 누구였을까. 그 사람도 아직 이 학교에 있을까?' },
      { who: FRIEND, text: '…이상하다. 30년 전 사람들이 아직도 이 학교랑 연결돼 있어.' },
    );
    if (flags.inRoom2) {
      await say({ who: FRIEND, text: '나가자. 교감쌤 또 오기 전에. 창문!' });
      return;
    }
    await SCRIPTS.rumorChoice2();
  },

  // 두 번째로 잠긴 교실 창문을 나서면
  async leaveRoom2() {
    if (!flags.foundNote) {
      await say({ who: FRIEND, text: '앨범! 사물함 맨 끝 칸!' });
      return;
    }
    flags.leftRoom2 = true;
    if (!flags.stuckEgg) await SCRIPTS.friendStuck();
    await crossRail(true);
    await fadeAsync(() => {
      ambient = DUSK;
      setFloor(3, COMMON_BACK);
    });
    await SCRIPTS.rumorChoice2();
  },

  // 상욱: 이번엔 진짜 익명 게시판에 올리자 — 소문 / 재민의 마음
  async rumorChoice2() {
    await say(
      { who: FRIEND, text: '지후야. 이거… 이번엔 진짜 큰일이다.' },
      { who: FRIEND, text: '금요일이 기념식이잖아. 그 전에 익명 게시판에 올리면, 허진은 감사패 못 받아. 교감도 끝이고.' },
      { who: FRIEND, text: '올리자. 이건 올려야 돼.' },
    );
    if (!flags.inRoom2) await say({ who: '가은', text: '잠깐. 사람 이름이 걸린 문제잖아. 확인부터 해야지.' });
    const post = await choose(['상욱 말이 틀린 건 아니다. 하지만…'],
      ['"아직이야. 증거를 더 확인해야 해."', '"…그래. 올리자."']) === 1;
    flags.rumorNote = post;
    if (post) {
      addRumor(2);
      await say(
        { who: ME, text: '…그래. 올리자. 다들 알아야 돼.' },
        { who: FRIEND, text: '쪽지 사진이랑 메모, 이름만 가리고. 오늘 밤에 올린다.' },
        '…가슴이 쿵쾅거린다. 잘하는 짓일까.',
      );
    } else {
      addHeart('jaemin', 1);
      await say(
        { who: ME, text: '아직이야. 추리동아리 규칙 둘. 증거 없이는 말하지 않는다.' },
        { who: ME, text: '쪽지만으론 부족해. 이수아 선생님이 직접 말해 줘야 돼. 그리고… 재민 씨도 찾아야 돼.' },
        { who: FRIEND, text: '…너 지금 좀 탐정 같았다.' },
      );
    }
    await SCRIPTS.ch2End();
  },

  async ch2End() {
    await say(
      '…미신 셋. 얼굴 파인 사진을 본 사람은 전학 간다.',
      '혹시 재민 씨가 직접 사진을 판 걸까? 떠나기 전에 증거를 숨기려고?',
      '그리고 30년 동안, 이 쪽지는 사진 뒤에서 아빠를 기다렸다.',
    );
    flags.ch2Done = true;
    await fadeBlack();
    actors.length = 0;
    await showChapter('2장 「사라진 얼굴」 끝', 2.4);
    await SCRIPTS.ch3Start();
  },

  // ───────── 3장 「1996년의 시험」 ─────────

  // 목요일 1교시 국어 — 판서의 ③
  async ch3Start() {
    Progress.chapter(3);
    await showChapter('3장\n1996년의 시험', 2.4);
    await showChapter('11월 19일 목요일\n1교시 국어', 2.2);
    flags.ch3 = true;
    setupDay(3, CLASS_SEAT);
    const t = addActor('suah', 46.0, 4.8, 'down', 3);
    addActor('student1', 42.8, 10.6, 'up', 3);
    addActor('eunbi', 45.9, 10.8, 'up', 3);
    addActor('student3', 48.6, 8.6, 'up', 3);
    await fadeInAsync();
    await say(
      '이수아 선생님이 교탁 앞에 섰다.',
      flags.rumorNote
        ? '교실이 수군거린다. 어젯밤 익명 게시판에 올라간 쪽지 사진 때문이다. 이름은 가렸지만… 선생님 얼굴이 하얗다.'
        : '평소와 똑같은 목소리. 평소와 똑같은 미소.',
      { who: '이수아 선생님', text: '자, 기말 대비 문제. 답 번호만 칠판에 적을게.' },
      '선생님이 칠판에 번호를 적는다. "1.② 2.③ 3.①"',
      '…③의 동그라미를 닫는 곳에 작은 고리가 남는다.',
      '가방 속 쪽지를 책상 밑에서 펼쳤다. "국어 — 1.③ 2.①…"',
      '쪽지의 ③에도 같은 자리에 고리가 있다.',
      { who: FRIEND, text: '(…지후야.)' },
      { who: ME, text: '(…응. 선생님 글씨야.)' },
    );
    Sound.sfx('chime');
    await say('딩동댕동—', { who: '이수아 선생님', text: '오늘은 여기까지. 질문 있으면 쉬는 시간에 교무실로 와.' });
    await walkActor(t, 43.0, 6.2, 0.4);
    await walkActor(t, 43.0, 13.4, 0.7);
    await walkActor(t, 45.9, 15.6, 0.5);
    actors.length = 0;
    flags.suahClass = true;
    addActor('suah', 76, 8.8, 'down', 2);
    // 1장에서 감독표를 못 봤어도 3장 대결에 쓸 수 있게: 상욱이가 찍어 둔 사진
    const chart = CLUES.find(c => c.name === '기말고사 감독표');
    if (!chart.found) {
      await say(
        { who: FRIEND, text: '나 그때 잠긴 교실 벽에서 다 바랜 표 하나 봤거든. 그거 원본 4층 제3연구실에 있더라.' },
        { who: FRIEND, text: '기말고사 감독표. 어제 지나가다 사진 찍어 놨어. 보내 줄게.' },
      );
      giveClue(chart);
    }
    saveScene();
    await say({ who: FRIEND, text: '…교무실 가자. 2층 중앙 계단 바로 오른쪽 제1연구실.' });
  },

  // 2층 제1연구실(교무실)에 들어서면 (3장)
  async office3() {
    if (flags.ch2 && !flags.tueEvening && flags.rumorOk && !flags.officeVisit) {
      flags.officeVisit = true;
      return say('교감 선생님 자리에 외근 팻말이 놓여 있다.', { who: FRIEND, text: '…쪽지 남겨 놓자. 글은 지웠다고.' });
    }
    if (!flags.ch3 || flags.memory || flags.thuEvening) return;
    if (flags.suahClass && !flags.suahMet) return SCRIPTS.suahScene();
    if (flags.gotGuestbook && flags.suahMemDone && !flags.suahWon) return SCRIPTS.suahFight();
    if (flags.suahWon && !flags.gyogamWon) return flags.gyogamSeen ? SCRIPTS.gyogamDuel() : SCRIPTS.gyogamScene();
  },

  // 교무실: 쪽지를 내민다 → 이수아의 기억
  async suahScene() {
    flags.suahMet = true;
    await say(
      '이수아 선생님이 자기 자리에서 수행평가지를 넘기고 있다.',
      { who: '이수아 선생님', text: '지후랑 상욱이네. 질문?' },
      { who: ME, text: '…선생님. 이거, 선생님 글씨 맞죠?' },
      '쪽지를 책상 위에 내려놓았다.',
      '선생님의 손이 멈췄다. 빨간 펜이 수행평가지 위로 굴러떨어졌다.',
      { who: '이수아 선생님', text: '……이걸, 어디서.' },
      { who: ME, text: '3층 잠긴 교실. 1996년 2학년 4반 앨범 속, 정재민 씨 사진 뒤에서요.' },
      { who: '이수아 선생님', text: '재민이가… 그걸, 거기에.' },
      '선생님은 한참 쪽지를 내려다봤다.',
      '누군가의 이야기에 귀를 기울이면 그 사람의 눈으로 장면이 그려진다. 상욱이는 내 상상력이 지나치다고 한다.',
      '하지만 기억은 바뀌기도 한다. 눈앞에 보이는 것과 실제 기록을 따로 살펴야 한다.',
      { who: '이수아 선생님', text: '…맞아. 내 글씨야. 내가 진이한테 답을 보여 줬어.' },
      { who: '이수아 선생님', text: '내가 먼저. 내가 약해서.' },
      { who: FRIEND, text: '협박당하신 거 아니에요? 메모에는—' },
      { who: '이수아 선생님', text: '아니야. …그날 얘기, 해 줄까. 그럼 알 거야. 다 내 탓이라는 거.' },
    );
    startGlitch(1.2);
    await fadeBlack();
    await showChapter('1996년 12월 17일 화요일\n2교시 직전, 쉬는 시간', 2.4);
    beginMemory('suah', 'p2', { x: 46, y: 29.4, dir: 'up' });
    await fadeInAsync();
    startGlitch(0.6);
    await say(
      '…나는 이수아. 열다섯 살. 2학년 4반.',
      '기말고사 둘째 날. 다음은 국어. 제일 자신 있는 과목이다.',
      '쉬는 시간. 교실엔 문제집 넘기는 소리뿐이다.',
      '…답답하다. 잠깐 복도로 나가서 바람 좀 쐬자.',
    );
  },

  // 기억 속: 복도의 허진 패거리 — 부탁이 협박으로 뒤집힌다
  async suahHall() {
    if (flags.memory !== 'suah' || flags.shHall) return;
    flags.shHall = true;
    await walkActor(player, 50.5, 18.8, .22);
    await walkActor(player, 41.5, 18.8, .85);
    player.dir = 'up';
    await say('복도에 나서자마자, 사물함 앞에 진이 패거리가 있었다.', { who: '허진', text: '어, 수아야. 마침 잘 왔다.' });
    await say(
      '진이가 웃으며 나를 내려다봤다.',
      { who: '허진', text: '이번 국어 말이야. 나 진짜 망하면 아빠한테 죽거든.' },
      { who: '이수아', text: '…진아, 내가 답 보여 줄까?' },
      '…그래. 그렇게 된 거였다. 진이는 걱정만 했고, 내가 도와주겠다고 했다. 내가 먼저—',
    );
    startGlitch(1.0);
    await wait(0.3);
    Sound.sfx('hit');
    await say(
      '쾅!',
      '진이가 내 옆 사물함을 발로 찼다.',
      { who: '허진', text: '다음 시간. 답 써서 책상 밑으로 넘겨.' },
      { who: '허진', text: '안 하면 알지? 너희 엄마 가게, 시장 입구 맞지? 우리 매일 놀러 간다?' },
      '패거리가 낄낄 웃었다. 다리가 떨려서 서 있을 수가 없었다.',
    );
    startGlitch(0.8);
    await say({ who: '이수아', text: '…아니야. 내가 그러겠다고 한 거야. 내가.' });
    for (const a of actors.filter(a => a.who === 'hyungseok98' || a.who === 'gang98')) removeActor(a);
    addActor('hyungseok98', 44, 28.2, 'up', 'p2');
    Sound.sfx('chime');
    await say('딩동댕동— 2교시 시작종.', '…자리로 돌아가야 한다.');
  },

  // 기억 속에서 말을 걸 수 있는 뒷줄 친구들
  async pastFriend(r) {
    await say(r.y === 25 ? {who:'서준호', text:'수아야, 괜찮아? 안색이 좀 안 좋은데.'}
      : {who:'정재민', text:'무슨 일 있으면 나한테 알려 줘. 그냥 넘기지 말고.'});
  },

  // 기억 속: 내 자리 — 2교시 국어
  async suahDesk() {
    if (flags.memory !== 'suah' || flags.shExam) return;
    if (!flags.shHall) {
      await say('내 자리. 국어 문제집이 펼쳐져 있다.', '…시험 전에 복도에서 바람 좀 쐬자.');
      return;
    }
    flags.shExam = true;
    await fadeAsync(() => seatExamClass(true));
    await say(
      '2교시, 국어. 감독은 담임 권도윤 선생님.',
      { who: '권도윤 선생님', text: '시작.' },
      '…문제가 하나도 눈에 안 들어온다. 그래도 손은 답을 쓴다. 다 아는 문제다.',
      '답을 다 쓰고, 작은 쪽지에 번호만 한 번 더 옮겨 적었다.',
      '뒤에서 의자를 툭. 진이의 발이다.',
      '쪽지를… 책상 밑으로 떨어뜨렸다.',
      '진이가 쪽지를 뒤집어 뭔가 휘갈겼다. 내 쪽으로 밀어 보인 종이가 책상 아래로 떨어졌다.',
      '뒷면 끝에는 늘 자기 이름을 쓰는 버릇 그대로, 비스듬한 서명까지 있었다. 누가 주울 거라곤 생각도 못 했겠지.',
      '그때, 맨 뒷자리. 재민이가 고개를 들었다. 나랑 눈이 마주쳤다.',
      '재민이는 아무 말도 하지 않았다. 대신 아주 천천히 고개를 끄덕였다. "알아." 하듯이.',
      '그리고 감독석의 권도윤 선생님은…',
      '…내가 고개를 들 때마다 창밖을 보고 계셨다.',
    );
    startGlitch(1.2);
    await fadeBlack();
    endMemory();
    setupDay(2, { x: 76, y: 12.4, dir: 'up' });
    addActor('suah', 76, 8.8, 'down', 2);
    await fadeInAsync();
    await say(
      { who: '이수아 선생님', text: '…그래서 재민이는 나 때문에 전학 갔어. 진이는 시킨 적 없어. 내가 보여 준 거야.' },
      { who: '이수아 선생님', text: '그렇게 말해야 했어. 그래야 끝났으니까.' },
      '…선생님의 기억에는, 금이 간 곳이 두 군데 있었다.',
    );
    giveClue(CONTRA_SH_THREAT);
    giveClue(CONTRA_SH_WINDOW, `새 단서: 모순 2개  ${notebookHint()}`);
    flags.suahMemDone = true;
    await showChapter('목요일 점심시간', 1.5);
    addEvidence(2);
    await say(
      { who: ME, text: '선생님 기억 속 진이는… 부탁하지 않았어요. 사물함을 찼어요.' },
      { who: '이수아 선생님', text: '…증거 있니? 30년 전 일이야. 진이는 지금 동문회장이고.' },
      { who: FRIEND, text: '(지후야. 쪽지 뒷면 글씨. 그게 허진 글씨라는 걸 보여 주면 돼.)' },
      { who: FRIEND, text: '(체육관! 운동장 오른쪽 아래 울타리 끝으로 돌아가면 돼. 기념식 방명록은 무대 옆이야.)' },
      { who: FRIEND, text: '(어제 리허설 때 동문회장이 와서 썼다고 가은이가 그랬어.)' },
    );
  },

  // 체육관 무대 옆 방명록
  async guestbook() {
    if (!flags.ch3 || !flags.suahMemDone) {
      await say(flags.ch3 || flags.roomAgain ? '리허설에 왔던 허진의 서명이 첫 장에 있다.' : '기념식 방명록. 첫 장은 동문회장 자리다.');
      return;
    }
    if (flags.gotGuestbook) {
      await say('방명록. 허진의 서명이 첫 장을 크게 차지하고 있다.');
      return;
    }
    flags.gotGuestbook = true;
    await say(
      '무대 옆 받침대 위에 방명록이 펼쳐져 있다. "개교 82주년 기념식 방명록"',
      '첫 장, 굵은 펜 글씨.',
      '"모교의 무궁한 발전을 기원합니다. — 동문회장 허진"',
      '비스듬히 누운 획. 갈고리처럼 꺾인 줄표.',
      { who: FRIEND, text: '…쪽지 뒷면이랑 똑같은데?' },
      '휴대폰으로 서명을 찍었다.',
    );
    giveClue(GUEST_CLUE);
    await say({ who: FRIEND, text: '교무실로 가자. 수아 선생님한테 보여 드리자.' });
    if (!hasClue('옥상 벽의 낙서')) await say({ who: FRIEND, text: '집에 가기 전에 3층 중앙 계단 오른쪽 낙서도 봐. 너네 아빠랑 관련 있을지도 몰라.' });
  },

  // 교무실: 필체 대조 → 교감의 기억 → 감독표 대조
  async suahFight() {
    await showChapter('목요일 방과 후', 1.5);
    await say('수아 선생님이 종이에 쪽지 끝의 이름과 줄표를 따라 적었다. 방명록과 비교할 견본이 생겼다.', { who: ME, text: '선생님. 확인하고 싶은 게 있어요.' });
    if (!await Experiment.start(EXPERIMENTS.handwriting)) return;
    flags.suahWon = true;
    addEvidence(1);
    await say(
      '이수아 선생님이 두 손으로 얼굴을 감쌌다.',
      { who: '이수아 선생님', text: '…30년 동안, 내 탓이라고 생각하면 견딜 수 있었어.' },
      { who: '이수아 선생님', text: '진이가 무서웠다고 말하는 것보다, 내가 나빴다고 말하는 게 덜 무서웠거든.' },
      { who: '이수아 선생님', text: '재민이는… 날 지켜 주려다 쫓겨났는데.' },
    );
    // 선택: 공감 / 증언 요구 — 수아의 마음
    const kind = await choose(['선생님의 어깨가 떨린다.'],
      ['"선생님 잘못이 아니에요."', '"내일 기념식에서, 사실대로 말해 주세요."']) === 0;
    if (kind) {
      addHeart('suah', 2);
      await say(
        { who: ME, text: '선생님 잘못이 아니에요. 열다섯 살이었잖아요.' },
        '선생님이 고개를 들었다. 눈가가 빨갰다.',
        { who: '이수아 선생님', text: '…고마워, 지후야.' },
        { who: '이수아 선생님', text: '내일. …내가, 내 입으로 말할게. 이번엔.' },
      );
    } else {
      addHeart('suah', 1);
      await say(
        { who: ME, text: '내일 기념식에서, 사실대로 말해 주세요. 허진 앞에서.' },
        { who: '이수아 선생님', text: '……' },
        { who: '이수아 선생님', text: '…생각해 볼게. 지금은 그렇게밖에 말 못 하겠다.' },
      );
    }
    flags.suahTestify = route.heart.suah >= 2;
    await SCRIPTS.gyogamScene();
  },

  async gyogamScene() {
    const g = addActor('gyogam', 76.5, 15.4, 'down', 2);
    await walkActor(g, 78.2, 12.4, 0.8);
    g.dir = 'down';
    await say(
      { who: '교감', text: '서지후. 변상욱.' },
      '교감 선생님이 교무실 문 앞에 서 있었다.',
      flags.suahTestify ? { who: '교감', text: '이 선생한테까지 그때 일을 들쑤시는 건가.' } : flags.tookAlbum
        ? { who: '교감', text: '잠긴 교실 무단 침입. 학교 기물 반출. 그리고 지금은… 선생님을 몰아세우는 건가.' }
        : { who: '교감', text: '잠긴 교실 무단 침입. 한 번도 아니고 두 번. 그리고 지금은… 선생님을 몰아세우는 건가.' },
      { who: ME, text: '정재민 씨는 왜 전학 갔어요? 담임이셨잖아요.' },
      { who: '교감', text: '…그 학생은 친구를 모함하고, 폭력까지 썼다. 생활기록부에 다 남아 있다.' },
      { who: '교감', text: '"12월 17일 10시 55분, 2층 복도에서 정재민이 허진을 폭행." 내가 직접 봤다.' },
      { who: '이수아 선생님', text: '…교감 선생님.' },
      { who: '교감', text: '이 선생님은 가만히 계세요. 내가 본 걸 말해 주지. 똑똑히.' },
    );
    // 권도윤의 기억: 말하는 대로의 장면 → 뒤집힌 진짜 장면 → 그날 저녁
    startGlitch(1.2);
    await fadeBlack();
    await showChapter('권도윤의 기억\n1996년 12월 17일 오전 10시 55분', 2.2);
    beginMemory('gyogam', 'p2', { x: 36, y: 18.4, dir: 'right' });
    const j = addActor('jaemin98', 40.5, 18.4, 'left', 'p2');
    const h = addActor('hyungseok98', 41.6, 18.4, 'left', 'p2');
    await fadeInAsync();
    await say('복도. 시험 기간이라 조용하다.', '그때 정재민이 허진의 멱살을 잡았다.');
    h.dir = 'left';
    j.dir = 'right';
    await say({ who: '정재민', text: '너 수아한테 무슨 짓 했어!' }, '주먹이 날아갔다. 허진이 사물함에 부딪혔다.', '…나는 똑똑히 봤다.');
    startGlitch(1.4);
    await wait(0.4);
    actors.length = 0;
    player.x = 48.5 * TILE;
    player.y = 22.6 * TILE;
    player.dir = 'right';
    camFocus = { x: 47 * TILE, y: 25 * TILE };
    seatExamClass(false);
    await say(
      '…10시 55분.',
      '3교시 수학. 나는 2학년 4반 감독석에 있었다.',
      '정재민은 맨 뒷자리에서 시험지를 풀고 있었다.',
      '복도에는… 아무도 없었다.',
    );
    startGlitch(1.4);
    await wait(0.4);
    actors.length = 0;
    player.dir = 'down';
    addActor('chairman98', 48.5, 25, 'up', 'p2');
    await say(
      '그날 저녁. 빈 교실.',
      { who: '권도윤 선생님', text: '허승원 위원장님, 여긴 어쩐 일로…' },
      { who: '운영위원장', text: '선생님. 기록은 이렇게 쓰시죠. "10시 55분, 2층 복도. 정재민이 폭행."' },
      { who: '운영위원장', text: '지난번에 이야기한 그 약속, 기억하시죠?' },
      '…나는 펜을 들었다.',
    );
    startGlitch(1.2);
    await fadeBlack();
    endMemory();
    setupDay(2, { x: 76, y: 12.4, dir: 'up' });
    addActor('suah', 76, 8.8, 'down', 2);
    const g2 = addActor('gyogam', 78.2, 12.4, 'left', 2);
    await fadeInAsync();
    await say({ who: '교감', text: '…나는 봤다. 봤어.' }, '교감 선생님의 목소리가 조금 흔들렸다.');
    giveClue(CONTRA_GG_SEAT);
    giveClue(CONTRA_GG_GUEST, `새 단서: 모순 2개  ${notebookHint()}`);
    addEvidence(2);
    flags.gyogamSeen = true;
    // 대결에서 져서 타이틀로 나가도 필체 대결부터 다시 하지 않게, 교무실 문 앞을 재시작 지점으로 남긴다
    if (!Save.checkpoint({ floor: 2, x: 76.5, y: 17.5, dir: 'up' })) Toast.show('재시작 지점을 저장하지 못했다. 지금 나가면 이전 저장으로 돌아간다.');
    await wait(0.3);
    return SCRIPTS.gyogamDuel(g2);
  },

  // 감독표 대조 (이어하기로 돌아왔을 때는 교무실에 다시 들어서면 바로 시작)
  async gyogamDuel(g2) {
    if (!g2) {
      g2 = addActor('gyogam', 78.2, 12.4, 'left', 2);
      if (!actors.some(a => a.who === 'suah')) addActor('suah', 76, 8.8, 'down', 2);
      await say({ who: '교감', text: '…또 왔나. 나는 봤다고 했다.' }, '교감 선생님은 아직 교무실에 있었다.');
    }
    if (!await Experiment.start(EXPERIMENTS.timetable)) return;
    flags.gyogamWon = true;
    addEvidence(2);
    await say(
      '교감 선생님이 빈 의자에 털썩 주저앉았다.',
      { who: '교감', text: '…허승원 운영위원장님이 쓰라는 대로 썼다. 진이 아버지.' },
      { who: '교감', text: '신관 공사, 학교 예산, 내 자리… 그 사람 말 한마디에 다 달려 있었다. 그때 난 스물아홉이었어. 그 사람한테 맞설 용기가 없었다.' },
      { who: '교감', text: '정재민이 증거를 들고 왔을 때, 나는 그 애를 막았다. 전학을 "권했다". 조용히 끝내자고.' },
      { who: '교감', text: '그 교실을 잠근 것도 나다. 열 때마다… 그 애 자리가 보여서.' },
      { who: ME, text: '…"아직 그대로군." 그 말, 그 뜻이었어요?' },
      { who: '교감', text: '……' },
      { who: '교감', text: '내일 기념식은 예정대로 한다. 허진 회장은 감사패를 받는다. 너희가 뭘 하든.' },
      '교감 선생님은 그 말만 남기고 교무실을 나갔다. 등이 작아 보였다.',
    );
    giveClue(CONFESSION);
    await walkActor(g2, 76.5, 15.4, 0.9);
    removeActor(g2);
    await say(
      { who: '이수아 선생님', text: '…지후야. 재민이, 찾을 수 있겠니?' },
      { who: ME, text: '…찾아볼게요.' },
      { who: FRIEND, text: '너네 아빠. 이제 진짜 다 물어봐야 해.' },
    );
    await fadeBlack();
    actors.length = 0;
    await showChapter('그날 저녁', 1.8);
    flags.thuEvening = true;
    flags.dadAt = 'table';
    companion.visible = companion.following = false;
    ambient = EVENING;
    setFloor('home', HOME_DOOR);
    await fadeInAsync();
    saveScene();
    await say('아빠는 식탁에 앉아 있다. 노트북은 꺼져 있다.', '…내일은 기념식이다. 오늘 물어봐야 한다.');
  },

  // 목요일 저녁: 아빠
  async dadThu() {
    if (flags.dadConfessed) {
      await say('아빠는 메모를 손에 쥔 채 말이 없다.');
      return;
    }
    if (flags.dadRefused) {
      if (await choose(['아빠가 침대 앞에 등을 돌리고 서 있다.'], ['재민 씨의 메모를 보여 준다', '나중에 온다'])) return;
      await say({ who: ME, text: '아빠, 아무 말 안 해도 돼. 이것만 봐 줘.' }, '접힌 메모에 적힌 자기 이름을 보고 아빠가 돌아섰다.');
      addHeart('dad', 1);
      await SCRIPTS.dadConfess();
      return;
    }
    if (flags.pressedMonday || flags.pushedDad) await say({who:'아빠',text:'또 그 얘기니? 이번엔 아빠 말도 끝까지 들어 줄래?'});
    if (route.heart.dad < 2 && hasClue('옥상 벽의 낙서')) {
      // 옥상 낙서를 봤다면, 아빠가 피하지 못한다
      await say(
        { who: ME, text: '아빠. 3층 중앙 계단 오른쪽 벽에 낙서 있더라. "너도 전학 가고 싶냐?"' },
        { who: ME, text: '그 밑에 작게. "미안하다. 아무것도 못 봤다고 했다. — J"' },
        '아빠가 일어서려다 그대로 멈췄다.',
        { who: '아빠', text: '…그게, 아직 있어?' },
        { who: '아빠', text: '……앉아. 이제는 말해야겠다.' },
      );
      addHeart('dad', 1);
      await SCRIPTS.dadConfess();
      return;
    }
    if (route.heart.dad < 2) {
      flags.dadRefused = true;
      await say(
        { who: ME, text: '아빠. 오늘 이수아 선생님이랑 교감 선생님 만났어.' },
        '아빠가 의자에서 일어났다.',
        { who: '아빠', text: '…그 얘기는 이제 그만하자.' },
        { who: '아빠', text: '피곤하다. 먼저 잘게.' },
      );
      await dadWalk('room', DAD_TO_ROOM);
      await say('아빠는 방으로 들어갔다. 검은 가방이 거실 구석에 그대로 놓여 있다.');
      return;
    }
    await say(
      { who: ME, text: '아빠. 오늘 이수아 선생님이랑 교감 선생님 만났어. 다 들었어. 시험, 쪽지, 생활기록부.' },
      '아빠가 한참 아무 말도 하지 않았다.',
      { who: '아빠', text: '…앉아. 이제는 말해야겠다.' },
    );
    await SCRIPTS.dadConfess();
  },

  // 목요일 밤: 아빠의 검은 가방 (아빠가 말을 피했을 때)
  async dadBag() {
    if (!flags.thuEvening || !flags.dadRefused || flags.readDiary || flags.dadConfessed) {
      await say('아빠의 검은 가방. 지퍼 틈으로 낡은 공책 모서리가 보인다.');
      return;
    }
    const open = await choose(['아빠의 검은 가방. 지퍼 사이로 낡은 공책 모서리가 보인다.'], ['열어 본다', '…그만둔다']) === 0;
    if (!open) return say('가방은 그대로 두자. 안방에 가서 아빠에게 메모를 직접 보여 드리면 어떨까.');
    flags.readDiary = true;
    addHeart('dad', -1);
    await say(
      '공책을 꺼냈다. 표지에 "1996"이라고 적혀 있다. 아빠의 일기장이다.',
      '"12월 18일. 점심 방송에 재민이 사연이 나왔다. 첫 글자. 알아챘다. 앨범 내 얼굴 뒤."',
      '"12월 19일. 담임이 물었다. 정재민 말이 맞냐고. 나는… 아무것도 못 봤다고 했다."',
      '"12월 20일. 재민이 가는 날. 나가지 않았다. 앨범도 열지 않았다."',
      '"셋, 친구를 버리지 않는다. 나는 버렸다."',
      '…등 뒤에서 발소리.',
    );
    await dadWalk('living', [[31, 10.9, 0.9], [27.5, 10.95, 0.8]]);
    await say(
      { who: '아빠', text: '…그거.' },
      '아빠가 서 있었다. 화를 내지 않았다. 그냥, 아주 지친 얼굴이었다.',
      { who: '아빠', text: '…그래. 이제는 말해야겠다.' },
    );
    await SCRIPTS.dadConfess();
  },

  async dadConfess() {
    flags.dadConfessed = true;
    await say(
      { who: '아빠', text: '재민이가 증거를 모았을 때, 아빠도 같이 있었어. 추리동아리 마지막 사건이었지.' },
      { who: '아빠', text: '재민이가 그랬어. 담임한테 같이 가자고. 너는 증인만 서 주면 된다고.' },
      { who: '아빠', text: '12월 18일 방과 후, 옥상 계단에서 진이 패거리가 아빠를 막았어. "너도 전학 가고 싶냐."' },
      { who: '아빠', text: '19일에 담임이 물었어. 정재민 말이 맞냐고. 아빠는… "아무것도 못 봤어요"라고 했어.' },
      ...(hasClue('옥상 벽의 낙서') ? [{ who: '아빠', text: '…옥상 벽, 그 밑의 작은 글씨. 진이 패거리가 긁어 놓은 말 밑에 아빠가 쓴 거야. 재민이한테 하는 사과였는데, 한 번도 직접은 못 했지.' }] : []),
      { who: '아빠', text: '셋, 친구를 버리지 않는다. …아빠가 버렸어.' },
      { who: '아빠', text: '사연도 들었어. 첫 글자. 알아챘어. 근데 앨범을 열지 않았어.' },
      { who: '아빠', text: '열면… 내가 비겁했다는 걸 다시 봐야 하니까.' },
      { who: '아빠', text: '재민이 가던 날도 안 나갔어. 그 뒤로 몇 번 전화가 왔는데, 안 받았어. 그러다 끊겼어.' },
    );
    giveClue(DAD_CLUE);
    addEvidence(1);
    await say(
      '재민 씨의 메모를 아빠 앞에 펼쳤다.',
      '"준호야, 이걸 찾았다면— 미안하다. 너까지 휘말리게 해서. 그리고 부탁한다."',
      '아빠가 메모를 조심스럽게 받아 들고 한참 내려다봤다.',
      { who: '아빠', text: '…미안하다고? 재민이가? 왜… 왜 걔가.' },
      '아빠가 울었다. 처음 보는 얼굴이었다.',
    );
    // 선택: 내일 같이 가 달라고 할지 — 아빠의 마음
    const ask = await choose(['…내일은 기념식이다.'], ['"내일, 같이 가 줘."', '"…아빠는 안 와도 돼. 내가 할게."']) === 0;
    if (ask) {
      addHeart('dad', 1);
      flags.dadComes = route.heart.dad >= 2;
      await say(
        { who: ME, text: '내일, 같이 가 줘. 아빠가 열지 못한 앨범, 내가 열었어. 이번엔 같이 가자.' },
        flags.dadComes
          ? { who: '아빠', text: '…가자. 이번엔. 30년 늦었지만.' }
          : { who: '아빠', text: '…생각해 볼게. 아빠가 거기 설 자격이 있는지.' },
      );
    } else {
      await say({ who: ME, text: '…아빠는 안 와도 돼. 내가 할게.' }, '아빠는 대답하지 않았다. 대신 메모를 오래 쥐고 있었다.');
    }
    await say(
      { who: '아빠', text: '재민이는 해원중으로 전학 갔어. …그 뒤는 아빠도 몰라.' },
      '…해원중. 찾아볼 수 있다. 내 방 책상에서.',
    );
  },

  // 목요일 밤: 정재민 경위에게 전화
  async callJaemin() {
    saveScene();
    flags.calledJaemin = true;
    await say(
      '"해원중 정재민" 검색.',
      '…졸업생 인터뷰 기사 하나. 2024년, 지역 신문.',
      '"해원중 출신 정재민 경위, 10년 추적 끝에 보이스피싱 조직 검거"',
      '사진 속 남자. 동그란 안경. 장난기는 사라졌지만… 그 얼굴이다.',
      '"증거 없이는 말하지 않는다. 학창 시절 동아리 규칙이었죠." — 정재민 경위',
    );
    giveClue(NEWS_CLUE);
    await say(
      '이번 달 해원경찰서 소식에도 정재민 경위 이름이 있다. 대표 번호로 전화를 걸었다. 밤 10시.',
      '…신호음.',
      { who: '당직 경찰관', text: '해원경찰서입니다.' },
      { who: ME, text: '저… 정재민 경위님 계세요? 개인적인 일인데요.' },
      { who: '당직 경찰관', text: '잠깐만요. …마침 계시네.' },
      '……',
      { who: '정재민', text: '정재민입니다.' },
      { who: ME, text: '…저, 서지후라고 합니다. 서준호 아들이에요.' },
      '긴 침묵.',
      { who: '정재민', text: '…준호, 아들.' },
      { who: '정재민', text: '준호는… 잘 지내니?' },
      { who: ME, text: '대전동산중 3층 잠긴 교실에서 앨범을 찾았어요. 사진 뒤의 쪽지도요.' },
      { who: '정재민', text: '……' },
      { who: '정재민', text: '그 사진, 내가 도려냈어. 준호라면 내 얼굴이 없어진 걸 꼭 알아볼 테니까.' },
      ...(!flags.rumorNote ? [{ who: ME, text: '쪽지는 게시판에 올리지 않았어요. 먼저 직접 여쭤보고 싶었어요.' }] : []),
      { who: '정재민', text: '…미안하다. 그 학교 일엔 다시 엮이고 싶지 않아. 30년이야. 다 끝난 일이다.' },
    );
    await say({ who: ME, text: '잠깐만요. 내일 오전 열 시에 학교 체육관에서 개교 기념식이 열려요.' });
    // 선택: 무슨 말로 붙잡을지 — 재민의 마음
    const pick = await choose(['전화가 끊길 것 같다. 뭐라고 해야 할까.'],
      ['메모의 마지막 줄을 읽어 드린다', '"아빠가… 울었어요."', '"내일 기념식에서 다 밝힐 거예요."']);
    if (pick === 0) {
      addHeart('jaemin', 2);
      await say(
        { who: ME, text: '"준호야, 이걸 찾았다면— 미안하다. 너까지 휘말리게 해서. 그리고 부탁한다. — J"' },
        { who: '정재민', text: '…그걸 찾았구나. 결국 준호가 아니라, 준호 아들이.' },
        { who: '정재민', text: '부탁한다고 썼었지. 열다섯 살짜리가 뭘 부탁할 수 있었을까. …수아를 부탁한다는 거였어.' },
      );
    } else if (pick === 1) {
      addHeart('jaemin', flags.dadComes ? 2 : 1);
      await say(
        { who: ME, text: '아빠가 울었어요. 사연 첫 글자, 알아챘는데 무서워서 앨범을 못 열었대요.' },
        ...(flags.dadComes ? [{ who: ME, text: '내일 아빠도 오겠다고 했어요.' }] : []),
        { who: '정재민', text: '…준호가.' },
        { who: '정재민', text: '알아챘구나. …그걸로 됐어. 그거면 됐다.' },
      );
    } else {
      await say(
        { who: ME, text: '내일 개교기념식에서 다 밝힐 거예요. 허진 앞에서.' },
        { who: '정재민', text: '…그러다 너만 다친다. 허진 집안은 그때도 힘이 셌어. 지금은 더하겠지.' },
      );
    }
    flags.jaeminMaybe = route.heart.jaemin >= 2;
    await say(flags.jaeminMaybe
      ? { who: '정재민', text: '…내일 열 시라고 했지? …약속은 못 한다. 그래도, 기억해 둘게.' }
      : { who: '정재민', text: '…늦었다. 끊자. 준호한테… 아니다. 끊을게.' });
    await say(
      '뚝. 전화가 끊겼다.',
      '내일은 금요일. 개교 82주년 기념식.',
      '30년 동안 잠겨 있던 교실의 문을, 내일은 꼭 열고 싶다.',
    );
    flags.ch3Done = true;
    await fadeBlack();
    await showChapter('3장 「1996년의 시험」 끝', 2.4);
    await SCRIPTS.ch4Start();
  },

  // ───────── 4장 「다시 열린 교실」 ─────────

  // 금요일 아침, 집
  async ch4Start() {
    Progress.chapter(4);
    await showChapter('4장\n다시 열린 교실', 2.4);
    await showChapter('11월 20일 금요일\n오전 7시 40분', 2.2);
    flags.ch4 = true;
    flags.dadAt = flags.dadComes ? 'table' : 'gone';   // 안 오는 아빠는 벌써 출근했다
    actors.length = 0;
    ambient = null;
    companion.visible = companion.following = false;
    setFloor('home', { x: 21.5, y: 11, dir: 'up' });
    await fadeInAsync();
    if (flags.dadComes) {
      await say(
        '아빠가 식탁에 앉아 있었다. 양복 차림. 넥타이를 몇 번이나 고쳐 매고 있다.',
        { who: '아빠', text: '…네 할머니가 졸업 선물로 사 주신 거라 못 버렸어. 그날 이후 처음 매 본다.' },
        { who: '아빠', text: '먼저 가 있어. 기념식 시작 전에 갈게. 이번엔… 간다.' },
      );
    } else {
      await say(
        '아빠는 벌써 출근하고 없었다. 식탁 위에 쪽지 한 장.',
        '"밥 먹고 가. — 아빠"',
        '…그 밑에, 지웠다가 다시 쓴 듯한 글씨. "미안하다."',
      );

    }
    await fadeBlack();
    await showChapter('오전 8시 10분\n2학년 4반', 1.8);
    setupDay(3, CLASS_SEAT);
    addActor('eunbi', 45.9, 10.8, 'down', 3);
    await fadeInAsync();
    await SCRIPTS.fridayClass();
  },

  // 2학년 4반: 마지막 작전 회의 → 최종 선택
  async fridayClass() {
    // 소문이 너무 커졌다 — 엔딩 3 「소문」
    CONFESSION.found = true; // 이전 버전 저장 호환
    // 최종 대결에서 져서 타이틀로 나가도, 이어하기는 이 작전 회의부터 (목요일 밤으로 돌아가지 않게)
    if (!flags.fridayCheckpoint) {
      flags.fridayCheckpoint = true;
      if (!Save.checkpoint({ floor: 3, x: CLASS_SEAT.x, y: CLASS_SEAT.y, dir: 'up' })) Toast.show('재시작 지점을 저장하지 못했다. 지금 나가면 이전 저장으로 돌아간다.');
    }
    if (route.rumor >= 4) return SCRIPTS.endingRumor();
    await say(
      { who: FRIEND, text: '…드디어 오늘이네.' },
      ...(flags.rumorOk && !flags.rumorNote ? [{who: FRIEND,text:'월요일 글은 지웠는데 캡처가 아직 돌아다녀.'}] : []),
      flags.rumorNote
        ? { who: '가은', text: '동문회 쪽에서 익명 게시판 글 신고했대. "허위 사실 유포". 허진, 벌써 눈치챘어.' }
        : { who: '가은', text: '허진 회장, 아홉 시 반에 학교 도착한대. 기념식은 열 시.' },
      { who: '가은', text: '생중계 카메라는 무대 바로 앞이야. …마이크 하나, 빼 둘 수 있어.' },
      { who: FRIEND, text: '어떻게 할 거야, 지후야? 네가 정해.' },
      '쪽지 원본. 재민 씨의 메모. 방명록. 감독 일지. 그리고 교감 선생님의 자백.',
      flags.suahTestify ? '…수아 선생님은 "내 입으로 말할게"라고 했다.' : '…수아 선생님은 "생각해 볼게"라고만 했다.',
      flags.dadComes ? '아빠는 "이번엔 간다"고 했다.' : '아빠는… 오지 않을지도 모른다.',
      flags.jaeminMaybe ? '재민 씨는 "기억해 둘게"라고 했다.' : '재민 씨는 전화를 끊었다.',
    );
    const options = ['기념식에서, 모두 앞에서 밝힌다', '기념식 전에 허진을 따로 만난다'];
    if (flags.dadComes) options.push('아빠에게 맡긴다');
    const review = options.length;
    options.push('단서 수첩 확인', '상욱이에게 묻기');
    let pick;
    do {
      pick = await choose(['30년 동안 잠겨 있던 교실. 어떻게 열까.'], options);
      if (pick === review) await Notebook.review();
      if (pick === review + 1) await SCRIPTS.friend();
    } while (pick >= review);
    flags.finalChoice = ['public', 'private', 'dad'][pick];
    if (flags.finalChoice === 'private') {
      await say(
        { who: ME, text: '모두 앞에서 망신 주는 게 목적이 아니야. 허진이 직접 인정하게 만들 거야.' },
        { who: FRIEND, text: '…따로 만나자고? 그 사람 혼자 안 올걸.' },
        { who: '가은', text: '아홉 시 반, 체육관 무대 옆에서 혼자 감사 인사 연습한대. 방송부가 마이크 설치하다 봤어.' },
      );
      return SCRIPTS.privateMeet();
    }
    if (flags.finalChoice === 'dad') {
      await say(
        { who: ME, text: '…아빠한테 맡길 거야. 아빠가 30년 전에 못 한 말이니까.' },
        '아빠한테 계획을 문자로 보냈다. 답장이 왔다. "알았다. 내가 먼저 말할게."',
        { who: FRIEND, text: '너네 아빠가 무대에 선다고? …멋있다.' },
        { who: ME, text: '증거는 내가 들고 있을게. 아빠가 말하면, 내가 증명할 거야.' },
      );
    } else {
      await say(
        { who: ME, text: '기념식에서 밝힐 거야. 30년 전엔 다들 조용히 덮었잖아. 이번엔 다 같이 보게 할 거야.' },
        { who: '가은', text: '…좋아. 마이크는 내가 줄게. 생중계는 끊기지 않게 할게.' },
        { who: FRIEND, text: '나는 네 옆에 서 있을게. 덩칫값은 해야지.' },
      );
    }
    await SCRIPTS.ceremony();
  },

  // 오전 10시, 체육관 — 개교 82주년 기념식
  async ceremony() {
    await fadeBlack();
    actors.length = 0;
    await showChapter('오전 10시\n체육관 — 개교 82주년 기념식', 2.2);
    setupCeremony();
    await fadeInAsync();
    await say(
      '체육관이 꽉 찼다. 학생, 선생님, 동문회 사람들. 무대 앞엔 방송부 카메라.',
      { who: '교감', text: '…다음은 감사패 전달이 있겠습니다. 모교 발전에 힘써 주신 허진 동문회장님.' },
      '박수 소리. 허진이 무대 가운데로 걸어 나왔다.',
      { who: '허진', text: '사랑하는 후배 여러분. 이 학교는 제 인생의 뿌리입니다.' },
      { who: '허진', text: '저는 이 교실들에서 정직과 용기를 배웠습니다.' },
      { who: FRIEND, text: '(…정직? 용기?)' },
    );
    const gaeun = actors.find(a => a.who === 'eunbi');
    await walkActor(gaeun, 107.5, 68.5, .55);
    await walkActor(gaeun, 99.5, 68.5, .65);
    if (flags.finalChoice === 'dad') {
      const dad = actors.find(a => a.who === 'dadSuit');
      await say('그때, 뒤쪽에서 누군가 일어섰다.', { who: '아빠', text: '…잠깐만요.' });
      await walkActor(dad, 97.5, 64.5, 1.4);
      dad.dir = 'up';
      await say(
        { who: '아빠', text: '저는 1998년 졸업생 서준호입니다. 1996년, 2학년 4반이었습니다.' },
        { who: '허진', text: '……준호?' },
        { who: '아빠', text: '30년 전에 하지 못한 말이 있습니다. 그때 저는 "아무것도 못 봤다"고 했습니다. 거짓말이었습니다.' },
        '체육관이 술렁였다. 아빠가 나를 돌아봤다.',
        { who: '아빠', text: '증거는… 제 아이가 찾았습니다.' },
        '가은이가 마이크를 건넸다. 카메라의 빨간 불이 나를 향했다.',
      );
    } else {
      await say(
        '…지금이다.',
        { who: ME, text: '잠깐만요!' },
        '수백 개의 눈이 한꺼번에 나를 봤다. 가은이가 재빨리 마이크를 건넸다.',
        '카메라의 빨간 불. 생중계 중.',
        { who: ME, text: '2학년 4반 서지후입니다. 그 감사패를 드리기 전에, 확인할 게 있어요.' },
        { who: ME, text: '1996년 12월 17일, 2교시 국어 시험. 허진 회장님은 그날 무엇을 하셨어요?' },
      );
    }
    await say(
      '허진의 얼굴에서 웃음이 사라졌다가, 금세 다시 걸렸다.',
      { who: '허진', text: '얘야, 마이크 잡으니까 어른들이 네 말 다 믿어 줄 것 같니? 애들 장난 갖고 어디서 사람을 협박범으로 몰아.' },
    );
    if (!await Experiment.start(EXPERIMENTS.final)) return;
    addEvidence(2);
    await walkActor(gaeun,107.5,68.5,.55);
    await walkActor(gaeun,107.5,61.5,.55);
    await SCRIPTS.testimonies();
  },

  // 대결 뒤: 누가 일어서 주는가
  async testimonies() {
    let count = 0;
    await say('체육관이 쥐 죽은 듯 조용해졌다.', { who: '허진', text: flags.finalChoice === 'dad' ? '준호야, 아들 뒤에 숨으니까 좀 낫냐? 네 말에 고개 끄덕여 줄 사람 하나라도 있어?' : '종이 쪼가리는 실컷 모았네. 그래, 여기서 내 눈 보고 증언할 사람이 누구야?' });
    if (flags.suahTestify) {
      count++;
      const s = actors.find(a => a.who === 'suah');
      await walkActor(s, 93.5, 64.5, 1.0);
      await say(
        '이수아 선생님이 교사석에서 걸어 나와 마이크 앞에 섰다.',
        { who: '이수아 선생님', text: '…있습니다. 제가 그 쪽지를 썼습니다. 1996년 2학년 4반, 이수아입니다.' },
        { who: '이수아 선생님', text: '허진 씨가 시켰습니다. 안 하면 저희 엄마 가게에 찾아오겠다고 했습니다.' },
        { who: '이수아 선생님', text: '30년 동안 제 탓이라고 말해 왔습니다. 오늘은 사실을 말하겠습니다.' },
      );
    }
    if (flags.dadComes && flags.finalChoice !== 'dad') {
      count++;
      await say(
        '뒤쪽에서 아빠가 일어섰다. 양복 차림.',
        { who: '아빠', text: '…저도 증인입니다. 1998년 졸업생 서준호. 그때 정재민과 함께 증거를 모았습니다.' },
        { who: '아빠', text: '그리고 겁이 나서 침묵했습니다. 30년 동안.' },
      );
    } else if (flags.finalChoice === 'dad') {
      count++;
    }
    if (flags.jaeminMaybe) {
      count++;
      const j = addActor('jaemin', 85.5, 74.5, 'right', 1);
      const stage = camFocus;
      camFocus = j;
      await say('…체육관 뒷문이 열렸다.');
      await walkActor(j, 90.5, 70.5, 1.4);
      j.dir = 'up';
      camFocus = stage;
      await say(
        '회색 점퍼. 동그란 안경. 숨이 조금 차 있다.',
        { who: '정재민', text: '…늦었습니다. 해원경찰서 정재민입니다. 1996년 2학년 4반이었고요.' },
        { who: '정재민', text: '증거 없이는 말하지 않는다. …그래서 30년 동안 말하지 않았습니다. 증거는 앨범 속에 두고 왔으니까.' },
        { who: '정재민', text: '그 증거를, 이 학생이 찾아 줬습니다.' },
        flags.dadComes ? '아빠와 재민 씨의 눈이 마주쳤다.' : '재민 씨는 객석을 한 번 둘러봤다. 누군가를 찾는 것처럼.',
      );
    }
    // 가은이를 믿고 전부 털어놓았다면: 방송부에 남은 30년 전 녹음을 체육관 스피커로 틀어 준다
    if (flags.toldEunbi) {
      count++;
      const stageView = camFocus;
      camFocus = { x: 103.5 * TILE, y: 64 * TILE };
      await say(
        '그때, 체육관 스피커가 지직거렸다.',
        { who: '1996년 DJ', text: '"…2학년 4반 J 학생이 보내 주셨어요. 이번 주에 전학을 간대요."' },
        '가은이가 방송 장비 앞에서 손을 들었다.',
        { who: '가은', text: '1996년 12월 18일 점심 방송 녹음입니다. 방송부에 30년 동안 남아 있던 기록이에요.' },
        { who: '가은', text: '문장마다 첫 글자를 이으면 "앨범 내 얼굴 뒤". 정재민 선배가 증거를 숨긴 자리예요.' },
        { who: '가은', text: '이 녹음이 그날 남긴 메모를 뒷받침합니다.' },
      );
      camFocus = stageView;
    }
    if (count >= 2) return SCRIPTS.endingOpen();
    return SCRIPTS.endingLocked('public', count);
  },

  // 기념식 전, 무대 옆에서 허진과 단둘이
  async privateMeet() {
    await fadeBlack();
    actors.length = 0;
    await showChapter('오전 9시 30분\n체육관 무대 옆', 2.0);
    setupDay(1, { x: 103.5, y: 62.5, dir: 'up' });
    companion.visible = companion.following = false;
    addActor('hyungseok', 105.5, 60.4, 'down', 1);
    await fadeInAsync();
    await say(
      '상욱이는 밖에서 기다리기로 했다. 나 혼자 무대 옆로 들어갔다.',
      '허진이 휴대폰 전면 카메라를 보며 웃는 표정을 연습하고 있었다.',
      { who: '허진', text: '야. 누가 널 여기까지 들여보냈어?' },
      { who: ME, text: '서지후예요. 서준호 아들이에요.' },
      { who: '허진', text: '서준호 아들이구나. 네 아비는 내 앞에서 찍소리도 못 했는데. 얼마 달래? 장학금으로 끊어 줘?' },
      { who: ME, text: '1996년 12월 17일, 2교시 국어 시험. 그 얘기를 하러 왔어요.' },
      { who: '허진', text: '고작 그거야? 네 아비가 삼십 년 묵은 애들 장난을 아직도 씹고 살아?' },
    );
    if (!await Experiment.start(EXPERIMENTS.final)) return;
    addEvidence(2);
    await say(
      '허진이 휴대폰 화면을 껐다.',
      { who: '허진', text: '…그 증거를 들고 기념식에 들어가면 어떻게 될까. 생중계라던데.' },
      { who: '허진', text: '감사패는 안 받아. 몸이 안 좋다고 하면 그만이야. 그쯤 해 줬으면 너도 입 닫아.' },
    );
    const ask = await choose(['허진은 사과할 생각이 없어 보인다.'],
      ['"이수아 선생님과 정재민 씨한테 사과하세요."', '"…감사패만 받지 마세요. 그걸로 됐어요."']) === 0;
    flags.apology = ask;
    if (ask) {
      await say(
        { who: ME, text: '이수아 선생님과 정재민 씨한테 사과하세요. 직접.' },
        { who: '허진', text: '……' },
        { who: '허진', text: '…수아한텐, 편지를 쓰지. 재민이한테도 쓰지. 받아 줄지는 모르겠지만.' },
      );
      addHeart('suah', 1);
    } else {
      await say({ who: ME, text: '…감사패만 받지 마세요. 그걸로 됐어요.' }, { who: '허진', text: '그래. 네 아비보단 눈치가 빠르네.' });
    }
    if (!(flags.dadComes && flags.jaeminMaybe)) return SCRIPTS.endingLocked('private');
    addActor('dadSuit',101.5,63.5,'right',1);
    addActor('jaemin',102.5,63.5,'right',1);
    await say(
      '무대 옆 통로에 아빠와 재민 씨가 나란히 서 있었다. 허진은 두 사람을 한참 보다가 고개를 끄덕였다.',
      '그날 기념식에서, 감사패 순서는 조용히 빠졌다.',
      '"동문회장님께서 몸이 좋지 않아 행사 시작 전에 돌아가셨습니다." 교감 선생님의 목소리가 조금 떨렸다.',
      '아무도 이유를 몰랐다. 우리 말고는.',
    );
    return SCRIPTS.endingReunion();
  },

  // ── 엔딩 1 「다시 열린 교실」 ──
  async endingOpen() {
    flags.ending = 1;
    if (flags.suahTestify) {
      await say(
        '교감 선생님이 마이크 앞에서 한참 서 있다가, 고개를 숙였다.',
        { who: '교감', text: '…정재민 학생의 생활기록부는, 제가 사실과 다르게 썼습니다. 허승원 운영위원장님의 요청으로.' },
      );
    }
    await say(
      ...(!flags.suahTestify ? ['교감 선생님은 끝내 마이크를 들지 못했다.'] : []),
      ...(flags.finalChoice === 'dad' ? [{who:'아빠',text:'지후야, 먼저 말할 기회를 줘서 고맙다. 이번엔 숨지 않았어.'}] : []),
      '허진은 감사패를 받지 못한 채 무대를 내려갔다. 아무도 박수를 치지 않았다.',
      '생중계 영상은 그날 오후 지역 뉴스에 나왔다.',
      '학교는 감사패 수여를 취소했다. 교육청은 감독 일지와 당시 학생들의 진술을 대조했다.',
      '몇 달 뒤에야 조사가 끝났다. 교감 선생님이 사직했고, 재민 씨의 생활기록부도 정정됐다.',
    );
    await fadeBlack();
    actors.length = 0;
    await showChapter('기념식 다음 월요일\n방과 후', 2.2);
    flags.ch4Room = true;
    showPadlock(false);
    setupDay(3, { x: 122.5, y: 12.9, dir: 'up' }, DUSK);
    if (!flags.dadComes && !flags.jaeminMaybe) addActor('suah',84.5,29.2,'up',2);
    if (flags.dadComes) addActor('dad', 116.5, 11.2, 'right', 3);
    if (flags.jaeminMaybe) addActor('jaemin', 119, 11.2, 'left', 3);
    await fadeInAsync();
    await say(
      ...(flags.gradSeen ? ['졸업앨범에 적힌 “정직과 용기?”가 떠올랐다. 허진이 연설에서 한 말이다.'] : []),
      '3층 잠긴 교실의 쇠사슬이 풀렸다. 문이 열려 있다.',
      '창문으로 들어오던 교실에, 처음으로 문으로 들어왔다.',
      '먼지를 털어 낸 칠판 구석에, 그 글씨가 아직 남아 있다. "미스터리 추리동아리"',
    );
    if (flags.dadComes && flags.jaeminMaybe) {
      await say(
        { who: '정재민', text: '…늦었다, 준호야.' },
        { who: '아빠', text: '……응. 30년.' },
        { who: '아빠', text: '재민아. 사연, 알아챘었어. 근데 무서워서 앨범을 못 열었어.' },
        { who: '정재민', text: '알아. 그래서 미안하다고 썼잖아. 너까지 휘말리게 해서.' },
        { who: '아빠', text: '…규칙 셋. 친구를 버리지 않는다. 내가 버렸는데.' },
        { who: '정재민', text: '아니. 네 아들이 다시 찾아 줬잖아.' },
        '두 사람이 동시에 나를 봤다. 그리고 동시에 웃었다. 사진 속 그 웃음이었다.',
      );
    } else if (flags.dadComes) {
      await say(
        { who: '아빠', text: '…재민이 자리가 저기였어. 맨 뒷줄 오른쪽 끝.' },
        { who: '아빠', text: '연락해 볼게. 이번엔 아빠가 먼저.' },
      );
    } else if (flags.jaeminMaybe) {
      await say(
        { who: '정재민', text: '…준호는 아직 못 오겠다더라. 괜찮아. 문이 열렸으니까.' },
        { who: '정재민', text: '언제든 들어올 수 있잖아.' },
      );
    } else {
      await say(
        { who: FRIEND, text: '…너네 아빠랑 재민 아저씨는 결국 안 오셨네.' },
        { who: ME, text: '괜찮아. 문이 열렸으니까. 언제든 들어올 수 있잖아.' },
      );
    }
    await SCRIPTS.finish(1);
  },

  // ── 엔딩 2 「미스터리 추리동아리」 ──
  async endingReunion() {
    flags.ending = 2;
    await fadeBlack();
    actors.length = 0;
    await showChapter('그날 오후\n3층 잠긴 교실', 2.2);
    flags.ch4Room = true;
    showPadlock(false);
    setupDay(3, { x: 122.5, y: 12.9, dir: 'up' }, DUSK);
    addActor('dadSuit', 116.5, 11.2, 'right', 3);
    addActor('jaemin', 119, 11.2, 'left', 3);
    await fadeInAsync();
    await say(
      '허진이 돌아간 뒤, 아빠가 교감 선생님께 부탁했다. "이제 그 아이 자리도 돌려주세요." 교감 선생님이 열쇠를 내밀었다.', '"이 문을 열 사람은… 너희인 것 같다."',
      '쇠사슬이 풀린 잠긴 교실. 기념식이 끝난 오후, 아빠와 재민 씨가 마주 섰다.',
      { who: '정재민', text: '…감사패, 안 받았다며. 네 애가 혼자 해냈다고.' },
      { who: '아빠', text: '…응. 나는 옆에 서 있기만 했어. 30년 전처럼은 아니게.' },
      { who: '정재민', text: '그거면 됐어.' },
      {who:'아빠',text:'재민아. 그날 네 편에 서지 못해서, 네 전화까지 피해서 미안해.'},
      {who:'정재민',text:'그 말 듣고 싶어서 전화했어. 다음엔 받아라. 내가 또 걸 테니까.'},
      ...(flags.apology ? ['며칠 뒤, 수아 선생님과 재민 씨에게 허진이 손으로 쓴 사과 편지가 한 통씩 도착했다.'] : []),
      '우리끼리만 아는 진실. 박수 없는 승리.',
      '그래도 이 교실의 문은 열렸고, 두 사람은 다시 같은 교실에 서 있다.',
      { who: '아빠', text: '…규칙 셋.' },
      { who: '정재민', text: '친구를 버리지 않는다.' },
    );
    await SCRIPTS.finish(2);
  },

  // ── 엔딩 3 「소문」 ──
  async endingRumor() {
    flags.ending = 3;
    await say(
      { who: FRIEND, text: '…지후야. 미안해.' },
      '익명 게시판 글은 밤새 수천 번 공유됐다. 쪽지 사진, 메모, 그리고 누군가 덧붙인 이름들.',
      '아침 7시, 학교 홈페이지에 공지가 떴다. "허위 사실 유포에 대해 법적 대응을 검토 중입니다. — 대전동산중 동문회"',
      { who: '가은', text: flags.tookAlbum ? '수아 선생님… 오늘 병가 내셨대. 교감쌤은 잠긴 교실에서 사라진 앨범을 찾고 계셔.' : '수아 선생님… 오늘 병가 내셨대. 교감쌤은 앨범을 증거물로 가져가셨고.' },
      '기념식은 예정대로 열렸다. 허진은 웃으며 감사패를 받았다.',
      ...(flags.suahTestify || flags.jaeminMaybe || flags.dadComes ? ['함께 말해 주겠다는 사람도 있었다. 하지만 선생님이 없는 자리에서 그분 이야기를 생중계할 순 없다.'] : []),
      '쪽지와 메모 원본은 내 손에 있다. 하지만 이름이 퍼진 지금, 당사자들 허락도 없이 무대에 설 수는 없다.',
      flags.myth5 && flags.myth6 && flags.myth7 ? '"잠긴 교실 7대 미신 외전 — 얼굴 파인 사진의 진실(?)"' : '"잠긴 교실 미신 — 얼굴 파인 사진엔 협박 쪽지가 숨어 있다(?)"',
      '…진실은, 미신이 되어 버렸다.',
    );
    await fadeBlack();
    await showChapter('그날 저녁', 1.8);
    ambient = EVENING;
    flags.dadAt = 'table';
    companion.visible = companion.following = false;
    actors.length = 0;
    setFloor('home', { x: 21.5, y: 11, dir: 'up' });
    await fadeInAsync();
    await say(
      { who: '아빠', text: '…학교 얘기 들었다.' },
      { who: ME, text: '…증거는 있었어. 근데 확인도 안 된 이름까지 퍼질 줄은 몰랐어.' },
      { who: '아빠', text: '그래도 넌 열어 봤잖아. 아빤 30년 동안 못 열었는데.' },
      {who:'아빠',text: flags.dadComes ? '오늘 학교까지 가서도 한마디 못 했어. …재민이한텐 아빠가 직접 연락할게.' : '…재민이한텐 아빠가 직접 연락할게. 그건 소문이 아니니까.'},
    );
    await SCRIPTS.finish(3);
  },

  // ── 엔딩 4 「다시 잠긴 교실」 ──
  async endingLocked(how, count = 0) {
    flags.ending = 4;
    if (how === 'public') {
      await say(
        '교감 선생님이 입을 열려다 마이크에서 손을 뗐다.',
        count ? (flags.toldEunbi ? '녹음만으로는 협박을 입증하기 어려웠다.' : '…한 사람의 증언만으로는 부족했다.') : '…아무도 일어서지 않았다.',
        count
          ? { who: '허진', text: '보세요. 그게 전부입니다. 30년 전 일을 누가 정확히 기억하겠습니까.' }
          : { who: '허진', text: '보세요. 증인은 없습니다. 저 애한테 박수라도 쳐 주시죠. 혼자서 소설 한 편을 다 썼는데.' },
        '동문회 측 변호사가 가은이의 카메라 앞을 막아섰다. 생중계가 끊겼다.',
        '기념식은 "잠시 소란이 있었습니다"라는 말과 함께 다시 이어졌다.',
      );
    } else {
      await say(
        flags.dadComes || flags.jaeminMaybe ? '…두 사람 중 한 사람만 왔다. 함께 약속을 확인할 수 없었다.' : '…약속을 지켜볼 두 사람이 오지 않았다.',
        '허진은 아무 일 없었다는 듯 기념식에 나타났다. 감사패를 받고, 웃었다.',
        '단둘이 나눈 이야기는, 단둘의 이야기로 끝났다.',
      );
    }
    await fadeBlack();
    actors.length = 0;
    camFocus = null;
    companion.visible = companion.following = false;
    setFloor(3, {x:122.5, y:16.9, dir:'up'});
    ambient = DUSK;
    showPadlock(true);
    await fadeInAsync();
    Sound.sfx('lock');
    await say(
      '그날 오후, 3층 잠긴 교실에는 여전히 쇠사슬이 감겨 있었다.',
      '교실은 다시 잠겼다.',
    );
    await fadeBlack();
    await showChapter('그날 밤', 1.8);
    ambient = EVENING;
    flags.dadAt = 'sofa';
    companion.visible = companion.following = false;
    actors.length = 0;
    setFloor('home', { x: 19.5, y: 11, dir: 'left' });
    await fadeInAsync();
    await say(
      '아빠가 거실 소파 앞에 있었다. 낡은 추리소설을 펼쳐 든 채.',
      { who: '아빠', text: '…지후야. 이리 와 봐.' },
      { who: '아빠', text: '추리동아리 첫 사건, 얘기해 줄까. 「사라진 체육복」. 재민이가 범인을 30분 만에 찾았지.' },
      { who: '아빠', text: '…다 얘기해 줄게. 하나도 빼지 않고.' },
      '교실은 다시 잠겼지만, 아빠는 이제 그 시절 이야기를 피하지 않았다.',
    );
    await SCRIPTS.finish(4);
  },

  // 엔딩 이름 → (숨은 에필로그) → 끝 → 크레딧 → 프롤로그
  async finish(n) {
    // 숨은 에필로그: 프롤로그에서 아빠의 학교 얘기를 들었고, 진실을 소문으로 만들지 않았다면
    const epilogue = flags.dadStory && !flags.rumorNote && (n === 1 || n === 2);
    let unlocked = Progress.ending(n, epilogue);   // 타이틀의 '엔딩 모음'
    await fadeBlack();
    await showChapter(`「${ENDINGS[n].name}」`, 3.2);   // 몇 번째 엔딩인지는 보여 주지 않는다
    if (epilogue) {
      await showChapter('에필로그\n「미스터리 추리동아리, 다시」', 2.6);
      actors.length = 0;
      flags.clubRoom = true;
      setupDay(3, { x: 117, y: 10.4, dir: 'up' }, DUSK);
      addActor('eunbi', 119.5, 10.4, 'up', 3);
      await fadeInAsync();
      await say(
        '한 달 뒤. 잠긴 교실에 다시 아이들의 웃음소리가 가득했다.',
        '책상 위에 동아리 등록 신청서가 놓여 있다.',
        '"동아리명: 미스터리 추리동아리"',
        '"부장: 2학년 4반 서지후 / 기록: 2학년 4반 변상욱 / 부원: 이가은"',
        flags.suahTestify || flags.apology ? '"지도 교사: 이수아"' : '"지도 교사: (구하는 중)"',
        { who: FRIEND, text: '근데 내가 왜 기록이야? 덩치로 보면 내가 부장인데.' },
        { who: '가은', text: '네 글씨가 제일 크잖아.' },
        ...(flags.myth5 && flags.myth6 && flags.myth7 ? [
          { who: '가은', text: '방금 보여 준 「7대 미신」도 네가 정리해. 다섯부터 일곱까지는 출처에 "변상욱이 지어냄"이라고 쓰고.' },
          { who: FRIEND, text: '…팩트 체크 너무하네.' },
        ] : []),
        { who: ME, text: '규칙은 그대로 갈 거야. 하나, 답은 언제나 맨 앞에 있다.' },
        { who: FRIEND, text: '둘, 증거 없이는 말하지 않는다.' },
        { who: '가은', text: '셋.' },
        '셋이 동시에 말했다.',
        '"친구를 버리지 않는다."',
      );
      await fadeBlack();
    }
    while (unlocked?.saved === false) {
      const action = await choose(['엔딩 기록 저장 실패. 저장 공간과 권한을 확인해 주세요. 기존 이어하기는 유지됩니다.'],
        ['다시 저장', '저장하지 않고 타이틀로']);
      if (action !== 0) break;
      unlocked = Progress.ending(n, epilogue);
    }
    if (unlocked?.saved && unlocked.added.length) {
      await showChapter(['엔딩 모음에 추가됨', ...unlocked.added, collectionStatus()].join('\n'), 4 + unlocked.added.length);
    }
    await showChapter('CLASS X\n사라진 교실\n\n— 끝 —', 3);
    await showChapter('제작자: 사람', 3.5);
    // 엔딩 모음은 유지하고 새 회차의 알람 장면으로 돌아간다.
    if (unlocked?.saved === false) pickMenu('title-nosave');
    else resetGame();
  },

  // ───────── 이스터에그 ─────────

  // 미신 다섯~일곱: 상욱이와 함께 학교 곳곳을 조사하면 그 자리에서 하나씩 지어낸다
  async myth(r) {
    await say(...r.text);
    if (r.myth === 5 && ++flags.bread === 3 && !flags.memory) {
      await say(
        '계산대 안쪽에서 목소리가 들렸다.',
        { who: '매점 아주머니', text: '빵 찾니? 소보로빵은 내일 아침에 들어와.' },
        { who: '매점 아주머니', text: '그 소보로빵, 30년째 같은 집 거야. 맛도 그대로고. 너네 아빠 학교 다닐 때도 이거 먹었을걸?' },
        { who: ME, text: '…아빠가 소보로빵 껍질만 떼어 먹는 거, 혹시 그때부터예요?' },
        { who: '매점 아주머니', text: '어머. 껍질만 먹는 애 하나 있었지. 꼭 친구랑 반 나눠서.' },
      );
    }
    const key = 'myth' + r.myth;
    if (flags[key] || !companion.following || flags.memory) return;
    flags[key] = true;
    await say(...{
      5: [
        { who: FRIEND, text: '…잠깐. 떠올랐어. 미신 다섯!' },
        { who: FRIEND, text: '매점에서 마지막 소보로빵을 산 사람은 그날 꼭 발표자로 뽑힌다.' },
        { who: ME, text: '그건 네가 지난주에 걸린 거잖아.' },
        { who: FRIEND, text: '그러니까 검증된 미신이지.' },
      ],
      6: [
        { who: FRIEND, text: '어, 이거다. 미신 여섯!' },
        { who: FRIEND, text: '밤 열두 시가 되면 음악실 피아노가 혼자서 교가를 친다. 그것도 2절까지.' },
        { who: ME, text: '…2절은 음악쌤도 못 치시던데.' },
        { who: FRIEND, text: '그래서 무서운 거야.' },
      ],
      7: [
        { who: FRIEND, text: '와, 이 정(正) 자 좀 봐. …미신 일곱 나왔다.' },
        { who: FRIEND, text: '옥상 벤치에 열세 번째로 앉는 사람은 다음 시험에서 이름을 안 쓰고 낸다.' },
        { who: ME, text: '그건 미신이 아니라 그냥 실수잖아.' },
        { who: FRIEND, text: '열세 번째니까 미신이야. 세어 봐, 열두 개 그어져 있어.' },
      ],
    }[r.myth]);
    const n = [5, 6, 7].filter(k => flags['myth' + k]).length;
    Toast.show(`잠긴 교실 7대 미신  ${4 + n} / 7`);
    if (n === 3) {
      await say(
        { who: FRIEND, text: '됐다…! 하나부터 일곱까지. 「잠긴 교실 7대 미신」 완성!' },
        { who: ME, text: '다섯부터는 잠긴 교실이랑 아무 상관 없는데.' },
        { who: FRIEND, text: '제목은 원래 제일 센 걸로 짓는 거야.' },
        { who: FRIEND, text: '…근데 그거 알아? 일곱 개를 다 모으면, 잠긴 교실이 대답한대.' },
        { who: ME, text: '그것도 방금 지어냈지.' },
      );
      if (Progress.secret('myths7')) Toast.show('엔딩 모음에 기록됨 · 「잠긴 교실 7대 미신」 완성');
    }
  },

  // 숨은 미신 여덟: 일곱 개를 다 모으고 상욱이와 잠긴 교실 문 앞에 서면, 안쪽 스피커가 혼자 켜진다
  // (2장에서 가은이가 말한 옛 녹음기 — 배선이 잠긴 교실 스피커로만 이어져 있다)
  async mythEight() {
    flags.myth8 = true;
    Sound.sfx('creak');
    await say(
      '자물쇠에 손을 대려는 순간이었다.',
      '…지지직.',
      '잠긴 문 너머에서, 아주 작게 소리가 새어 나온다.',
      { who: FRIEND, text: '…야. 야, 지후야. 들려?' },
      '지지지직— 교실 안쪽 스피커다.',
      { who: '문 너머의 목소리', text: '…J에게… 우리 첫 번째 규칙… 잊지 마…' },
      '딸깍.',
      '소리가 뚝 끊겼다. 복도가 다시 조용하다.',
    );
    if (flags.heardTape) {
      await say(
        { who: ME, text: '…방송실 그 테이프야. 옛 녹음기가 또 혼자 켜졌나 봐.' },
        { who: FRIEND, text: '설명이 되니까 더 무서워.' },
      );
    } else {
      await say(
        { who: ME, text: '…방금 그거, 사람 목소리였지?' },
        { who: FRIEND, text: '미신 하나. 그 교실에서 말소리가 들린다. …진짜였잖아!' },
        { who: ME, text: '"J에게", "첫 번째 규칙"… 누가 누구한테 남긴 말일까.' },
      );
    }
    await say(
      { who: FRIEND, text: '…알았다. 여덟 번째 미신.' },
      { who: FRIEND, text: '일곱 개를 다 모은 사람한테만, 잠긴 교실이 대답한다.' },
      { who: ME, text: '그럼 이제 8대 미신이야?' },
      { who: FRIEND, text: '아니. 여덟 번째는… 세면 안 되는 거야.' },
    );
    Progress.secret('myths7');
    if (Progress.secret('myth8')) Toast.show('엔딩 모음에 기록됨 · 숨은 미신 「여덟 번째」');
    else Toast.show('숨은 미신 「여덟 번째」');
  },

  // ── 이스터에그 (2026-12-14) ──
  // 두 번째 날, 창틀에 낀 상욱이
  async friendStuck() {
    if (flags.stuckEgg) return;
    flags.stuckEgg = true;
    await say(
      '뒤에서 끙, 하는 소리가 났다.',
      '상욱이는 창문에 어깨가 걸린 채 멈춰 있었다.',
      { who: FRIEND, text: '…나 꼈어.' },
      { who: FRIEND, text: '웃지 마. 웃지 말라고. 너 지금 웃고 있지.' },
      { who: ME, text: '(…어깨부터 넣으라니까.)' },
      '한 번, 두 번, 세 번 당겼다. 쑥—',
      { who: FRIEND, text: '…이거 7대 미신에 넣지 마라.' },
    );
  },

  // 1→2→3→4층 차례로 타고 나면: 진짜 5층 버튼
  async roofUnlocked() {
    await say(
      '띵— 4층.',
      '내리려는데 버튼판에서 불빛 하나가 깜빡였다.',
      '…1, 2, 3, 4 위에 못 보던 버튼이 있다. "5"',
    );
    if (companion.following && !flags.memory) {
      await say(
        { who: FRIEND, text: '야, 야. 그거 5층 버튼이지? 우리 학교 4층까지밖에 없잖아.' },
        { who: ME, text: '…한 번 눌러 볼까?' },
      );
    }
  },

  // 옥상에 처음 도착
  async roofArrive() {
    if (flags.roofSeen) return;
    flags.roofSeen = true;
    await say(
      '띵— 5층.',
      '문이 열리자 찬 바람이 훅 들어왔다.',
      '…옥상이다. 하늘이 엄청 가깝다.',
    );
    if (companion.following && !flags.memory) {
      await say(
        { who: FRIEND, text: '1층, 2층, 3층, 4층 차례로 타면 옥상에 간다… 이거 미신 아니었어?' },
        { who: ME, text: '그런 미신도 있었어?' },
        { who: FRIEND, text: '…방금 내가 만들었어. 근데 진짜잖아.' },
      );
    }
  },

  // 옥상 오락실 게임기: 예를 고르면 옥상이 그대로 무대가 된다 (zombie.js)
  async arcade() {
    const pick = await choose(['낡은 오락실 게임기다. 화면에 초록색 좀비들이 깜빡거린다.', '"옥상 좀비 서바이벌" — 좀비 처치 슈팅 게임을 플레이할까?'], ['예', '아니요']);
    if (pick !== 0) return;
    if (companion.following && !flags.memory) await say({ who: FRIEND, text: '오, 나도 할래. 나는 권총으로 엄호한다!' });
    await fadeAsync(() => Zombie.start());
  },

  // 엘리베이터 일곱 번째: 없는 5층 버튼
  async elevatorEgg() {
    await say(
      '5층 버튼을 눌렀다.',
      '…아무 일도 일어나지 않는다. 다시 보니 버튼은 1, 2, 3, 4뿐이다.',
    );
    if (companion.following && !flags.memory) {
      await say(
        { who: FRIEND, text: '야. 방금 5층 버튼 봤어? …봤지?' },
        { who: FRIEND, text: '됐다, 번외 미신! 엘리베이터를 일곱 번 타면 없는 5층 버튼이 생긴다.' },
        { who: ME, text: '7대 미신이라며.' },
        { who: FRIEND, text: '…여덟 번째는 원래 비밀이야.' },
      );
    }
  },

  // 방송실 믹서: 마이크 테스트
  async micEgg(r) {
    if (flags.micEgg || flags.memory || !flags.afterSchool) return say(...r.text);
    flags.micEgg = true;
    await say(
      '믹서 앞에 마이크가 하나 꽂혀 있다. 빨간 불은 꺼져 있다.',
      '…꺼져 있는 거 맞겠지.',
      { who: ME, text: '아, 아. 마이크 테스트. 하나, 둘.' },
      '…온 학교 스피커에서 내 목소리가 울려 퍼졌다. "하나, 둘."',
      '복도 저편에서 누군가 외쳤다. "방금 누구야!"',
    );
    if (actors.some(a => a.who === 'eunbi' && a.floor === floor.map.n)) await say({ who: '가은', text: '그 불, 고장 나서 늘 꺼져 보이는 거야!! 빨리 내려놔!' });
    else if (companion.following) await say({ who: FRIEND, text: '야!! 튀어!!' });
  },

  // 체육관 골대: 열 번째에 들어간다
  async hoopEgg() {
    const n = ++flags.hoop;
    if (n < 10) {
      await say(n === 1 ? '농구 골대. 공 하나가 굴러다닌다. 던져 봤다. …안 들어갔다.' : n < 5 ? '또 던졌다. …안 들어갔다.' : n < 9 ? '또. …림에 맞고 튕겼다.' : '아홉 번째. …아깝다.');
      return;
    }
    if (n > 10) return say('골대. 이제 됐다. 한 번이면 충분하다.');
    await say('열 번째. 공이 높이 떴다.', '…철썩.', '들어갔다.', '체육관은 텅 비어 있다. …아무도 못 봤겠지?');
    if (companion.following && !flags.memory) await say({ who: FRIEND, text: '…방금 봤어. 나 봤어. 근데 아무도 안 믿을 거야.' });
  },

  // 컴퓨터실 PC: 누가 검색하다 만 화면
  async pcEgg(r) {
    if (flags.pcEgg) return say(...r.text);
    flags.pcEgg = true;
    await say(
      '맨 앞자리 컴퓨터만 화면이 켜져 있다.',
      '검색창에 누가 치다 만 글자. "CLASS X 공략 엔딩 전부"',
      { who: ME, text: '…누가 이런 걸 검색해.' },
      '검색 결과: 0건.',
    );
  },

  // 문서보관실 졸업앨범: 1998년 졸업생 허진
  async gradAlbumEgg(r) {
    if (!flags.foundAlbum) return say(r.text[0], '…1996년 2학년 4반 학급 앨범만 빠져 있다. 어디 갔지?');
    if (!flags.foundNote) return say(...r.text);
    flags.gradSeen = true;
    await say(
      '졸업앨범. "대전동산중학교 1998년 졸업" — 아빠네 졸업 연도다.',
      '3학년 단체 사진. 맨 앞줄 가운데, 팔짱을 끼고 웃는 학생. 허진.',
      '사진 아래에 누가 연필로 아주 작게 써 놓았다.',
      '"정직과 용기?"',
      '…누가, 언제 쓴 걸까.',
    );
  },

  // 사물함 앞에 한참 서 있으면 (storyTick)
  async lockerEgg() {
    await say(
      '사물함 앞에 가만히 서 있었다. 아까 교감 선생님이 서 있던 바로 그 자리다.',
      { who: FRIEND, text: '…뭐 해?' },
      { who: ME, text: '…아직 그대로군.' },
      { who: FRIEND, text: '하지 마! 목소리까지 똑같아서 소름 돋았잖아!' },
    );
  },

  // 잠긴 교실 달력을 한 번 더 보면
  async calendarEgg() {
    flags.sawDec23 = true;
    await say(
      '달력을 다시 들여다봤다.',
      '…23일 칸에 적힌 계획이 두 줄로 지워져 있다.',
      '"품평회 — 우리가 만든 게임, 공개하는 날! (예정)"',
      { who: ME, text: '20일 동그라미 다음 주네. 결국 취소된 걸까?' },
      { who: FRIEND, text: '재밌었을까? 나도 해 보고 싶다.' },
    );
  },

  // ───────── 상욱이에게 묻기 (Q) ─────────
  async friend() {
    // 진행이 그대로인데 같은 자리에서 계속 물으면 점점 귀찮아한다
    const sig = JSON.stringify([floor.map.n, flags, CLUES.filter(c => c.found).map(c => c.name)]);
    nag.n = sig === nag.sig ? nag.n + 1 : 1;
    nag.sig = sig;
    if (nag.n >= 5 && !flags.ch4) {
      if (nag.n < 8) {
        await say({ who: FRIEND, text: nag.n === 5 ? '…아까 말했잖아. 그대로야.' : '똑같다니까.' });
      } else {
        nag.n = 0;   // 한 번 투덜대고 나면 다시 제대로 알려 준다
        await say({ who: FRIEND, text: '…너 지겹지도 않냐.' }, { who: ME, text: '(…조금.)' });
      }
      return;
    }
    let pages;
    if (flags.ch4) {
      await say({ who: FRIEND, text: '무대에선 증언이랑 녹음이 힘이 될 거야. 따로 만나려면 아빠랑 재민 아저씨 둘 다 와야 하고.' });
      return;
    }
    if (flags.ch3) {
      if (flags.gyogamSeen && !flags.gyogamWon) pages = [{ who: FRIEND, text: '교무실 다시 들어가자. 교감쌤 "직접 봤다"는 거, 감독표랑 맞춰 보면 돼.' }];
      else if (flags.gotGuestbook) pages = [{ who: FRIEND, text: '교무실! 방명록 서명이랑 쪽지 뒷면, 수아 선생님 앞에서 맞춰 보자.' }];
      else if (flags.suahMemDone) {
        pages = [{ who: FRIEND, text: '체육관 무대 옆에 방명록 있어. 앞마당에서 운동장 오른쪽 아래로 내려가. 울타리가 끝나는 쪽에 입구가 있어.' }, { who: FRIEND, text: '허진 글씨만 있으면 돼.' }];
        if (!hasClue('옥상 벽의 낙서')) pages.push({ who: FRIEND, text: '…근데 아까 3층 중앙 계단 오른쪽에 이상한 낙서 있더라. "전학 가고 싶냐"였나. 소름.' });
      }
      else pages = [{ who: FRIEND, text: '교무실은 2층 중앙 계단 바로 오른쪽 제1연구실이야. 수아 선생님, 가운데 자리.' }];
      await say(...pages);
      return;
    }
    if (flags.ch2) {
      if (flags.foundNote) pages = [{ who: FRIEND, text: '창문! 나가서 얘기하자.' }];
      else if (flags.inRoom2) pages = [{ who: FRIEND, text: '뒤쪽 사물함 맨 끝 칸. 앨범 속 파인 사진, 그 뒤야.' }];
      else if (flags.roomAgain) pages = [{ who: FRIEND, text: '3층 다목적교실2 창문. …이번이 진짜 마지막이다.' }];
      else if (flags.toBroadcast) {
        pages = [{ who: FRIEND, text: '1층 방송실. 오른쪽 아래 자료 캐비닛을 열어 보자.' }];
        if (!hasClue('1996년 학교신문')) pages.push({ who: FRIEND, text: '아, 4층 복지실에 1996년 학교신문 있던데. 방송부 소식도 실렸을걸?' });
      } else pages = [
        { who: FRIEND, text: '1층 자료실. 교사 휴게실이랑 협의회실 사이야.' },
        { who: FRIEND, text: '작은 방인데, 안쪽 책장에 옛날 보고서철이 꽂혀 있어.' },
      ];
      await say(...pages);
      return;
    }
    if (flags.leftRoom) {
      pages = [{ who: FRIEND, text: '오늘은 집에 가자. 1층 현관.' }, { who: FRIEND, text: '…너네 아빠, 그 사람 누군지 알고 계실 거야.' }];
    } else if (flags.foundAlbum) {
      pages = [{ who: FRIEND, text: missingRoomClues().length ? '나가기 전에 살펴볼까? ' + missingRoomClues().map(c => c.name).join(', ') : '창문! 들어온 데로 나가자, 얼른!' }];
    } else if (flags.inRoom) {
      const left = missingRoomClues().length;
      pages = left
        ? [{ who: FRIEND, text: missingRoomClues().map(c => c.name).join(', ') + '… 이쪽도 볼까?' }, { who: FRIEND, text: '…아까 뒤쪽 사물함 하나 문이 덜 닫혀 있던데. 나는 무서워서 못 열어.' }]
        : [{ who: FRIEND, text: '뒤쪽 사물함! 문 덜 닫힌 거. 그거 열면 끝이야.' }];
    } else if (flags.checkedKeys) {
      pages = [{ who: FRIEND, text: '3층 다목적교실2. 운동장 쪽 창문이야.' }, { who: FRIEND, text: '…나 진짜 좁은 데 무서운데.' }];
    } else if (flags.triedDoor) {
      pages = [{ who: FRIEND, text: '1층 행정실 열쇠함. 중앙현관 바로 왼쪽이야.' }];
    } else if (flags.afterSchool) {
      pages = [{ who: FRIEND, text: '잠긴 교실은 3층 다목적교실2 바로 오른쪽이야.' }, { who: FRIEND, text: '…문 앞까지만 가 보자. 앞까지만.' }];
    } else {
      pages = [{ who: FRIEND, text: '…' }];
    }
    await say(...pages);
  },
};

// 상욱이에게 같은 걸 몇 번째 묻는 중인지 (저장하지 않는다)


// 자유롭게 움직이는 동안 매 프레임 (main.js): 잠긴 교실 사물함 앞에 10초 동안 가만히 서 있으면 — 교감 흉내
let lockerIdle = 0;
function storyTick(dt) {
  if (flags.lockerEgg || !flags.foundAlbum || flags.leftRoom || floor.map.n !== 3 || !companion.following) return;
  const tx = player.x / TILE, ty = player.y / TILE;
  const near = tx > 114.5 && tx < 121.5 && ty > 10 && ty < 13;
  lockerIdle = near && !player.moving ? lockerIdle + dt : 0;
  if (lockerIdle >= 10) {
    lockerIdle = 0;
    flags.lockerEgg = true;
    runScript('lockerEgg');
  }
}

// ── 타이틀 메뉴: 이어하기 · 처음부터 · 장 고르기 · 엔딩 모음 ──
const CHAPTERS = {
  1: ['잠긴 교실', '월요일'],
  2: ['사라진 얼굴', '화·수요일'],
  3: ['1996년의 시험', '목요일'],
  4: ['다시 열린 교실', '금요일'],
};
// 엔딩 모음: 본 엔딩은 줄거리, 못 본 엔딩은 힌트
const ENDINGS = {
  1: { name: '다시 열린 교실', text: '기념식 생중계 앞에서 증인들이 일어섰다. 30년 만에 진실이 밝혀졌다.', hint: '모두가 보는 앞에서 말하려면, 함께 일어서 줄 사람이 있어야 한다.' },
  2: { name: '미스터리 추리동아리', text: '아무도 박수 치지 않은 승리. 잠긴 교실의 문이 열리고 아빠와 재민 씨가 다시 마주 섰다.', hint: '조용히 끝내는 길에도, 약속을 지켜볼 사람이 필요하다.' },
  3: { name: '소문', text: '진실은 익명 게시판의 소문이 되어, 지키려던 사람들까지 다치게 했다.', hint: '상욱이의 휴대폰을 너무 쉽게 허락하면…' },
  4: { name: '다시 잠긴 교실', text: '교실은 다시 잠겼다. 하지만 그날 밤, 아빠가 동아리 첫 사건을 들려줬다.', hint: '혼자서는 열 수 없는 문도 있다.' },
};
const EPILOGUE = { name: '미스터리 추리동아리, 다시', text: '한 달 뒤, 잠긴 교실에 다시 아이들의 웃음소리가 들린다. 책상 위에는 동아리 등록 신청서.', hint: '월요일 아침, 아빠의 옛날이야기에 귀 기울이고, 찾아낸 쪽지를 게시하지 않은 채 문을 연다면.' };

// 메뉴 한 화면을 띄우고 고른 항목의 id 를 기다린다 (main.js 가 pickTitleMenu 를 부른다)
let titlePick = null;
function pickTitleMenu(id) {
  if (id === 'developer') {
    openDevMenu();
    return;
  }
  const r = titlePick;
  titlePick = null;
  if (r) r(id);
}
function askTitle(title, items, message = '', at = 0) {
  document.querySelector('#titlemenu .mn-title').textContent = title;
  if (!TitleMenu.isOpen) TitleMenu.open(items);
  TitleMenu.show(items, message, at);
  return new Promise(r => { titlePick = r; });
}

async function titleMenu() {
  let at = 0;
  for (;;) {
    const saved = Save.load();
    const items = [];
    if (saved) items.push({ id: 'continue', label: devUnlocked ? '이어하기 (개발자 저장)' : '이어하기' });
    items.push({ id: 'new', label: '처음부터' });
    items.push({ id: 'chapter', label: '장 고르기' });
    items.push({ id: 'gallery', label: `엔딩 모음  ${Progress.count-Number(Progress.epilogue)}/4` });
    items.push({ id: 'developer', label: '개발자 메뉴' });
    let msg = '';
    if (saved) {
      const w = new Date(saved.savedAt);
      msg = `저장된 기록: ${w.getMonth() + 1}월 ${w.getDate()}일 ${w.getHours()}시 ${String(w.getMinutes()).padStart(2, '0')}분`;
    }
    const id = await askTitle('CLASS X', items, msg, Math.min(at, items.length - 1));
    if (id === 'refresh') continue;   // 개발자 잠금이 풀리면 저장 칸이 바뀌어 목록을 새로 만든다
    at = Math.max(0, items.findIndex(it => it.id === id));
    if (id === 'continue') {
      TitleMenu.close();
      return { id, saved };
    }
    if (id === 'new') {
      if (saved && !(await confirmDrop())) continue;
      TitleMenu.close();
      return { id };
    }
    if (id === 'chapter') {
      const n = await chapterMenu();
      if (!n || (saved && !(await confirmDrop()))) continue;
      TitleMenu.close();
      return { id, n };
    }
    if (id === 'gallery') await galleryMenu();
  }
}

async function confirmDrop() {
  const id = await askTitle('확인',
    [{ id: 'no', label: '아니요' }, { id: 'yes', label: '네' }],
    '새 진행이 저장되면 기존 이어하기가 바뀌어.\n계속할까?');
  return id === 'yes';
}

// 한 번 들어가 본 장만 고를 수 있다
async function chapterMenu() {
  let at = 0;
  let msg = '이전 선택이 유지돼. 소문 엔딩을 바꾸려면\n1장이나 2장의 게시판 선택부터 바꿔 봐.';
  for (;;) {
    const items = [1, 2, 3, 4].map(n => ({
      id: 'ch' + n,
      label: Progress.hasChapter(n) ? `${n}장 「${CHAPTERS[n][0]}」 · ${CHAPTERS[n][1]}` : `${n}장  ???`,
    }));
    items.push({ id: 'back', label: '돌아가기' });
    const id = await askTitle('장 고르기', items, msg, at);
    if (id === 'back') return 0;
    const n = +id.slice(2);
    at = n - 1;
    if (Progress.hasChapter(n)) return n;
    msg = '아직 가 보지 않은 장이다.';
  }
}

// 여덟 번째 미신: 일곱 개를 다 모았고, 상욱이가 곁에 있고, 기억 속이 아닐 때 한 번
function mythEightReady() {
  return flags.myth5 && flags.myth6 && flags.myth7 && !flags.myth8 &&
    companion.following && !flags.memory && !flags.ending;
}

// 엔딩 모음 아래쪽의 숨은 기록
const SECRETS = [
  { key: 'myths7', name: '잠긴 교실 7대 미신',
    text: '하나, 밤마다 말소리. 둘, 지워지지 않는 칠판 글씨. 셋, 얼굴 파인 사진. 넷, 교감 선생님.\n다섯, 소보로빵. 여섯, 피아노 교가 2절. 일곱, 옥상 벤치 열세 번째. (다섯부터는 상욱이가 지어냄)',
    hint: '상욱이와 함께 다니면 미신이 늘어난다. 빵, 피아노, 벤치.' },
  { key: 'myth8', name: '여덟 번째 미신',
    text: '일곱 개를 다 모은 사람한테만, 잠긴 교실이 대답한다.\n"…J에게… 우리 첫 번째 규칙… 잊지 마…"',
    hint: '일곱 개를 다 모은 뒤, 상욱이와 함께 그 문 앞에 서 보자.' },
];

function collectionStatus() {
  const secrets = SECRETS.filter(k => Progress.hasSecret(k.key)).length;
  return '엔딩 ' + (Progress.count - Number(Progress.epilogue)) + '/4 · 에필로그 ' + Number(Progress.epilogue) + '/1' +
    (secrets ? ` · 미신 ${secrets}/${SECRETS.length}` : '');
}

async function galleryMenu() {
  let at = 0;
  let msg = '본 엔딩을 고르면 줄거리를,\n못 본 엔딩을 고르면 힌트를 보여 준다.';
  for (;;) {
    const list = [1, 2, 3, 4].map(n => ({ ...ENDINGS[n], seen: Progress.seenEnding(n) }));
    list.push({ ...EPILOGUE, seen: Progress.epilogue, epilogue: true });
    for (const k of SECRETS) list.push({ ...k, seen: Progress.hasSecret(k.key), secret: true });
    const drawn = Progress.drawingCount;
    list.push({
      name: 'CJW 그림', drawings: true, seen: drawn > 0, label: `✎ CJW 그림 ${drawn}/${DRAWINGS.length}`,
      text: drawn >= DRAWINGS.length
        ? '학교에 있는 CJW 그림을 전부 찾았다.\n그 게임 제작자, 공부는 언제 하는 걸까.'
        : `지금까지 찾은 CJW 그림 ${drawn}장. 아직 ${DRAWINGS.length - drawn}장이 학교 어딘가에 있다.\n책상, 이젤, 벽, 책장, 상자… 조사하기를 아끼지 말자.`,
      hint: '책상 위, 이젤, 벽, 책장, 무대 뒤… 어딘가에 CJW 싸인이 있다.',
    });
    const items = list.map((e, i) => ({
      id: 'e' + i,
      label: e.drawings ? (e.seen ? e.label : '그림  ???') : e.secret
        ? (e.seen ? `✔ 「${e.name}」` : '미신  ???')
        : e.seen ? (e.epilogue ? '에필로그 ' : '') + `「${e.name}」` : '???',
    }));
    items.push({ id: 'back', label: '돌아가기' });
    const id = await askTitle(collectionStatus(), items, msg, at);
    if (id === 'back') return;
    at = +id.slice(1);
    const e = list[at];
    msg = e.seen ? `「${e.name}」\n${e.text}` : `힌트: ${e.hint}`;
  }
}

// ── 시작 ──
async function startStory(withTitle) {
  const run = ++storyRun;
  let saveStart = false;
  cutscene = true;
  fade.alpha = 1;
  fade.dir = 0;
  setFloor('home', HOME_START);
  try {
    if (withTitle) await showTitle();
    if (run !== storyRun) return;
    if (withTitle) {
      const pick = await titleMenu();
      if (run !== storyRun) return;
      if (pick.id === 'continue') {
        Save.restore(pick.saved);
        if (flags.fridayCheckpoint && !flags.ending) {
          // 금요일 작전 회의에서 다시
          actors.length = 0;
          addActor('eunbi', 45.9, 10.8, 'down', 3);
          await fadeInAsync();
          await SCRIPTS.fridayClass();
          currentRegion = null;
          return;
        }
        await fadeInAsync();
        return;
      }
      if (pick.id === 'chapter') {
        Progress.restoreChapter(pick.n);
        await SCRIPTS['ch' + pick.n + 'Start']();
        // 금요일은 작전 회의 직전 전용 체크포인트를 사용한다.
        saveStart = pick.n !== 4;
        currentRegion = null;
        return;
      }
    }
    await SCRIPTS.wakeUp();
    saveStart = true;
    currentRegion = null;
  } catch (e) {
    if (e !== STOP) throw e;
  } finally {
    if (run === storyRun) {
      cutscene = false;
      // 자유 이동이 가능해진 다음에만 새 기록으로 교체한다.
      if (saveStart) Save.saveStart();
    }
  }
}

// Esc 메뉴의 '처음부터 다시'
function restartStory() {
  stopStory();
  resetFlags();
  startStory(false);
}

// 진행 중인 컷신·대사·화면 전환을 모두 멈춘다 (처음부터 다시, 개발자 메뉴 이동)
function stopStory() {
  railScene=null;
  storyRun++;
  setPoster(false);
  titleEl.classList.remove('show');
  chapterEl.classList.remove('show');
  TitleMenu.close();
  titlePick = null;
  closeDialog();
  Experiment.abort();
  cutscene = false;
  Object.assign(fade, { alpha: 0, dir: 0, action: null, done: null });
  actors.length = 0;
}

// ─────────────────────────────────────────────
// 개발자 메뉴 (` 키) — 테스트할 때 원하는 장소·이야기 단계로 바로 가기
// ─────────────────────────────────────────────

// [이름, 장소, x, y] (x, y 는 발밑 위치, 타일 단위)
const DEV_SPOTS = [
  ['집 · 내 방', 'home', 5, 8],
  ['집 · 거실', 'home', 21, 11],
  ['버스 (창밖 풍경)', 'bus', 13.5, 4.95],
  ['1층 · 앞마당', 1, 60, 49],
  ['1층 · 중앙현관', 1, 60, 40],
  ['1층 · 행정실', 1, 46, 40],
  ['1층 · 방송실', 1, 71.5, 40],
  ['1층 · 자료실', 1, 30, 25],
  ['2층 · 교무실', 2, 76, 12.4],
  ['1층 · 체육관', 1, 98.5, 68.5],
  ['3층 · 2학년 4반', 3, 45.9, 13.4],
  ['3층 · 잠긴 교실 문 앞', 3, 122.5, 17],
  ['3층 · 잠긴 교실 안', 3, 113, 4.8],
  ['3층 · 다목적교실2', 3, 109, 4.8],
  ['3층 · 중앙 계단 옆', 3, 71, 17],
  ['5층 · 옥상 (엘리베이터 이스터 에그)', 'roof', 20, 5.7],
];

// 이야기 단계: 그 시점까지의 플래그·단서를 맞추고 그 자리로
const DEV_STAGES = [
  ['처음부터 (타이틀)', 'title'],
  ['프롤로그 — 2학년 4반 아침 (내기)', 'class'],
  ['1장 — 방과 후, 상욱이와', 'after'],
  ['1장 — 열쇠함 본 뒤 (다목적교실2 창문으로)', 'keys'],
  ['1장 — 잠긴 교실 안', 'room'],
  ['1장 — 앨범 찾은 뒤 (교감 장면 끝)', 'album'],
  ['1장 — 월요일 저녁, 집', 'evening'],
  ['2장 — 화요일 점심 (자료실로)', 'ch2'],
  ['2장 — 화요일 저녁, 집 (아빠)', 'tue'],
  ['2장 — 수요일 점심 (가은)', 'wed'],
  ['2장 — 방송실 앞 (사연 녹음·해독)', 'tape'],
  ['2장 — 해독 후, 잠긴 교실 다시 (앨범 두고 온 경우)', 'room2'],
  ['3장 — 목요일 1교시 국어', 'ch3'],
  ['3장 — 교무실 (이수아의 기억 들어가기)', 'suah'],
  ['3장 — 기억에서 돌아옴 (방명록 찾으러)', 'guest'],
  ['3장 — 방명록 얻음 (교무실로: 필체·감독표 대결)', 'hand'],
  ['3장 — 목요일 저녁 (아빠 마음 높음)', 'thu'],
  ['3장 — 목요일 저녁 (아빠 마음 낮음 → 가방)', 'thulow'],
  ['4장 — 금요일 (증인 모두: 엔딩 1·2)', 'd5high'],
  ['4장 — 금요일 (증인 없음: 엔딩 4)', 'd5low'],
  ['4장 — 금요일 (소문 많음: 엔딩 3)', 'd5rumor'],
];

const findClue = name => { const c = CLUES.find(k => k.name === name); if (c) c.found = true; };

function devStage(stage) {
  stopStory();
  ambient = null;
  setPlayerLook(null);
  resetFlags();
  for (const c of CLUES) c.found = false;
  if (stage === 'title') {
    startStory(true);
    return;
  }
  Object.assign(flags, { talkedDad: true });
  if (stage === 'class') {
    setFloor('home', HOME_DOOR);
    runScript('leaveHome');
    return;
  }
  flags.betLost = flags.afterSchool = true;
  if (stage === 'after') {
    setupAfterSchool();
    return;
  }
  Object.assign(flags, { triedDoor: true, checkedKeys: true });
  if (stage === 'keys') {
    setupAfterSchool(3, { x: 109, y: 4.8, dir: 'up' });
    return;
  }
  flags.inRoom = true;
  if (stage === 'room') {
    setupAfterSchool(3, ROOM_LAND);
    ambient = DUST;
    return;
  }
  Object.assign(flags, { foundAlbum: true, tookAlbum: true });
  ALBUM_CLUE.found = ROLL_CLUE.found = true;
  route.evidence = 2;
  if (stage === 'album') {
    setupAfterSchool(3, ROOM_LAND);
    ambient = DUST;
    return;
  }
  Object.assign(flags, { leftRoom: true, mondayEvening: true });
  if (stage === 'evening') {
    ambient = EVENING;
    setFloor('home', HOME_DOOR);
    return;
  }
  // 2장: 1장을 다 본 상태 (room2 는 앨범을 두고 온 경우)
  Object.assign(flags, { toldDad: true, day1Done: true, ch2: true, tookAlbum: stage !== 'room2' });
  route.heart.dad = 1;
  ['칠판 구석의 글씨', '기말고사 감독표', '1996년 달력', '책상의 J & J'].forEach(findClue);
  if (stage === 'ch2') return setupDay(3, CLASS_SEAT);
  flags.sawReport = REPORT_CLUE.found = true;
  route.evidence = 3;
  if (stage === 'tue') {
    flags.tueEvening = true;
    companion.visible = companion.following = false;
    ambient = EVENING;
    return setFloor('home', HOME_DOOR);
  }
  Object.assign(flags, { tueEvening: true, askedJaemin: true, bandDone: true, wed: true });
  BAND_CLUE.found = true;
  route.evidence = 4;
  if (stage === 'wed') {
    setupDay(3, CLASS_SEAT);
    return runScript('wedStart');
  }
  flags.toBroadcast = true;
  if (stage === 'tape') {
    setupDay(1, { x: 70.5, y: 31.5, dir: 'down' });
    addActor('eunbi', 71.5, 39.8, 'down', 1);
    return;
  }
  Object.assign(flags, { heardTape: true, decoded: true, roomAgain: true });
  TAPE_CLUE.found = true;
  route.evidence = 5;
  if (stage === 'room2') return setupDay(3, {x:106,y:18.5,dir:'up'}, DUSK);
  // 3장: 2장을 다 본 상태
  Object.assign(flags, { roomAgain: false, foundNote: true, ch2Done: true, ch3: true });
  NOTE_CLUE.found = MEMO_CLUE.found = true;
  route.evidence = 7;
  route.heart.jaemin = 1;
  if (stage === 'ch3') return runScript('ch3Start');
  flags.suahClass = true;
  if (stage === 'suah') {
    setupDay(2, { x: 76.5, y: 17.5, dir: 'up' });
    addActor('suah', 76, 8.8, 'down', 2);
    return;
  }
  Object.assign(flags, { suahMet: true, shHall: true, shExam: true, suahMemDone: true });
  CONTRA_SH_THREAT.found = CONTRA_SH_WINDOW.found = true;
  route.evidence = 9;
  if (stage === 'guest') {
    setupDay(1, { x: 93, y: 61.4, dir: 'up' });
    addActor('suah', 76, 8.8, 'down', 2);
    return;
  }
  flags.gotGuestbook = GUEST_CLUE.found = true;
  if (stage === 'hand') {
    setupDay(2, { x: 76.5, y: 17.5, dir: 'up' });
    addActor('suah', 76, 8.8, 'down', 2);
    return;
  }
  Object.assign(flags, { suahWon: true, suahTestify: true, gyogamWon: true, thuEvening: true });
  CONFESSION.found = CONTRA_GG_SEAT.found = CONTRA_GG_GUEST.found = true;
  route.evidence = 14;
  route.heart.suah = 2;
  route.heart.dad = stage === 'thu' ? 3 : 0;
  if (stage.startsWith('d5')) {
    const high = stage === 'd5high';
    Object.assign(flags, { dadConfessed: true, calledJaemin: true, ch3Done: true, dadComes: high, jaeminMaybe: high, suahTestify: high, dadStory: high });
    DAD_CLUE.found = NEWS_CLUE.found = true;
    Object.assign(route.heart, high ? { dad: 4, suah: 2, jaemin: 3 } : { dad: 1, suah: 1, jaemin: 1 });
    route.rumor = stage === 'd5rumor' ? 4 : 0;
    return runScript('ch4Start');
  }
  ambient = EVENING;
  setFloor('home', HOME_DOOR);
}

// 개발자 메뉴는 비밀번호를 넣어야 열린다.
// 한 번 맞히면 페이지를 닫거나 새로 열 때까지만 유지된다 (어디에도 저장하지 않는다)
// 2026-12-21 비밀번호 변경: 예전 비밀번호는 틀린 것으로 치되, 넣으면 '털려서 바뀌었다'고 알려 준다 (이스터 에그)
// 2026-12-22: 두 번째 비밀번호도 AI 분석으로 털림 → 미끼로 돌리고, 넣으면 지후의 독백이 나온다
const DEV_CODE = '063d46c65d76be36ae65b824771b11ee417225142607b32ac3d14501f89ddb99';
const LEAKED_DEV_CODE = 'f5246e140047f234a21cbe141abf69d043058899a3de3cc312005931a6a4255b';
const DECOY_DEV_CODE = 'e15c7ae220deace00e2195f88e7d10549ba373c06460858d5630b8a8226a09da';
const DECOY_MONOLOGUE = [
  'AI로 비밀번호를 뚫어 보려는 건 좋은 선택이 아닌 것 같다.',
  '개발자 메뉴 없이는 볼 수 없는 진엔딩이 있다던데...',
  '차라리 학교를 둘러보며 힌트를 얻어 볼까?',
];
const LEAKED_DEV_MESSAGE = '해당 비밀번호는 이미 털려서 바뀌었습니다.';
async function devCodeHash(value) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(value), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2', salt: enc.encode('locked-classroom-dev'), iterations: 200000, hash: 'SHA-256'
  }, key, 256);
  return Array.from(new Uint8Array(bits), b => b.toString(16).padStart(2, '0')).join('');
}
// 'ok' | 'leaked' | 'decoy' | 'wrong'
async function checkDevCode(value) {
  if (!globalThis.crypto?.subtle) return 'wrong';
  const hash = await devCodeHash(value);
  return hash === DEV_CODE ? 'ok' : hash === LEAKED_DEV_CODE ? 'leaked' : hash === DECOY_DEV_CODE ? 'decoy' : 'wrong';
}
// 미끼 비밀번호: 대사창이 비어 있으면 독백, 아니면(대사·선택지 도중) 알림으로
function decoyMonologue() {
  if (!dialog.pages && !dialog.choice) openDialog(DECOY_MONOLOGUE);
  else DECOY_MONOLOGUE.forEach((line, i) => setTimeout(() => Toast.show(line), i * 2600));
}
let devUnlocked = false;
function enterDevMode() {
  devUnlocked = true;
  document.getElementById('dev-indicator').hidden = false;
}
function exitDevMode() {
  // 시연용 상태가 일반 저장으로 넘어가지 않도록 새 세션에서 시작한다.
  const clean = new URL(location.href);
  for (const key of ['pw','stage','at','friend']) clean.searchParams.delete(key);
  location.replace(clean.href);
}
document.getElementById('dev-indicator').onclick = () => {
  if (devUnlocked && !DevMenu.isOpen) openDevMenu();
};
async function openDevMenu() {
  if (!devUnlocked) {
    const input = prompt('개발자 메뉴 비밀번호');
    keys.clear();     // 입력창이 떠 있는 동안 뗀 키가 눌린 채로 남지 않게
    tapped.clear();
    if (input === null) return;
    if (!globalThis.crypto?.subtle) {
      Toast.show('이 주소에서는 비밀번호를 확인할 수 없다. (https 주소로 열어 주세요)');
      return;
    }
    const result = await checkDevCode(input.trim());
    if (result === 'decoy') return decoyMonologue();
    if (result !== 'ok') {
      Toast.show(result === 'leaked' ? LEAKED_DEV_MESSAGE : '비밀번호가 틀렸다.');
      return;
    }
    enterDevMode();
    if (titlePick) pickTitleMenu('refresh');
  }
  if (Menu.isOpen) Menu.close();
  DevMenu.open(devMenuItems());
}

// ── 포스터 장면 ──
// 주요 인물 일곱 명이 한데 모여 서고 가운데에 지후가 선다. 화면의 글자·지도·버튼은 숨긴다 (화면 캡처용)
// [이름, 장소, 가운데 x, y]
const POSTER_SPOTS = [
  ['1층 · 체육관 무대 앞', 1, 99, 62.5],
  ['3층 · 중앙 계단 옆', 3, 71, 17],
  ['3층 · 잠긴 교실 문 앞 복도', 3, 122.5, 18.9],
  ['1층 · 학교 건물 앞 (앞마당)', 1, 40, 48.8],
  ['1층 · 운동장', 1, 40, 64],
  ['가이드 표지 · 잠긴 교실 앞 두 사람', 3, 122.5, 18, 'cover'],
];
// 왼쪽부터. null 은 지후(플레이어)
const POSTER_CAST = ['hyungseok', 'suah', 'dolsoe', null, 'eunbi', 'dad', 'gyogam'];
const POSTER_TINTS = [['낮', () => null], ['노을', () => DUSK], ['저녁', () => EVENING], ['먼지 낀 잠긴 교실 빛', () => DUST]];
const poster = { spot: 0, tint: 0, wide: false };

function setPoster(on) {
  posterMode = on;
  coverType.hidden = !on || POSTER_SPOTS[poster.spot][4] !== "cover";
  stage.classList.toggle('poster', on);
}

function posterScene() {
  stopStory();
  setPlayerLook(null);
  companion.visible = companion.following = false;
  const [, where, cx, cy] = POSTER_SPOTS[poster.spot];
  setFloor(where, { x: cx, y: cy + 0.35, dir: 'down' });
  ambient = POSTER_TINTS[poster.tint][1]();
  const gap = poster.wide ? 1.45 : 1.1;   // 사람 사이 간격 (타일)
  if (POSTER_SPOTS[poster.spot][4] !== 'cover') POSTER_CAST.forEach((who, i) => {
    const k = i - 3;
    // 바깥쪽 사람일수록 조금 뒤에 선다 (V 자 대형)
    if (who) addActor(who, cx + k * gap, cy - Math.abs(k) * 0.3, 'down', where);
  });
  target = null;
  cutscene = true;   // 움직이지 않는다. 자동 저장도 멈춘다
  setPoster(true);
}

function endPoster() {
  setPoster(false);
  actors.length = 0;
  ambient = sceneAmbient();
  cutscene = false;
}

const posterMenuItems = () => [
  ...POSTER_SPOTS.map((s, i) => ({ id: `poster:${i}`, label: (posterMode && poster.spot === i ? '● ' : '') + s[0] })),
  { id: 'posterTint', label: `화면 색: ${POSTER_TINTS[poster.tint][0]}` },
  { id: 'posterWide', label: `사람 사이 간격: ${poster.wide ? '넓게' : '좁게'}` },
  { id: 'coverPNG', label: '가이드 표지 PNG 저장' },
  { id: 'posterEnd', label: '포스터 장면 끝내기' },
  { id: 'back', label: '◀ 뒤로' },
];
const POSTER_HELP = '장소를 고르면 인물들이 모여 서고 화면 글자가 사라진다.\n메뉴를 닫고 화면을 캡처하면 된다. 다시 ` 를 누르면 돌아온다.';

const onOff = v => (v ? '켬' : '끔');
function devMenuItems() {
  return [
    { id: 'spots', label: '장소 이동 ▶' },
    { id: 'stages', label: '이야기 단계로 이동 ▶' },
    { id: 'poster', label: '포스터 장면 ▶' },
    { id: 'allClues', label: '단서 모두 얻기' },
    { id: 'noClues', label: '단서 모두 지우기' },
    { id: 'noclip', label: `벽 통과: ${onOff(dev.noclip)}` },
    { id: 'fastText', label: `대사 빠르게: ${onOff(dev.fastText)}` },
    { id: 'fastMove', label: `빠르게 걷기: ${onOff(dev.fastMove)}` },
    { id: 'info', label: `FPS·좌표·플래그 보기: ${onOff(dev.info)}` },
    { id: 'exitDev', label: '개발자 모드 종료 · 타이틀로' },
    { id: 'close', label: '닫기' },
  ];
}

function pickDev(id) {
  const main = (at, msg = '') => DevMenu.show(devMenuItems(), msg, at);
  if (id === 'exitDev') {
    DevMenu.show([{id:'back',label:'취소'}, {id:'exitDevYes',label:'종료하고 타이틀로'}],
      '저장하지 않은 시연 진행은 사라져요. 일반 기록은 그대로 유지돼요.');
  } else if (id === 'exitDevYes') {
    exitDevMode();
  } else if (id === 'spots') {
    DevMenu.show([...DEV_SPOTS.map((s, i) => ({ id: `go:${i}`, label: s[0] })), { id: 'back', label: '◀ 뒤로' }]);
  } else if (id === 'stages') {
    DevMenu.show([...DEV_STAGES.map(([label, key]) => ({ id: `stage:${key}`, label })), { id: 'back', label: '◀ 뒤로' }],
      '그 시점까지의 단서·진행 상태로 맞춘다.');
  } else if (id === 'poster') {
    DevMenu.show(posterMenuItems(), POSTER_HELP);
  } else if (id.startsWith('poster:')) {
    poster.spot = Number(id.slice(7));
    posterScene();
    DevMenu.close();
  } else if (id === 'posterTint' || id === 'posterWide') {
    if (id === 'posterTint') poster.tint = (poster.tint + 1) % POSTER_TINTS.length;
    else poster.wide = !poster.wide;
    if (posterMode) posterScene();   // 떠 있는 장면에 바로 반영
    DevMenu.show(posterMenuItems(), POSTER_HELP, POSTER_SPOTS.length + (id === 'posterTint' ? 0 : 1));
  } else if (id === 'coverPNG') {
    const cover = POSTER_SPOTS.findIndex(s => s[4] === 'cover');
    if (!posterMode || poster.spot !== cover) {
      poster.spot = cover;
      posterScene();
    }
    DevMenu.close();
    draw();
    const shot = document.createElement('canvas');
    shot.width = 1280;
    shot.height = 720;
    const ctx = shot.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(canvas, (VIEW_W-320)/2, (VIEW_H-180)/2, 320, 180, 0, 0, 1280, 720);
    ctx.drawImage(coverType, 0, 0);
    const link = document.createElement('a');
    link.download = 'CLASS-X-poster.png';
    link.href = shot.toDataURL();
    link.click();
  } else if (id === 'posterEnd') {
    if (posterMode) endPoster();
    DevMenu.close();
  } else if (id.startsWith('go:')) {
    const [, where, x, y] = DEV_SPOTS[Number(id.slice(3))];
    stopStory();
    companion.visible = companion.following = flags.friendJoined && where !== 'home' && where !== 'bus';
    if (where === 'roof') flags.roofOpen = true;   // 옥상 엘리베이터에서도 5층 버튼이 보이게
    setFloor(where, { x, y, dir: 'down' });
    DevMenu.close();
  } else if (id.startsWith('stage:')) {
    devStage(id.slice(6));
    DevMenu.close();
  } else if (id === 'allClues') {
    for (const c of CLUES) c.found = true;
    main(3, '단서를 모두 얻었다.');
  } else if (id === 'noClues') {
    for (const c of CLUES) c.found = false;
    main(4, '단서를 모두 지웠다.');
  } else if (id in dev) {
    dev[id] = !dev[id];
    main(['noclip', 'fastText', 'fastMove', 'info'].indexOf(id) + 5);
  } else if (id === 'back') {
    main(0);
  } else if (id === 'close') {
    DevMenu.close();
  }
}

// 개발용: index.html?at=타일x,타일y[,장소][&friend] — 프롤로그 건너뛰고 그 자리에서 시작
//         index.html?stage=room — 개발자 메뉴의 이야기 단계로 바로 시작 (DEV_STAGES 의 키)
//         둘 다 &pw=비밀번호 가 붙어야 동작한다 (배포판에서 아무나 건너뛰지 못하게)
(async () => {
  const devParams = new URLSearchParams(location.search);
  if (devParams.has('pw')) {
    const result = await checkDevCode(devParams.get('pw'));
    if (result === 'ok') enterDevMode();
    else if (result === 'leaked') setTimeout(() => Toast.show(LEAKED_DEV_MESSAGE), 800);
    else if (result === 'decoy') setTimeout(() => DECOY_MONOLOGUE.forEach((line, i) => setTimeout(() => Toast.show(line), i * 2600)), 800);
  }
  const devAt = devUnlocked && devParams.get('at');
  if (devUnlocked && devParams.get('stage')) {
    devStage(devParams.get('stage'));
  } else if (devAt) {
    const [tx, ty, where = '1'] = devAt.split(',');
    if (devParams.has('friend')) {
      flags.friendJoined = true;
      companion.visible = true;
      companion.following = true;
    }
    setFloor(isNaN(where) ? where : Number(where), { x: Number(tx) + 0.5, y: Number(ty) + 1, dir: 'down' });
  } else {
    startStory(true);
  }
})();

// 표지 전용 16:9 장면. 실제 지후·상욱 프레임을 사용하고 일반 맵은 건드리지 않는다.
function drawCoverPoster() {
  g.save();
  g.fillStyle = '#041318';
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  g.translate((VIEW_W-320)/2, (VIEW_H-180)/2);
  g.beginPath(); g.rect(0,0,320,180); g.clip();
  g.imageSmoothingEnabled = false;
  const box = (x,y,w,h,c) => { g.fillStyle=c; g.fillRect(x,y,w,h); };
  const shade = (x,y,w,h,a,b) => {
    const gradient=g.createLinearGradient(x,y,x,y+h);
    gradient.addColorStop(0,a); gradient.addColorStop(1,b);
    box(x,y,w,h,gradient);
  };
  shade(0,0,320,115,'#395761','#e2b877');
  box(0,75,320,36,'#477673');
  for(let x=0;x<320;x+=9) box(x,76,1,34,'#0c262c');
  box(0,73,320,2,'#63847a');
  box(0,110,320,5,'#0a2126');
  shade(0,115,320,65,'#cc9860','#534047');
  for(let y=116;y<180;y+=7) {
    box(0,y,320,1,'#735046');
    for(let x=y%2?0:24;x<320;x+=48) box(x,y,1,7,'#20383b');
  }
  // 복도 창과 유리 너머의 석양
  for(const x of [146,294]) {
    box(x,25,51,42,'#09191c');
    shade(x+3,28,45,35,'#ff9f37','#fff5bf');
    for(let i=0;i<3;i++) box(x+14+i*12,28,2,35,'#173034');
    box(x,39,51,2,'#173034');
    box(x-1,66,53,2,'#99694a');
  }
  box(199,13,92,103,'#110f19');
  box(202,15,86,99,'#915137');
  for(const x of [205,245]) {
    shade(x,18,39,95,'#542c26','#301a1d');
    for(let i=0;i<39;i+=6) box(x+i,20,1,92,'#643629');
    box(x+3,23,33,45,'#24151b');
    shade(x+5,25,29,41,'#070e18','#182738');
    for(let i=0;i<3;i++) box(x+5,30+i*9,29,1,'#597a8a33');
    box(x+18,24,3,43,'#332830');
    box(x+4,44,31,3,'#332830');
    box(x+3,76,33,31,'#24171c');
    box(x+5,78,29,27,'#57312b');
    box(x+3,69,33,1,'#d98749');
  }
  box(198,11,94,3,'#ae6940');
  // 복도 양쪽 창에서 들어오는 빛. 문 앞은 그늘로 남긴다.
  for(const x of [174,318]){
    const halo=g.createRadialGradient(x,49,6,x,49,74);
    halo.addColorStop(0,'#ffcd6288'); halo.addColorStop(1,'#ffa13700');
    box(x-74,0,148,124,halo);
    for(let i=0;i<65;i++){
      const left=x-25+Math.round((245-x)*i/125);
      box(left,115+i,49,1,'#ffcb6877');
      box(left+23,115+i,3,1,'#51372d66');
      if(i%7===0) box(left,115+i,49,1,'#86563488');
    }
  }
  box(204,113,80,2,'#10121e');
  for(let i=0;i<15;i++){
    const x=207+i*5,y=64+Math.round(13*Math.sin(Math.PI*i/14));
    box(x,y,7,5,'#121621'); box(x+1,y,5,1,'#e3e8ee'); box(x+2,y+2,3,1,'#838c97');
  }
  g.save(); g.translate(0,8);
  box(240,61,10,12,'#281c1d'); box(242,63,6,8,'#ffcb62');
  box(243,65,4,5,'#342124'); box(237,68,16,14,'#281b20');
  shade(239,69,12,11,'#ffe481','#be6024'); box(244,72,3,5,'#45251e');
  g.restore();
  for(let i=0;i<86;i++) box(150+i*71%170,i*i*17%147,1,1,'#ffe59c88');
  const gap=poster.wide?35:26;
  for(const [frames,x,y] of [[friendFrames,245-gap,101],[playerFrames,245+gap,96]]){
    for(let j=0;j<32;j++) box(x-10+-Math.sign(x-245)*Math.round(j*0.57),y+41+j,20,1,'#11151bbd');
    g.drawImage(frames.up[0],x-16,y,32,48);
  }
  const ink=g.createLinearGradient(0,0,205,0);
  ink.addColorStop(0,'#031219');ink.addColorStop(.6,'#031219ee');ink.addColorStop(1,'#03121900');
  box(0,0,205,180,ink);
  if(ambient) for(const c of ambient) box(0,0,320,180,c);
  g.restore();
  coverType.style.width = (32000/VIEW_W)+'%';
}

// 화면용 픽셀 아트와 분리해 저장 해상도에서 한글을 한 번만 그린다.
const coverType = document.createElement('canvas');
coverType.width = 1280;
coverType.height = 720;
coverType.hidden = true;
coverType.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);pointer-events:none;height:75%';
canvas.after(coverType);
function drawCoverType(g) {
  g.setTransform(4,0,0,4,0,0);
  g.clearRect(0,0,320,180);
  g.textBaseline='middle'; g.textAlign='left';
  for(const [text,y,size,color] of [['C L A S S   X',55,13,'#ffc568'],['사라진 교실',87,28,'#fff2d3'],['플레이 가이드',123,16,'#87efce']]){
    g.font='bold '+size+'px "Noto Sans CJK KR", "Malgun Gothic", sans-serif';
    g.fillStyle=color; g.fillText(text,15,y,169);
  }
}
drawCoverType(coverType.getContext('2d'));
