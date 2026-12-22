'use strict';
// ─────────────────────────────────────────────
// map.js — 대전동산중 1~4층과 운동장, 지후네 집, 등굣길 버스
// 좌표는 모두 타일 단위. 실내 방을 파내면(carve) 주변 벽은 자동으로 생긴다.
// obj/dec 마지막 인자로 clue(이름, 대사...)를 넘긴 것만 조사(F)할 수 있고, 조사하면 단서 수첩에 기록된다.
//
// 모든 층 공통 뼈대: 복도(y16~19), 엘리베이터(x60~61 벽), 계단(x62~69 위쪽)
// ─────────────────────────────────────────────

const OUTDOOR = new Set(['grass', 'dirt', 'path']);

// 단서: 수첩에 적힐 이름 + 조사했을 때 나오는 대사 (한 줄 = 대사창 한 페이지)
const clue = (name, ...text) => ({ name, text });
// 수첩에 안 남는 그냥 살펴보기
const look = (...text) => ({ text });

// n: 학교 층 번호(1~4) 또는 장소 이름('home', 'bus', 'old1' …)
// style: 벽 모양 ('home', 'bus', 'roof'), scenery: 창밖 풍경이 흐르는 줄(타일 y)
// night: 밤 장면 { dark: 어둠 진하기 0~1, sky: 바깥에 별 } — 손전등과 lights 만 밝다 (main.js)
function createFloor(n, W, H, { label = `${n}층`, style = null, scenery = null, night = null } = {}) {
  const tiles = Array.from({ length: H }, () => new Array(W).fill(null));
  const b = {
    n, W, H, tiles, label, style, scenery, night,
    regions: [], deco: [], objects: [], warps: [], lights: [],
    carve(x, y, w, h, type) {
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) tiles[yy][xx] = type;
    },
    room(name, x, y, w, h, type) {
      b.carve(x, y, w, h, type);
      b.regions.push({ name, x, y, w, h });
    },
    obj(type, x, y, w = 1, h = 1, info) {
      const o = { type, x, y, w, h, ...info };
      b.objects.push(o);
      return o;
    },
    dec(type, x, y, w = 1, h = 1, info) {
      const d = { type, x, y, w, h, ...info };
      b.deco.push(d);
      return d;
    },
    // 밟으면 다른 층으로 이동 (to.x, to.y 는 도착 지점 픽셀/16, y는 발밑)
    warp(x, y, w, h, to) {
      b.warps.push({ x, y, w, h, to });
    },
    // 밤 장면의 불빛: 중심(타일), 반지름(px), 색('r,g,b' — 없으면 어둠만 걷힌다)
    light(x, y, r, color = null) {
      b.lights.push({ x, y, r, color });
    },
  };
  return b;
}

// ── 공통 뼈대 (실제 학교 배치도대로) ─────────────

const ELEVATOR_ARRIVE = { x: 61, y: 17.7, dir: 'down' };
const ROOF_ARRIVE = { x: 20, y: 5.7, dir: 'down' };
const SLOT = i => 2 + i * 10;

// 위쪽 줄 방 (문은 아래 벽 가운데)
function northRoom(b, name, x0, w = 8, type = 'wood') {
  b.room(name, x0, 4, w, 10, type);
  b.carve(x0 + (w >> 1) - 1, 14, 2, 2, 'door');
}
// 위쪽 줄 교실: 칠판, 교탁, 책상 6개
function northClass(b, name, x0) {
  northRoom(b, name, x0);
  b.dec('blackboard', x0 + 1, 2, 6, 2);
  b.obj('podium', x0 + 3, 5, 2, 1);
  for (const cx of [2, 5]) for (const cy of [7, 9, 11]) b.obj('desk', x0 + cx, cy, 1, 2);
}
// 아래쪽 방 (문은 위 벽, doorX 에서 2칸)
function southRoom(b, name, x0, y0, w, h, type, doorX) {
  b.room(name, x0, y0, w, h, type);
  b.carve(doorX, y0 - 2, 2, 2, 'door');
}

// 계단 (6번 칸): 왼쪽 절반 올라가는 계단, 오른쪽 절반 내려가는 계단
function stairs(b, { up, down, roof }) {
  const n = b.n;
  b.room('계단', 62, 4, 8, 10, 'hall');
  b.carve(63, 14, 6, 2, 'hall');
  b.dec('window', 63, 2, 2, 2);
  b.dec('window', 67, 2, 2, 2);
  if (up || roof) {
    b.carve(62, 4, 4, 6, 'stairs');
    b.dec('arrowUp', 63, 10, 2, 1);
  }
  if (up) b.warp(62, 4, 4, 2, { floor: n + 1, x: 67.5, y: 12, dir: 'down' });
  if (roof) b.obj('chain', 62, 9, 4, 1, look('쇠사슬로 막혀 있다. "상층 출입 금지"'));
  if (down) {
    b.carve(66, 4, 4, 6, 'stairsDown');
    b.dec('arrowDown', 67, 10, 2, 1);
    b.warp(66, 4, 4, 2, { floor: n - 1, x: 63.5, y: 12, dir: 'down' });
  } else {
    b.obj('plant', 68, 4);
  }
}


// 도면의 동·서쪽 계단과 중앙 승강기를 모든 층에서 같은 위치에 둔다.
const SIDE_STAIRS = [2,126];
function school(n) {
  const b = createFloor(n, n===4 ? 136 : 156, n===1 ? 81 : 34);
  b.room(n+'층 복도',2,16,n===4 ? 132 : 152,4,'hall');
  b.carve(60,14,2,2,'wall');
  b.dec('elevator',60,14,2,2,{elevator:true,floor:n});
  stairs(b,{up:n<4,down:n>1,roof:n===4});
  for (const x of SIDE_STAIRS) {
    b.room('계단',x,20,8,6,'hall');
    for (const d of [1,-1]) {
      const dest=n+d, sx=x+(d===1?0:4);
      if (dest<1 || dest>4) continue;
      b.carve(sx,22,4,4,d===1?'stairs':'stairsDown');
      b.dec(d===1?'arrowUp':'arrowDown',sx+1,22,2,1);
      b.warp(sx,24,4,2,{floor:dest,x:sx+2,y:21.4,dir:'up'});
    }
  }
  if (n>1) {
    for (const x of [2,126]) {
      northRoom(b,'화장실',x,8,'lab');
      b.obj('stall',x,4,2,2);
      b.obj('stall',x,7,2,2);
      b.obj('sink',x+5,5,2,1);
    }
    if (n < 4) {
      southRoom(b,'화장실',82,22,12,7,'lab',87);
      b.obj('stall',82,25,2,2);
      b.obj('sink',91,27,2,1);
    }
    [12,22,32,42].forEach((x,i)=>northClass(b,(n-1)+'-'+(i+1),x));
    for (const x of [12,22,32,42,52,72,82,92,102]) {
      if(n===2 && x===82) continue;
      b.obj('lockers',x,16,3,1);
    }
  }
  return b;
}

function build1F() {
  const b=school(1);
  northRoom(b,'관리시설',2,8,'carpet');
  b.obj('cabinet',3,4,2,1);
  b.dec('bulletin', 57, 15, 3, 1, clue('개교기념식 안내',
    '게시판. "개교 82주년 기념식 — 11월 20일(금) 오전 10시, 체육관"',
    '그 아래 작은 글씨. "발전 기금 기부자, 동문회장 허진 님(1998년 졸업) 감사패 전달"'));
  b.dec('bulletin', 12, 15, 3, 1, look('동아리 홍보 포스터. 밴드부, 로봇부, 방송부…', '추리 동아리 같은 건 없다.'));
  southRoom(b,'남교사 화장실',14,22,12,5,'lab',18);
  southRoom(b,'여교사 화장실',80,22,12,5,'lab',84);
  southRoom(b, '자료실', 28, 22, 4, 5, 'carpet', 29);
  b.obj('bookshelf', 28, 26, 3, 1, { script: 'reportShelf', prompt: '조사하기' });   // 없어진 동아리 보고서 철 (2장: 미스터리 추리동아리)
  b.obj('boxes', 31, 26);
  southRoom(b, '협의회실', 33, 22, 13, 5, 'carpet', 38);
  b.obj('table', 36, 24, 6, 2);

  b.obj('sink',15,26,2,1);
  b.obj('sink',81,26,2,1);
  b.carve(10,20,2,9,'hall');
  b.carve(54,20,12,9,'hall');
  b.carve(102,20,8,9,'hall');
  b.room('1층 복도',2,29,152,4,'hall');
  b.carve(134,20,20,9,'hall');
  b.room('1층 복도',54,20,12,9,'hall');
  southRoom(b,'교직원 휴게실(남)',2,35,8,9,'carpet',5);
  b.obj('sofa',3,41,4,1);
  southRoom(b, '과학실', 12, 35, 8, 9, 'lab', 14);
  b.obj('labtable', 13, 38, 3, 2, look('실험대 위에 현미경이 줄지어 놓여 있다. 렌즈마다 덮개가 씌워져 있다.'));
  b.obj('shelf', 17, 35, 3, 1);
  southRoom(b, '과학준비실', 22, 35, 6, 9, 'lab', 23);
  b.obj('shelf', 25, 35, 3, 1);
  b.obj('boxes', 26, 42);
  southRoom(b, '교장실', 30, 35, 8, 9, 'carpet', 32);
  b.obj('tdesk', 33, 37, 2, 2, look('교장 선생님 책상. 명패와 결재 서류.'));
  b.obj('sofa', 31, 41, 4, 1);
  // 행정실 (열쇠함)
  southRoom(b, '행정실', 40, 35, 12, 9, 'carpet', 46);
  b.dec('whiteboard', 41, 34, 4, 1, look('"이번 주 일정 — 금: 개교기념식 (내빈 접대 준비)"'));
  b.obj('cabinet', 40, 35, 2, 1, { script: 'keyBox', prompt: '열쇠함 보기' });
  b.obj('tdesk', 43, 38, 2, 2);
  b.obj('tdesk', 47, 38, 2, 2);
  b.obj('bookshelf', 41, 42, 4, 1, look('학교 서류철이 빼곡하다. "시설 관리 대장", "교실 배치도"…'));
  // 중앙현관 (아래로 나가면 앞마당)
  b.room('중앙현관', 54, 35, 12, 9, 'hall');
  b.carve(54, 33, 12, 2, 'hall');
  b.obj('shoelocker', 54, 37, 4, 1);
  b.obj('shoelocker', 62, 37, 4, 1);
  b.obj('shoelocker', 54, 40, 4, 1);
  b.obj('shoelocker', 62, 40, 4, 1);
  b.dec('mat', 58, 42, 4, 2);
  // 방송실 (2장: 옛 사연 녹음)
  southRoom(b, '방송실', 68, 35, 8, 9, 'carpet', 70);
  b.obj('speaker', 68, 35);
  b.obj('speaker', 75, 35);
  b.obj('table', 70, 37, 4, 2, { ...look('방송용 믹서. 버튼이 수십 개다.', '"점심 방송 — 사연 읽어드립니다 (월·수·금)"라는 이름표가 붙어 있다.'), script: 'micEgg', prompt: '조사하기' });
  b.obj('shelf', 68, 42, 3, 1, look('CD와 USB가 가지런히 꽂힌 선반.'));
  b.obj('cabinet', 73, 42, 2, 1, { script: 'broadcastCabinet', prompt: '조사하기' });   // 방송부 자료 — 1990년대
  // CJW 그림 (이스터 에그): 탐정 3편 — 이젤 → 도서관 → 방송실, 뒤집으면 싸인
  b.dec('poster', 72, 34, 2, 1, {
    drawing: 'assets/detective3.png', signature: 'assets/cjw-sign4.png', flipAt: 2,
    alt: '방송실 벽에 붙은 탐정 그림', prompt: '조사하기', text: [
      '벽에 그림 한 장이 붙어 있다.',
      '…그 탐정이다! 드디어 범인을 붙잡았다.',
      '범인은 울상이다. 그런데 손에는 아직 빵을 꽉 쥐고 있다.',
      '탐정 3편… 완결이다. 뒷면을 보니 역시 CJW.',
      '이젤에서 도서관, 그리고 방송실. 이 시리즈, 은근히 기다렸다.',
    ],
  });

  southRoom(b,'수학교과교실',78,35,8,9,'wood',81);
  b.obj('table',79,38,5,2);
  southRoom(b,'인쇄실',88,35,5,9,'lab',89);
  b.obj('cabinet',89,42,2,1,clue('인쇄 작업 대장','1996년 12월 17일. 국어 시험지 36부.','재인쇄와 추가 출력 기록은 없다. 답은 어디서 샜을까?'));
  southRoom(b,'교직원 휴게실(여)',95,35,8,9,'carpet',98);
  b.obj('sofa',96,40,4,1);
  southRoom(b,'학생자치실',105,35,7,9,'carpet',107);
  b.obj('table',106,39,4,1,clue('운영위원회 회보','1996년 신관 공사 착공식. 학교운영위원장이 공사 관계자들과 나란히 서 있다.','사진 한쪽 귀퉁이에 작은 글씨로 “진이 아버지”라고 적혀 있다.'));
  southRoom(b,'화장실',117,35,5,9,'lab',118);
  b.obj('sink',117,41,2,1);
  b.room('연결통로',123,33,2,11,'hall');
  b.room('복도',125,33,29,2,'hall');
  southRoom(b,'체육실',126,35,12,9,'gym',131);
  b.obj('vault',128,40,2,1);
  b.obj('gymmat',135,38,2,1);
  southRoom(b,'보건실',140,35,14,9,'lab',146);
  b.obj('bed',141,37,2,3);
  b.obj('cabinet',150,39,2,1,look('약품장. 작은 구급상자에 보건실 전화번호가 적혀 있다.'));
  // CJW 그림 (이스터 에그): 보건실 벽의 손 씻기 포스터
  b.dec('poster', 143, 34, 2, 1, {
    drawing: 'assets/nurse.png', alt: '보건실 벽의 손 씻기 포스터', prompt: '조사하기', text: [
      '벽에 손 씻기 포스터가 붙어 있다.',
      '…손 씻기라고 쓰여 있는데, 손이 어디 있는지 모르겠다.',
      '파란 건 아마 거품일 거다. 아마도.',
      '구석에 CJW. …보건실까지 진출했다.',
      '보건 선생님은 이걸 왜 붙여 두셨을까.',
    ],
  });
  // 건물 남쪽 외벽 + 현관 출입구
  b.carve(1, 44, 110, 3, 'wall');
  b.carve(58, 44, 4, 3, 'hall');
  b.dec('homeExit', 58, 45, 4, 2, { script: 'schoolExit', prompt: '집에 가기' });
  b.dec('plaque', 57, 44, 6, 1);
  for (let wx = 3; wx < 108; wx += 5) if (wx < 55 || wx > 63) b.dec('facadeWindow', wx, 45, 2, 2);

  // 앞마당
  for (const [x,name] of [[0,'남쪽현관'],[114,'북쪽현관']]) {
    b.room(name,x,33,2,15,'hall');
    b.carve(x,30,4,3,'hall');
    b.carve(x===0?0:109,47,7,2,'path');
  }
  for(const start of [9,73]) {
    b.regions.push({name:'화단',x:start,y:49,w:34,h:1});
    b.obj('flowerbed',start,49,34,1);
  }
  b.room('앞마당', 1, 47, 110, 5, 'grass');
  b.carve(2, 47, 108, 2, 'path');
  b.carve(58, 49, 4, 3, 'path');
  b.obj('flagpole', 64, 49);
  for (const tx of [4, 14, 24, 34, 44, 74, 84, 94, 104]) b.obj('tree', tx, 50, 2, 1);
  b.obj('bench', 50, 50, 2, 1);
  b.obj('bench', 68, 50, 2, 1);

  // 운동장
  b.room('운동장', 1, 52, 78, 25, 'grass');
  b.carve(6, 53, 66, 20, 'dirt');
  b.dec('track', 6, 53, 66, 20);
  b.obj('goal', 7, 61, 1, 3);
  b.obj('goal', 70, 61, 1, 3).flip = true;
  b.obj('fence', 1, 52, 1, 25);
  b.obj('fence', 1, 76, 78, 1);
  b.obj('fence', 78, 52, 1, 21);   // 오른쪽 울타리는 체육관 가는 길(y73~75)만 비운다

  // 체육관 (개교기념식 무대)
  b.carve(78, 73, 8, 3, 'path');
  b.room('체육관', 86, 55, 26, 23, 'gym');
  b.carve(85, 73, 1, 3, 'door');
  b.dec('court', 88, 57, 22, 19);
  b.dec('scoreboard', 89, 53, 4, 2);
  b.dec('window', 94, 53, 2, 2);
  b.dec('window', 103, 53, 2, 2);
  b.dec('window', 107, 53, 2, 2);
  b.obj('hoop', 98, 55, 2, 1, { script: 'hoopEgg', prompt: '조사하기' });
  b.obj('hoop', 98, 77, 2, 1, {script:'hoopEgg', prompt:'조사하기'});
  b.obj('ballcart', 110, 57);
  b.obj('gymmat', 110, 65, 2, 1);
  b.obj('gymmat', 110, 67, 2, 1);
  b.dec('banner', 96, 53, 6, 2, look('현수막. "개교 82주년 기념식 — 자랑스러운 동산인"'));
  b.obj('stage', 95, 57, 8, 2);
  // CJW 그림 (이스터 에그): 무대 뒤 상자 위의 상욱이 초상화
  b.obj('boxes', 102, 55, 2, 1, {
    drawing: 'assets/sangwook.png', alt: '무대 뒤에 놓인 상욱이 초상화', prompt: '조사하기', text: [
      '무대 뒤 상자 위에 종이가 한 장 놓여 있다.',
      '누군가를 그린 초상화다. 이름까지 친절하게 적혀 있다. "상욱"',
      '옆에 세로로 C, J, W. …이제 놀랍지도 않다.',
    ],
    friendText: [
      { who: '상욱', text: '…야. 이거 나야?' },
      { who: '지후', text: '이름 써 있잖아.' },
      { who: '상욱', text: '나 이렇게 안 생겼거든? 눈이 왜 세 개야?' },
      { who: '상욱', text: 'CJW 누군지 알아내면 나한테 제일 먼저 말해.' },
    ],
    aloneText: ['…상욱이한테는 보여 주지 말자.'],
  });
  b.obj('podium', 92, 59, 2, 1, { script: 'guestbook', prompt: '방명록 보기' });   // 기념식 방명록 (3장: 허진의 글씨)
  b.obj('trophycase', 105, 58, 3, 1, look('기념식 때 쓸 감사패들이 진열돼 있다.', '맨 앞 감사패. "허진 동문회장님 — 모교 발전 기금 5억 원"'));

  return finishFloor(b);

}

function build2F() {
  const b=school(2);
  northRoom(b,'Wee 클래스',52,8,'carpet');
  b.obj('sofa',53,8,4,1);
  b.obj('bookshelf',53,4,4,1,clue('또래 상담 문집','“혼자 본 일을 말하려니 겁이 났다. 같이 가 줄 친구가 필요했다.”','1996년 겨울호에 실린 익명의 짧은 글이다.'));
  northRoom(b,'제1연구실(교무실)',72);
  b.dec('whiteboard',73,3,6,1, {
    prompt: '조사하기', text: [
      '화이트보드에 회의 메모가 적혀 있다.',
      '"2학년 4반 서지후, 변상욱 — 요즘 잠긴 교실 근처에서 자주 보임"',
      '…우리 이름이다. 메모 옆에 막대 인간 두 명까지 그려져 있다.',
      '선생님이 그리신 건가…? 닮았다. 기분 나쁘게.',
      '선생님들은 생각보다 다 보고 계신다.',
    ],
    drawing: 'assets/caricature.png', alt: '교무실 화이트보드의 막대 인간 두 명',
    friendText: [
      { who: '상욱', text: '야, 오른쪽이 나지? 내가 더 잘생겼네.' },
      { who: '지후', text: '둘이 똑같이 생겼는데.' },
    ],
  });
  // 1학년 1반 칠판 (이스터 에그)
  Object.assign(b.deco.find(d => d.type === 'blackboard' && d.x === 13 && d.y === 2), {
    prompt: '조사하기', text: [
      '칠판 구석에 "떠든 사람"이라고 적혀 있다.',
      '그 아래에 딱 한 명. "선생님"',
      '…누가 썼는지 몰라도 용기는 인정한다.',
    ],
  });
  // 1학년 3반 칠판 (이스터 에그): 다시 보면 한 줄 더
  Object.assign(b.deco.find(d => d.type === 'blackboard' && d.x === 33 && d.y === 2), {
    prompt: '조사하기', text: ['칠판에 크게 적혀 있다. "자리 바꾸기 — 금요일"', '금요일만 기다리는 반인가 보다.'],
    flag: 'board13Seen',
    again: ['다시 보니 금요일 옆에 아주 작게 "(취소)"라고 적혀 있다.', '…지운 흔적을 보니 매주 그런 것 같다.'],
  });
  for (const x of [73,77]) for (const y of [6,10]) b.obj('tdesk',x,y,2,2);
  b.obj('cabinet',72,4,1,1,look('학생 생활 기록. 열람 시 교감 결재.'));
  b.warps.push({x:72,y:4,w:8,h:10,script:'office3'});
  northRoom(b,'소회의실',82,4,'carpet');
  b.obj('table',83,7,2,2);
  northRoom(b,'자료실',88,4,'carpet');
  b.obj('bookshelf',88,4,4,1,clue('옛 교실 배치도','1996년 2층의 2학년 4반. 층수 변경 뒤 지금의 3층 동쪽 끝이다.','옛 반 이름을 지운 자리에 “출입 금지” 도장이 찍혔다.'));
  northRoom(b,'다목적교실1',94,6,'carpet');
  b.obj('table',95,8,4,2);
  northRoom(b,'비전룸',102);
  b.obj('table',103,8,5,2);
  northRoom(b,'음악실',112,12);
  // CJW 그림 (이스터 에그): 악보판의 얼굴 달린 음표, 뒤집으면 싸인
  b.dec('staffboard',114,3,6,1, {
    drawing: 'assets/notes.png', signature: 'assets/cjw-sign3.png', flipAt: 2,
    alt: '음악실 악보판에 꽂힌 악보', prompt: '조사하기', text: [
      '악보판에 악보 한 장이 꽂혀 있다.',
      '…음표마다 얼굴이 있다. 웃는 것도 있고, 무표정한 것도 있다.',
      '연주하면 어떤 소리가 날까.',
      '뒷면을 보니… 역시 CJW.',
      '음악 선생님이 보시면 뭐라고 하실까.',
    ],
  });
  b.obj('piano', 114, 7, 3, 2, { ...look('업라이트 피아노. 건반 몇 개가 누렇게 바랬다.'), script: 'myth', myth: 6, prompt: '조사하기' });

  northRoom(b,'포레스트 라운지',136,6,'carpet');
  b.obj('sofa',137,6,4,1);
  northRoom(b,'도서관',144,10);
  for(const y of [5,8,11]) b.obj('bookshelf',144,y,5,1,y===5?clue('추리소설 대출 카드','같은 추리소설을 J와 J가 번갈아 빌렸다.','마지막 반납일은 1996년 12월 20일. 그 뒤로는 한 사람의 이니셜만 남았다.'): {});
  // CJW 그림 (이스터 에그): 반납된 책 사이에 끼워진 탐정 2편 (4층 미술실 이젤 그림의 후속)
  Object.assign(b.objects.find(o => o.type === 'bookshelf' && o.x === 144 && o.y === 8), {
    drawing: 'assets/detective2.png', alt: '책 사이에 끼워져 있던 탐정 그림', prompt: '조사하기', text: [
      '반납된 책 사이에 종이 한 장이 끼워져 있다.',
      '…그 탐정이다. 근데 급식판이 비어 있다.',
      '옆에서 누가 뭘 먹고 있다. 범인이다. 너무 대놓고 먹고 있다.',
      '탐정 2편이 있었어?',
      '싸인은 없는데… 이 그림체는 누가 봐도 CJW다.',
    ],
  });
  // CJW 그림 (이스터 에그): 계산대 옆 벽의 손그림 전단
  b.dec('poster', 140, 2, 2, 2, {
    drawing: 'assets/bread.png', alt: '매점 벽에 붙은 소보로빵 전단', prompt: '조사하기', text: [
      '계산대 옆 벽에 손으로 그린 전단이 붙어 있다.',
      '"바삭한 소보로빵"',
      '빵보다 전단이 더 바삭해 보인다.',
      '…빵은 벌써 다 팔렸는데 광고는 열심히 하고 있다. 이 선 굵기, 아무래도 CJW다.',
    ],
  });
  b.obj('counter', 136, 4, 4, 1, { ...look('매점 계산대. 빵 진열대가 텅 비었다. 오늘 빵은 벌써 다 팔렸나 보다.'), script: 'myth', myth: 5, prompt: '조사하기' });

  southRoom(b,'전산실',32,22,8,8,'lab',35);
  b.obj('cabinet',32,22,2,1,look('전산실 장비 대장.'));
  b.obj('table',34,25,4,2);
  southRoom(b,'영어전용교실',42,22,18,8,'wood',50);
  b.dec('blackboard',43,21,6,1);
  for (const x of [44,47,54,57]) for(const y of [24,27]) b.obj('desk',x,y,1,2);
  return finishFloor(b);
}

function build3F() {
  const b=school(3);
  northRoom(b,'진로진학상담실',52,8,'carpet');
  b.obj('sofa',53,8,4,1);
  northRoom(b,'제2연구실',72);
  b.obj('tdesk',74,8,2,2);
  northRoom(b,'컴퓨터실',82,8,'lab');
  // 컴퓨터 20대 = 좌석 20개: 4줄 × (왼쪽 3 + 문 쪽 통로 + 오른쪽 2)
  for (const ty of [5, 7, 9, 11]) for (const tx of [82, 83, 84, 87, 88]) b.obj('pcdesk', tx, ty, 1, 2, ty === 5 && tx === 84 ? { ...look('컴퓨터가 줄지어 있다. 화면 보호기에 학교 로고가 떠다닌다.'), script: 'pcEgg', prompt: '조사하기' } : {});
  // CJW 그림 (이스터 에그): 맨 뒤 컴퓨터의 그림판 바탕화면
  Object.assign(b.objects.find(o => o.type === 'pcdesk' && o.x === 88 && o.y === 11), {
    drawing: 'assets/paint.png', alt: '컴퓨터실 맨 뒤 컴퓨터의 바탕화면', prompt: '조사하기', text: [
      '맨 뒤 컴퓨터. 바탕화면이 학교 로고가 아니다.',
      '…그림판으로 그린 윈도우 로고다. 비까지 오고 있다.',
      '로고 밑에 "Windows"… 철자가 조금 이상하다.',
      '싸인은 없는데… 어째서인지 누가 그렸는지 알 것 같다.',
    ],
  });
  b.dec('bulletin', 18, 15, 3, 1, { script: 'examBoard', prompt: '조사하기' });
  // 2학년 2반 칠판 (이스터 에그)
  Object.assign(b.deco.find(d => d.type === 'blackboard' && d.x === 23 && d.y === 2), {
    prompt: '조사하기', text: [
      '칠판에 수학 문제가 하나 적혀 있다. 답 칸에는 "모름".',
      '그 아래 다른 글씨로 "나도".',
      '그 아래에 또 "나도". 그 아래에 또…',
      '…이 반은 단합이 잘 되는 것 같다.',
    ],
  });
  // 2학년 1반 칠판 (이스터 에그): 교무실에 끌려간(?) 이름
  Object.assign(b.deco.find(d => d.type === 'blackboard' && d.x === 13 && d.y === 2), {
    prompt: '조사하기', text: [
      '여기에도 이름이 적혀 있다.',
      '옆에는 교무실이라 쓰여 있는 건가...',
      '교무실에 끌려갔다는 건 아니겠지?',
      '이름은 번져서 앞글자가 명이고 뒷글자가 호인데,',
      '가운데 글자는 ㅈ이 들어가고 받침이 없다는 것 밖에 모르겠다.',
    ],
  });
  // 2학년 3반 칠판 (이스터 에그)
  Object.assign(b.deco.find(d => d.type === 'blackboard' && d.x === 33 && d.y === 2), {
    prompt: '조사하기', text: ['칠판에 무언가 적혀 있다.', '청소 당번 황서.....', '마지막 글씨는 번져서 잘 보이지 않는다.'],
    flag: 'chalk23Seen',   // 한 번 본 뒤 다시 조사하면 again 대사
    again: ['다시 보니 옆에 다른 이름도 있다.', '뒷글자인 빈만 선명히 보인다.', '이건 예감이지만 둘이 친할 것 같다.'],
  });
  // 2학년 4반 (지후네 반)
  // 2-4반 칠판 (이스터 에그): 겉보기는 그대로, 조사하면 지각생 명단
  Object.assign(b.deco.find(d => d.type === 'blackboard' && d.x === 43 && d.y === 2), {
    prompt: '조사하기', text: ['지각한 아이들의 이름이 적혀 있다.', '나머지 두 명의 이름은 번져서 알아볼 수 없다.', '한 명은 음.......', '강동훤이라고 쓰여 있는 건가...'],
  });
  const fourth = 42;
  b.objects.find(o => o.type === 'podium' && o.x === fourth + 3).text = ['교탁. 출석부 위에 "11/20 개교기념식 — 2학년은 합창"이라는 쪽지가 붙어 있다.'];
  Object.assign(b.objects.find(o => o.type === 'desk' && o.x === fourth + 2 && o.y === 7), {
    drawing: 'assets/2-4.svg', signature: 'assets/cjw-sign.png', flipAt: 2, prompt: '조사하기', text: [
      '뭔가 나까지 멍청해지는 듯한 그림이다.',
      '미술 수행평가 그림 같은데 이름이 레이지.... 뭐였더라.',
      '이 그림의 싸인도 CJW다.',
      '그 게임 제작자가 우리 학교 학생이라고?',
    ],
  });
  Object.assign(b.objects.find(o => o.type === 'desk' && o.x === fourth + 2 && o.y === 11), look('내 자리. 책상 서랍에 구겨진 수학 학습지가 들어 있다.'));
  Object.assign(b.objects.find(o => o.type === 'desk' && o.x === fourth + 5 && o.y === 11), look('상욱이 자리. 책상 위에 "잠긴 교실 7대 미신"이라고 낙서돼 있다.', '…7개나 되나?'));

  northClass(b,'2-5',92);
  northRoom(b,'다목적교실2',102);
  b.obj('table',104,8,4,2,look('다목적교실2 탁자. 운동장 쪽 창문에서 바람이 들어온다.'));
  b.obj('plant',102,5);
  b.dec('window',108,2,2,2,{script:'communityWindow',prompt:'운동장 쪽 창문 보기'});
  b.room('잠긴 교실',112,4,12,10,'wood');
  b.carve(122,14,2,2,'door');
  b.obj('padlock',122,14,2,2,{script:'lockedDoor',prompt:'자물쇠 살펴보기'});
  b.regions.find(r=>r.name==='잠긴 교실').dark=[[112,4,12,10],[122,14,2,2,'fade']];
  b.dec('window',112,2,2,2,{script:'roomWindow',prompt:'난간을 따라 돌아가기'});
  b.dec('blackboard', 114, 3, 6, 1, clue('칠판 구석의 글씨',
    '칠판은 거의 다 지워져 있다.',
    '오른쪽 구석에만 유성 매직으로 쓴 글씨가 남아 있다. "미스터리 추리동아리"',
    '아무리 문질러도 안 지워진다. "칠판 글씨가 안 지워진다"는 미신… 이거였나.'));
  b.dec('calendar', 120, 3, 1, 1, clue('1996년 달력',
    '벽에 걸린 달력. "1996년 12월"',
    '20일에 빨간 동그라미. 그 옆에 볼펜 글씨. "J 마지막 날"',
    '그 뒤로는 한 장도 넘겨지지 않았다.'));
  Object.assign(b.deco[b.deco.length - 1], { flag: 'sawCalendar', event: { when: 'sawCalendar', done: 'sawDec23', script: 'calendarEgg' } });
  b.dec('chart', 121, 3, 1, 1, look('벽에 붙은 표. 햇빛에 바래서 글씨가 거의 안 보인다.',
    '"…기말고사 감독 배정"이라는 제목만 겨우 읽힌다. 4층 제3연구실에 원본이 있을까?'));
  b.obj('stackdesk', 114, 5, 2, 1);
  b.obj('stackdesk', 117, 5, 2, 1);
  b.obj('stackdesk', 121, 9, 2, 1);
  b.obj('desk', 119, 7, 1, 2, clue('책상의 J & J',
    '먼지 쌓인 책상. 상판에 칼로 새긴 글자가 있다.',
    '"J & J — 추리동아리 영원히"',
    'J랑 J… 누구 이니셜이지?'));
  b.obj('desk', 116, 8, 1, 2);
  b.obj('desk', 114, 9, 1, 2);
  b.obj('boxes', 120, 5);
  b.obj('boxes', 120, 6);
  b.obj('boxes', 112, 12);
  b.obj('oldlocker', 115, 12, 6, 1, { script: 'album', prompt: '사물함 열기' });

  northRoom(b,'포레스트 하모니',136,6,'carpet');
  b.obj('sofa',137,8,4,1);
  northRoom(b,'아트리움',144,10);
  b.obj('stage',145,5,8,2);
  b.obj('bench',145,10,2,1,{ ...look('옛 옥상 벤치. 누가 등받이에 정(正) 자를 잔뜩 그어 놓았다.'), script:'myth', myth:7, prompt:'조사하기' });
  b.obj('bookshelf',150,9,4,1,{ ...look('졸업앨범과 학급 앨범이 연도별로 꽂혀 있다.', '…1996년 2학년 4반의 학급 앨범만 없다. 잠긴 교실에 있었으니까.'), script:'gradAlbumEgg', prompt:'조사하기' });
  b.dec('poster', 70, 15, 2, 1, clue('옥상 벽의 낙서',
    '옛 옥상 출입구 옆 벽. 덧칠한 페인트 밑으로 오래된 낙서가 비쳐 보인다.',
    '"너도 전학 가고 싶냐?" 날카로운 걸로 꾹꾹 눌러 긁은 글씨.',
    '그 아래, 훨씬 작고 떨리는 글씨. "미안하다. 아무것도 못 봤다고 했다. — J"',
    '…J. 누구의 이니셜일까.'));
  return finishFloor(b);
}

function build4F() {
  const b=school(4);
  northRoom(b,'미술실',52);
  b.obj('easel',54,6,2,1,clue('축제 포스터 초안','도화지를 뒤집자 두 학생이 그린 돋보기 그림이 나왔다. 손잡이 끝에는 J & J.','“동아리 전시 취소 — 12월 18일”이라는 붉은 도장이 그림을 가로지른다.'));
  // 포스터 초안 옆 이젤 (이스터 에그): 그림을 띄우고, 그림 파일이 없으면 대사만
  b.obj('easel', 57, 6, 2, 1, {
    drawing: 'assets/easel.png', prompt: '조사하기', text: [
      '누군가 그린 그림이 이젤에 걸려 있다.',
      '탐정이… 돋보기로 급식판을 수사하고 있다. 표정이 엄청 진지하다.',
      '구석에 작게… 또 CJW다.',
      '미안하지만 그림 실력에 비해 좀 자주 보이는 것 같다.',
      '…다음엔 어디에 있을까.',
    ],
  });
  // 미술실 구석 빈 캔버스 (이스터 에그): 다시 보면 한 줄 더
  b.obj('easel', 52, 10, 2, 1, {
    prompt: '조사하기', text: [
      '이젤에 빈 캔버스가 걸려 있다. 제목표만 붙어 있다.',
      '「기말고사가 끝난 나」',
      '…아무것도 그려져 있지 않다.',
      '이해가 된다.',
    ],
    flag: 'blankCanvasSeen',
    again: ['다시 보니 캔버스 구석에 연필로 아주 작게 점 하나가 찍혀 있다.', '…시작은 한 모양이다.'],
  });
  northRoom(b,'제3연구실',72);
  b.obj('cabinet', 77, 4, 2, 1, clue('기말고사 감독표',
    '철제 서류함. 서랍마다 연도 라벨이 붙어 있다. "1996학년도 — 시험 관련"',
    '맨 위에 표 한 장. "1996학년도 2학기 기말고사 감독 배정 — 2학년 4반"',
    '12월 16일부터 19일까지. 감독 칸 대부분에 같은 이름이 적혀 있다. "담임 권도윤"',
    '첨부된 17일 3교시 감독 일지. 권도윤 서명, 응시 36명, 결시·중도 퇴실 없음.',
    '…권도윤? 어디서 들어 본 이름인데.'));

  b.obj('tdesk',74,8,2,2);
  northRoom(b,'무한상상실',82);
  b.obj('table',83,8,4,2,clue('옛 전자종 설정표','로봇 부품 밑에 1996년 기말고사 타종표가 깔려 있다.','2교시 종료 10시 40분. 3교시 시작 10시 50분. 종료 11시 40분.','17일 비고란에 “정상 작동”이라고 적혀 있다.'));
  northClass(b,'3-5',92);
  // CJW 그림 (이스터 에그): 2-4반 책상 그림의 선배 버전, 뒤집으면 싸인
  Object.assign(b.objects.find(o => o.type === 'desk' && o.x === 97 && o.y === 7), {
    drawing: 'assets/lazy-senior.png', signature: 'assets/cjw-sign2.png', flipAt: 2,
    alt: '3학년 5반 책상 위의 그림', prompt: '조사하기', text: [
      '3학년 책상 위에 그림이 놓여 있다.',
      '…2학년 4반에서 본 그 얼굴이랑 닮았다. 근데 더 늘어졌다.',
      '레이지… 선배인가. 진화했다. 나쁜 쪽으로.',
      '뒷면이 비쳐서 뒤집어 봤다. …역시 CJW다.',
      '앞면보다 싸인을 더 정성 들여 그린 것 같다.',
    ],
  });
  northClass(b,'3-6',102);
  // 3학년 6반 칠판 (이스터 에그)
  Object.assign(b.deco.find(d => d.type === 'blackboard' && d.x === 103 && d.y === 2), {
    prompt: '조사하기', text: [
      '칠판 위쪽에 "졸업까지 D-"라고 적혀 있다.',
      '숫자 자리는 몇 번이나 지웠다 쓴 흔적만 남아 있다.',
      '매일 하나씩 줄이다가 어느 날 포기한 것 같다.',
      '…그 마음, 조금 알 것 같다.',
    ],
  });
  northRoom(b,'복지실',112,12,'carpet');
  b.obj('sofa',114,9,4,1);
  b.obj('shelf', 119, 5, 3, 1, clue('1996년 학교신문',
    '잡지꽂이 맨 아래에 누렇게 바랜 학교신문 묶음. "동산신문 1996년 12월호"',
    '방송부 소식. "12월 18일 점심 방송에서는 전학을 앞둔 2학년 4반 J 학생의 사연이 소개되었다."',
    '그 아래 작은 기사. "미스터리 추리동아리, 기말고사 뒤 활동 중단"',
    '…시험이 끝나자마자 동아리도, J도 사라졌다.'));

  return finishFloor(b);
}

// ── 벽 생성 · 충돌 · 조사 ─────────────────────

// 현재 학교의 빈 날개만 채운다. 기존 방·단서·이동 지점 다음에 추가한다.
function furnishSchool(b) {
  const add = (...rows) => rows.forEach(row => b.obj(...row));
  function annex(x,w,name,use) {
    const north = b.n === 1;
    const y = north ? 4 : 22;
    const h = north ? 10 : 8;
    const mid = x + Math.floor(w/2);
    const type = {lab:'lab',rest:'carpet',study:'carpet'}[use] || 'wood';
    if (north) northRoom(b,name,x,w,type);
    else southRoom(b,name,x,y,w,h,type,mid-1);
    const right = x+w-1;
    b.dec('window',right-2,y-2,2,2);
    if (use === 'class') {
      b.dec('blackboard',x+1,y-2,5,2);
      b.obj('podium',x+2,y+1,2,1);
      for (let dx=2;dx<w-1;dx+=3) for (const dy of [3,5])
        b.obj('desk',x+dx,y+dy,1,2);
      b.obj('plant',right,y+1);
      if (north) b.obj('cabinet',right-1,y+8,2,1);
    } else if (use === 'study') {
      for (const side of [x+1,right-4]) {
        b.obj('bookshelf',side,y+1,4,1);
        for(const dx of [0,3]) b.obj('studydesk',side+dx,y+4,2,2);
      }
      b.obj('plant',right,y+7);
      if(w>=16) b.obj('table',mid-2,y+2,4,1);
    } else if (use === 'lab') {
      add(['shelf',x,y,3,1],['cabinet',right-1,y,2,1],['sink',right-1,y+6,2,1]);
      for (const xx of [x+1,right-4]) b.obj('labtable',xx,y+3,3,2);
      if(w>=16) b.obj('labtable',mid-1,y+3,3,2);
    } else if (use === 'art') {
      b.dec('bulletin',x+1,y-1,3,1);
      add(['shelf',right-2,y+1,3,1],['plant',x,y+1],['table',mid-2,y+5,4,2]);
      for (const xx of [x+2,right-3]) b.obj('easel',xx,y+3,2,1);
    } else if (use === 'music') {
      if(w>=14) b.obj('bench',mid-1,y+5,2,1);
      add(['piano',x+1,y+1,3,2],['stool',x+2,y+3],['drums',right-2,y+2,2,2],
          ['guitar',x+1,y+6],['xylophone',right-3,y+6,2,1],['speaker',right,y]);
    } else {
      add(['sofa',x+1,y+1,4,1],['table',x+2,y+4,3,1],['plant',x,y+6],
          ['bookshelf',right-3,y+1,4,1],['bench',right-3,y+5,2,1],['plant',right,y+5]);
    }
  }
  if (b.n === 1) {
    annex(12,14,'생활과학실','lab');
    annex(28,14,'기술실','class');
    annex(44,16,'교직원 열람실','study');
    annex(72,14,'시청각실','class');
    annex(88,14,'합주실','music');
    annex(104,12,'미술준비실','art');
    annex(118,14,'학생휴게실','rest');
    annex(134,20,'자율학습실','study');
    // 두 복도 사이의 얕은 방은 출입구 반대쪽에 수납장을 둔다.
    for (const [x,w,name] of [[48,5,'창고'],[68,10,'문서고'],[94,6,'비품실'],[112,12,'회의실']]) {
      southRoom(b,name,x,22,w,5,'carpet',x+Math.floor(w/2)-1);
      b.obj('cabinet',x,26,2,1);
      if (w===12) b.obj('table',x+4,24,5,2);
      else b.obj('bookshelf',x+w-3,26,3,1);
    }
    for(const x of [14,80]) for(const dx of [7,10]) b.obj('stall',x+dx,23,2,2);
    add(['tdesk',5,8,2,2],['bookshelf',7,4,3,1],['plant',2,12],
        ['bookshelf',2,36,3,1],['table',5,38,3,1],['plant',9,42],
        ['labtable',16,41,3,2],['sink',18,37,2,1],['cabinet',22,39,2,1],
        ['bookshelf',35,35,3,1],['plant',37,42],['cabinet',50,35,2,1],
        ['bookshelf',78,35,3,1],['desk',79,41,1,2],['desk',84,41,1,2],
        ['table',90,38,3,2],['boxes',88,36],['bookshelf',100,36,3,1],
        ['table',96,37,3,1],['plant',102,42],['cabinet',110,35,2,1],
        ['bench',107,42,2,1],['stall',120,37,2,2],['ballcart',127,36],
        ['gymmat',134,41,2,1],['bed',141,41,2,3],['tdesk',148,41,2,2],
        ['sink',152,35,2,1],['plant',153,42]);
    b.dec('blackboard',78,33,3,2);
    // 동쪽 홀 중앙은 비워 두고 양쪽에 전시대와 벤치를 배치한다.
    for (const x of [137,146]) {
      add(['trophycase',x,22,3,1],['plant',x+3,22],['bench',x,26,2,1]);
    }
    add(['bench',56,25,2,1],['bench',62,25,2,1]);
    // 체육관 외곽 조경. 기존 운동장 펜스와 진입로를 그대로 둔다.
    for(const x of [80,84,115,122,130,137,145,152]) b.obj('tree',x,51,2,1);
    for(const y of [57,63,69,75]) for(const x of [81,116,142]) {
      if (x===81 && y===75) continue;
      b.obj('tree',x,y,2,1);
    }
    return;
  }
  for (const x of [2,126]) {
    add(['stall',x,10,2,2], ['sink',x+5,8,2,1]);
  }
  if (b.n === 2) {
    annex(12,18,'어학실','class');
    add(['bookshelf',77,4,3,1],['plant',72,12],['cabinet',72,8,1,1],
        ['plant',59,5],['table',54,10,3,1],
        ['plant',85,4],['cabinet',82,11,2,1],['boxes',91,9],['cabinet',88,11,2,1],
        ['bookshelf',94,4,3,1],['plant',99,5],['bench',96,11,2,1],
        ['tv',103,4,3,1],['plant',109,5],['bench',104,11,2,1],
        ['drums',120,6,2,2],['guitar',113,11],['stool',115,9],['speaker',123,4],
        ['xylophone',119,11,2,1],['table',138,9,2,1],['plant',136,12],
        ['studydesk',151,6,2,2],['studydesk',151,10,2,2],['plant',153,4],
        ['cabinet',38,22,2,1],['studydesk',32,27,2,2],['plant',59,22]);
  } else {
    annex(12,16,b.n===3?'독서실':'진학자료실','study');
    annex(30,14,b.n===3?'토론교실':'심화교실','class');
    annex(46,14,b.n===3?'공예실':'디자인실','art');
    b.dec('whiteboard',73,3,5,1);
    add(['bookshelf',72,4,3,1],['plant',79,6],['tdesk',77,8,2,2],
        ['cabinet',72,11,2,1],['plant',79,12]);
    if (b.n===3) {
      add(['cabinet',77,4,2,1],['bookshelf',52,4,3,1],['tdesk',57,6,2,2],
          ['table',54,10,3,1],['plant',52,12],['plant',89,4],
          ['bench',105,11,2,1],['cabinet',102,11,2,1],
          ['plant',136,4],['table',138,10,2,1],['bench',146,9,2,1],['plant',153,12]);
    } else {
      add(['table',54,10,4,2],['shelf',52,4,3,1],
          ['shelf',82,4,3,1],['cabinet',88,4,2,1],['labtable',85,4,3,2],
          ['table',86,11,3,1],['boxes',89,8],['plant',112,5],
          ['tdesk',114,5,2,2],['table',119,9,3,2],['plant',123,12]);
    }
  }
  annex(62,18,['','','과학탐구실','실험실','작업실'][b.n],'lab');
  if (b.n===4) annex(82,12,'감상실','music');
  else add(['stall',82,22,2,2],['sink',91,24,2,1]);
  annex(96,14,['','','문예부실','음악보조실','창작실'][b.n],b.n===3?'music':'art');
  annex(112,12,['','','독서코너','학습실','열람실'][b.n],'study');
  if(b.n<4) annex(136,18,b.n===2?'휴게실':'동아리실','rest');
}

function finishFloor(b) {
  const campus = [1,2,3,4].includes(b.n);
  if (campus) furnishSchool(b);
  const { W, H, tiles, regions, deco, objects, warps } = b;
  const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const isFloor = (x, y) => inside(x, y) && tiles[y][x] !== null && tiles[y][x] !== 'wall';
  const isIndoor = (x, y) => isFloor(x, y) && !OUTDOOR.has(tiles[y][x]);
  const isOutdoor = (x, y) => isFloor(x, y) && OUTDOOR.has(tiles[y][x]);

  // 실내 바닥을 둘러싸는 벽
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (tiles[y][x] !== null) continue;
      let near = false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) near ||= isIndoor(x + dx, y + dy);
      if (near) tiles[y][x] = 'wall';
    }
  }
  // 바닥 위쪽 벽은 한 칸 더 높여서 벽면이 보이게
  for (let y = 1; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (tiles[y][x] === 'wall' && isIndoor(x, y + 1) && tiles[y - 1][x] === null) tiles[y - 1][x] = 'wall';
    }
  }

  // 그릴 모양
  const isWallAt = (x, y) => inside(x, y) && tiles[y][x] === 'wall';
  const kinds = tiles.map((row, y) => row.map((t, x) => {
    // 배경만 채워서 외벽·맵 경계 충돌과 실내 판정을 유지한다.
    if (campus && t === null) {
      const outside = b.n === 1 ? (y < 4 || x < 2 || x >= W-2 || y >= 45)
        : (y < 2 || x === 0 || x === W-1 || y >= H-3);
      return outside ? (b.n === 1 ? 'grass' : 'exterior') : 'wallTop';
    }
    if (t !== 'wall') return t;
    if (isOutdoor(x, y + 1)) return 'facadeLower';
    if (isFloor(x, y + 1)) return 'faceLower';
    if (isWallAt(x, y + 1) && isOutdoor(x, y + 2)) return 'facadeUpper';
    const aboveEmpty = !inside(x, y - 1) || tiles[y - 1][x] === null;
    if (isWallAt(x, y + 1) && isIndoor(x, y + 2) && aboveEmpty) return 'faceUpper';
    return 'wallTop';
  }));

  // 충돌
  const solid = tiles.map(row => row.map(t => t === null || t === 'wall'));
  for (const o of objects) {
    for (let yy = o.y; yy < o.y + o.h; yy++) for (let xx = o.x; xx < o.x + o.w; xx++) solid[yy][xx] = true;
  }

  const covers = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

  return {
    n: b.n,
    label: b.label,
    style: b.style,
    scenery: b.scenery,
    night: b.night,
    lights: b.lights,
    w: W,
    h: H,
    kinds,
    regions,
    deco,
    objects,
    isFloor,
    isSolid: (x, y) => !inside(x, y) || solid[y][x],
    // 이야기에 따라 자리를 옮기는 사람(아빠)의 칸을 막거나 튼다
    setSolid: (x, y, on) => { if (inside(x, y)) solid[y][x] = on; },
    regionAt: (x, y) => regions.find(r => covers(r, x, y)) || null,
    warpAt: (x, y) => warps.find(r => covers(r, x, y)) || null,
    // 조사(F)할 수 있는 것: 대사가 있는 사물·장식, 엘리베이터, 말 걸 수 있는 사람(script)
    examinables: [...objects, ...deco].filter(r => r.text || r.elevator || r.script),
  };
}

// ── 지후네 집 ─────────────────────────────────

function buildHome() {
  const b = createFloor('home', 41, 24, { label: '집', style: 'home' });

  // 내 방
  b.room('내 방', 2, 4, 10, 8, 'wood');
  b.obj('bed', 2, 4, 2, 3);
  b.dec('poster', 5, 2, 2, 2, look('별자리 포스터. 어릴 때 아빠가 붙여 준 거다.'));
  b.dec('window', 8, 2, 2, 2);
  b.obj('tdesk', 8, 4, 2, 2, { script: 'myDesk', prompt: '조사하기' });   // 2장 화요일 밤: 동창 밴드
  b.obj('wardrobe', 10, 4, 2, 1);
  b.obj('bookshelf', 2, 10, 3, 1, look(
    '「CLASS X」. 언젠가 아빠가 나에게 준 비디오 게임이다.',
    '그때 듣기로는 주인공이 30년 전의 사건을 파헤치는 내용이랬는데 잘 기억나지 않는다.',
    '제작자 사인이 있다.',
    'CJW',
    '누구의 싸인일까?'));
  b.obj('plant', 11, 11);
  b.carve(12, 9, 2, 2, 'wood');   // 방과 방 사이 통로는 같은 마루로 (문턱 무늬가 따로 놀지 않게)

  // 거실 + 부엌
  b.room('거실', 14, 4, 16, 12, 'wood');
  b.carve(24, 4, 6, 4, 'lab');
  b.regions.unshift({ name: '부엌', x: 24, y: 4, w: 6, h: 4 });
  b.obj('tv', 15, 4, 3, 1);
  b.obj('sofa', 15, 8, 4, 1);
  b.dec('window', 20, 2, 2, 2);
  b.dec('clock', 23, 2, 1, 2, { script: 'homeClock', prompt: '조사하기' });
  b.dec('window', 25, 2, 2, 2);
  b.obj('counter', 24, 4, 4, 1);
  b.obj('fridge', 28, 4, 2, 1);
  b.obj('npc', 21, 6, 1, 1, { who: 'dad', dir: 'down', script: 'dad' });
  b.obj('dining', 20, 7, 3, 2);
  b.obj('sideboard', 25, 13, 3, 1, {
    ...clue('아빠의 졸업앨범',
      '장식장에 두꺼운 앨범이 꽂혀 있다. "대전동산중학교 제52회 졸업앨범 — 1998"',
      '아빠네 반 페이지. 3학년 2반 서준호. 지금이랑 똑같이 생겼다.',
      '…이상하다. 다른 사람들은 친구랑 찍은 사진이 많은데, 아빠는 전부 혼자 찍혀 있다.'),
    flag: 'sawAlbum',
  });
  b.obj('bag', 29, 14, 1, 1, { script: 'dadBag', prompt: '조사하기' });   // 3장 목요일 밤: 아빠의 일기
  b.obj('plant', 14, 15);

  // 안방 (아빠 방): 거실 오른쪽 문으로 이어진다
  b.room('안방', 32, 7, 6, 7, 'wood');
  b.carve(30, 10, 2, 2, 'wood');
  b.obj('bed', 36, 7, 2, 3);
  b.obj('wardrobe', 32, 7, 2, 1, look('아빠 옷장. 맨 안쪽에 오래된 양복이 한 벌 걸려 있다.'));
  b.dec('window', 34, 5, 2, 2);
  b.obj('plant', 32, 13);

  // 현관 (아래로 나가면 등교)
  b.carve(19, 16, 2, 2, 'wood');
  b.room('현관', 17, 18, 6, 3, 'wood');   // 집 바닥은 전부 같은 갈색 마루
  b.obj('shoelocker', 17, 18, 2, 1);
  b.dec('mat', 18, 19, 4, 2);
  b.carve(19, 21, 2, 1, 'door');
  b.warps.push({ x: 19, y: 21, w: 2, h: 1, script: 'leaveHome' });

  return finishFloor(b);
}

// ── 등굣길 버스 (창밖 풍경이 흘러간다) ────────────

function buildBus() {
  const b = createFloor('bus', 32, 12, { label: '버스', style: 'bus', scenery: 2 });
  b.room('버스', 2, 4, 28, 5, 'busfloor');
  for (let wx = 3; wx < 28; wx += 4) b.dec('busWindow', wx, 2, 3, 2);

  // 승객은 좌석보다 먼저 넣어야 좌석이 하반신을 가려서 앉은 것처럼 보인다
  const seat = (x, y, who) => {
    if (who) b.obj('npc', x, y, 1, 1, { who, dir: 'right', seated: true });
    b.obj('busseat', x, y);
  };
  for (const [x, who] of [[3], [5, 'student2'], [7], [9, 'student1'], [11], [13], [15], [17, 'student3'], [19], [21], [23]]) seat(x, 4, who);
  for (const [x, who] of [[4], [6], [8, 'student1'], [10], [16], [18], [20, 'student2'], [22]]) seat(x, 8, who);
  b.obj('buspole', 12, 6);
  b.obj('buspole', 24, 6);
  // 기사: 운전석에 앉아 운전대를 잡고 있다 (기사 → 좌석 → 운전대 순서로 겹친다)
  b.obj('npc', 28, 6, 1, 1, { who: 'driver', dir: 'right', seated: true });
  b.obj('busseat', 28, 6);
  b.obj('buswheel', 28, 6, 2, 1);

  return finishFloor(b);
}

// 1996년 기억 속 층에서 쓰는 옛 교실 모양 (14칸)
// 위쪽 줄 교실 (문은 아래 벽, 칠판은 위 벽)
function topClassroom(b, name, x0, w = 14) {
  b.room(name, x0, 4, w, 10, 'wood');
  b.carve(x0 + w - 4, 14, 2, 2, 'door');
  b.dec('window', x0 + 1, 2, 2, 2);
  b.dec('blackboard', x0 + ((w - 6) >> 1), 2, 6, 2);
  b.dec('window', x0 + w - 3, 2, 2, 2);
  b.obj('plant', x0, 4);
  b.obj('podium', x0 + (w >> 1) - 1, 5, 2, 1);
  for (const cx of (w === 14 ? [2, 5, 8, 12] : [1, 4, 7])) {
    for (const cy of [7, 9, 11]) b.obj('desk', x0 + cx, cy, 1, 2);
  }
}

// ── 1996년 2층 (기억 속): 지금의 창고가 아직 2학년 4반이던 때 ──
const EXAM_ROWS = [23, 25, 27];
const EXAM_COLUMNS = [41, 43, 45, 47, 49, 52];
function buildPast2F() {
  const b = createFloor('p2', 66, 34, { label: '1996년 · 2층' });
  b.room('2층 복도', 2, 16, 60, 4, 'hall');
  b.obj('lockers', 3, 16, 8, 1);
  b.obj('lockers', 19, 16, 8, 1);
  b.obj('lockers', 35, 16, 8, 1, look('철제 사물함. 누군가 발로 찬 자국이 움푹 패어 있다.'));
  b.dec('bulletin', 14, 15, 4, 1, look('"기말고사 기간 — 복도에서 떠들지 말 것"'));
  b.dec('bulletin', 48, 15, 4, 1, look('"제12회 동산 독서 퀴즈 — 1등 2학년 4반 이수아"'));
  b.obj('plant', 61, 16);
  b.obj('plant', 2, 16);
  topClassroom(b, '2학년 1반', 2);
  topClassroom(b, '2학년 2반', 18);
  topClassroom(b, '2학년 3반', 34);
  topClassroom(b, '자습실', 50, 12);

  // 2학년 4반 (1996)
  b.room('2학년 4반', 40, 22, 14, 9, 'wood');
  b.carve(50, 20, 2, 2, 'door');
  b.dec('blackboard', 41, 21, 6, 1, look('칠판. "2학기 기말고사 둘째 날 — 2교시 국어, 3교시 수학"', '오른쪽 구석에 작게, 유성 매직으로. "미스터리 추리동아리"'));
  b.dec('chart', 47, 21, 2, 1, look('감독 배정표. 2교시도 3교시도 "담임 권도윤".'));
  b.dec('calendar', 49, 21, 1, 1, look('1996년 12월 달력. 아직 아무 표시도 없다.'));
  // 이수아의 기억: 복도로 나서면 허진 패거리 (story.js 의 suahHall)
  b.warps.push({ x: 2, y: 16, w: 60, h: 4, script: 'suahHall', once: 'shHall' });
  b.dec('window', 52, 20, 2, 2);
  b.obj('podium', 46, 22, 2, 1);
  for (const cx of EXAM_COLUMNS) {
    for (const cy of EXAM_ROWS) {
      const d = b.obj('desk', cx, cy, 1, 2);
      if (cx === 52 && cy >= 25) Object.assign(d, {script:'pastFriend', prompt:'말 걸기'});
      if (cx === 45 && cy === 25) Object.assign(d, { script: 'suahDesk', prompt: '내 자리' });
    }
  }
  b.obj('oldlocker', 43, 30, 6, 1, look('반 사물함. 아직 번호표가 새것이다.'));
  return finishFloor(b);
}

function buildWorld() {
  return { home: buildHome(), bus: buildBus(), 1: build1F(), 2: build2F(), 3: build3F(), 4: build4F(), roof: buildRoof(), p2: buildPast2F() };
}

// ── 옥상 (5층, 이스터 에그): 엘리베이터를 1→2→3→4층 차례로 타야 갈 수 있다 ──
function buildRoof() {
  const b = createFloor('roof', 40, 18, { label: '옥상' });
  b.room('옥상', 2, 4, 36, 12, 'rooftop');
  b.dec('roofSky', 2, 2, 14, 2, look('난간 너머로 학교 앞 동네가 한눈에 보인다.', '운동장에서 누가 공을 차고 있다. 개미만 하다.'));
  b.dec('roofSky', 24, 2, 14, 2, look('바람이 세다. 머리가 다 날린다.', '…여기서 소리 지르면 운동장까지 들릴까. 참자.'));
  b.dec('penthouse', 16, 2, 8, 2);
  b.dec('elevator', 19, 2, 2, 2, { elevator: true, floor: 5 });
  // CJW 그림…? (이스터 에그): 물탱크에 붙은 레이지 가이, 뒤집으면 다른 싸인
  b.obj('watertank', 4, 6, 3, 3, {
    drawing: 'assets/lazyguy.png', signature: 'assets/kdw-sign.png', flipAt: 2,
    alt: '물탱크에 붙은 레이지 가이 그림', prompt: '조사하기', text: [
      '커다란 물탱크. "관계자 외 출입 금지"라고 쓰여 있다.',
      '…그 옆에 종이가 한 장 테이프로 붙어 있다.',
      '레이지 가이다. 옥상까지 올라와서 웃고 있다.',
      '뒷면에도 싸인이… 응? KDW?',
      'CJW가 아니다. …CJW 말고 또 있었어?',
    ],
  });
  b.obj('acunit', 30, 5, 2, 1, look('실외기가 윙윙 돌아간다. 뜨거운 바람이 나온다.', '아래층 선생님들은 지금 따뜻하겠지.'));
  b.obj('acunit', 33, 5, 2, 1);
  b.obj('planter', 5, 13, 3, 1, look('누가 옥상에서 상추를 키우고 있다.', '팻말: "교감 선생님 것. 손대지 마시오."', '…진짜 교감 선생님 거야?'));
  b.obj('planter', 9, 13, 3, 1);
  b.obj('bench', 26, 11, 2, 1, look('벤치에 누워 봤다. 하늘밖에 안 보인다.', '…좋다. 수업 종소리도 여기선 작게 들린다.'));
  b.obj('plant', 36, 14);
  b.obj('arcade', 10, 4, 2, 1, { script: 'arcade', prompt: '게임하기' });   // 오락실 게임기 → 옥상 좀비 서바이벌 (zombie.js)
  return finishFloor(b);
}

// 바닥·벽·장식을 한 장의 큰 캔버스에 미리 그려둔다
function renderFloor(floor) {
  const c = makeCanvas(floor.w * TILE, floor.h * TILE);
  const g = c.getContext('2d');
  const kindAt = (x, y) => (floor.kinds[y] && floor.kinds[y][x]) || null;
  const WALLS = new Set(['wallTop', 'faceUpper', 'faceLower', 'facadeUpper', 'facadeLower']);
  const isWall = k => WALLS.has(k);

  for (let y = 0; y < floor.h; y++) {
    for (let x = 0; x < floor.w; x++) {
      const k = kindAt(x, y);
      if (!k || k === 'exterior') continue;
      const px = x * TILE, py = y * TILE;
      // 장소마다 벽 모양이 다르다 (faceLower → faceLowerHome 등)
      const styled = floor.style && TILE_ART[k + floor.style[0].toUpperCase() + floor.style.slice(1)];
      (styled || TILE_ART[k])(g, px, py, x, y);

      if (k === 'wallTop') {
        // 바닥과 맞닿은 가장자리에 옅은 테두리
        if (floor.isFloor(x - 1, y)) rect(g, px, py, 1, 16, '#4b4058');
        if (floor.isFloor(x + 1, y)) rect(g, px + 15, py, 1, 16, '#4b4058');
        if (floor.isFloor(x, y - 1)) rect(g, px, py, 16, 1, '#4b4058');
      } else if (!isWall(k)) {
        // 벽 아래·옆 바닥에 그림자
        if (isWall(kindAt(x, y - 1))) rect(g, px, py, 16, 3, 'rgba(0,0,0,0.18)');
        if (isWall(kindAt(x - 1, y))) rect(g, px, py, 2, 16, 'rgba(0,0,0,0.12)');
      }
    }
  }

  for (const d of floor.deco) {
    DECO_ART[d.type](g, d.x * TILE, d.y * TILE, d.w * TILE, d.h * TILE, d);
  }
  return c;
}
