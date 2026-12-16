'use strict';
// ─────────────────────────────────────────────
// map.js — 대전동산중 1~3층과 운동장, 지후네 집, 등굣길 버스
// 좌표는 모두 타일 단위. 실내 방을 파내면(carve) 주변 벽은 자동으로 생긴다.
// obj/dec 마지막 인자로 clue(이름, 대사...)를 넘긴 것만 조사(F)할 수 있고, 조사하면 단서 수첩에 기록된다.
//
// 모든 층 공통 뼈대: 복도(y16~19), 엘리베이터(x32~33 벽), 계단(x30~37 아래쪽)
// ─────────────────────────────────────────────

const OUTDOOR = new Set(['grass', 'dirt', 'path']);

// 단서: 수첩에 적힐 이름 + 조사했을 때 나오는 대사 (한 줄 = 대사창 한 페이지)
const clue = (name, ...text) => ({ name, text });
// 수첩에 안 남는 그냥 살펴보기
const look = (...text) => ({ text });

// n: 학교 층 번호(1~3) 또는 장소 이름('home', 'bus', 'old1' …)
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
// 한 층 = 위쪽 줄 교실 11칸(한 칸 = 10타일, 방 너비 8) · 복도(y16~19) · 아래쪽 방들
// 칸 번호 i → x = 2 + 10i.  0~2: 1~3반, 3: 독서실, 4: 특별실, 5: 연구실, 6: 계단, 7: 특별실, 8: 쉼터, 9: 4반, 10: 모둠실

const ELEVATOR_ARRIVE = { x: 61, y: 17.7, dir: 'down' };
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

// 복도 + 교실 앞 사물함 (문 앞은 비운다)
function schoolRooms(b) {
  // 4반은 창고 맞은편에 둔다. 빈 교실은 기존 출입구를 살려 공용 공간으로 사용한다.
  [0, 1, 2, 9].forEach((i, k) => northClass(b, b.n + '-' + (k + 1), SLOT(i)));
  northRoom(b, '독서실', 32);
  b.obj('bookshelf', 33, 4, 6, 1);
  b.obj('table', 34, 8, 4, 2);
  northRoom(b, '쉼터', 82, 8, 'carpet');
  b.obj('sofa', 84, 5, 4, 1);
  b.obj('plant', 82, 4);
  northRoom(b, '모둠실', 102);
  b.obj('table', 104, 7, 4, 2);
}

function hallway(b) {
  b.carve(60, 14, 2, 2, 'wall');
  b.dec('elevator', 60, 14, 2, 2, { elevator: true, floor: b.n });
  b.room(`${b.n}층 복도`, 2, 16, 108, 4, 'hall');
  for (const i of [0, 1, 2, 3, 8, 9, 10]) b.obj('lockers', SLOT(i), 16, 3, 1);
  b.obj('plant', 2, 19);
  b.obj('plant', 109, 19);
}

// ── 1층 (+ 앞마당, 운동장, 체육관) ─────────────

function build1F() {
  const b = createFloor(1, 114, 81);
  hallway(b);
  stairs(b, { up: true });

  // 위쪽 줄
  schoolRooms(b);
  northRoom(b, '여교사 휴게실', 42, 3, 'carpet');
  b.obj('sofa', 42, 4, 3, 1);
  northRoom(b, 'Wee 클래스', 46, 4, 'carpet');
  b.obj('sofa', 46, 4, 3, 1);
  b.obj('plant', 49, 12);
  // 교무실 (선생님들 자리 — 이수아 선생님, 교감 선생님)
  northRoom(b, '교무실', 52);
  b.dec('whiteboard', 53, 3, 6, 1);
  for (const [tx, ty] of [[53, 6], [57, 6], [53, 10], [57, 10]]) b.obj('tdesk', tx, ty, 2, 2);
  b.obj('cabinet', 52, 4, 1, 1, look('서류함. "학생 생활 기록 — 열람 시 교감 결재"'));
  b.obj('plant', 59, 4);
  b.warps.push({ x: 52, y: 4, w: 8, h: 10, script: 'office3' });   // 3장 (story.js)
  northRoom(b, '협의실', 72, 3, 'carpet');
  b.obj('table', 72, 7, 2, 2);
  northRoom(b, '학습자료실', 76, 4, 'carpet');
  b.obj('bookshelf', 76, 4, 4, 1, look('수업 자료 상자가 빼곡하다.'));

  b.dec('bulletin', 57, 15, 3, 1, clue('개교기념식 안내',
    '게시판. "개교 82주년 기념식 — 11월 17일(금) 오전 10시, 체육관"',
    '그 아래 작은 글씨. "발전 기금 기부자, 동문회장 허진 님(2028년 졸업) 감사패 전달"'));
  b.dec('bulletin', 12, 15, 3, 1, look('동아리 홍보 포스터. 밴드부, 로봇부, 방송부…', '추리 동아리 같은 건 없다.'));
  b.obj('fountain', 70, 16);

  // 복도 남쪽의 작은 방들 (y22~26)
  southRoom(b, '여직원 화장실', 14, 22, 6, 5, 'lab', 16);
  southRoom(b, '남직원 화장실', 21, 22, 6, 5, 'lab', 23);
  southRoom(b, '자료실', 28, 22, 4, 5, 'carpet', 29);
  b.obj('bookshelf', 28, 26, 3, 1, { script: 'reportShelf', prompt: '조사하기' });   // 없어진 동아리 보고서 철 (2장: 미스터리 추리동아리)
  b.obj('boxes', 31, 26);
  southRoom(b, '협의회실', 33, 22, 13, 5, 'carpet', 38);
  b.obj('table', 36, 24, 6, 2);
  southRoom(b, '화장실', 92, 22, 8, 5, 'lab', 94);
  b.obj('stall', 92, 22, 2, 2);
  b.obj('sink', 97, 25, 2, 1);

  // 작은 방들 사이로 이어지는 넓은 복도 + 아래쪽 복도 (y29~32)
  b.carve(2, 20, 10, 9, 'hall');
  b.carve(58, 20, 20, 9, 'hall');
  // 홀 양옆: 보건실, 매점
  southRoom(b, '보건실', 48, 22, 8, 5, 'lab', 50);
  b.obj('bed', 48, 22, 2, 3, look('보건실 침대. 하얀 커튼이 반쯤 쳐져 있다.'));
  b.obj('cabinet', 54, 22, 2, 1, look('약품장. "두통약, 소화제, 밴드 — 필요하면 선생님께"'));
  b.obj('tdesk', 52, 24, 2, 2);
  southRoom(b, '매점', 80, 22, 10, 5, 'lab', 84);
  b.obj('counter', 80, 22, 4, 1, { ...look('매점 계산대. 빵 진열대가 텅 비었다. 오늘 빵은 벌써 다 팔렸나 보다.'), script: 'myth', myth: 5, prompt: '조사하기' });
  b.obj('fridge', 87, 22, 2, 1, look('음료 냉장고. 바나나우유만 잔뜩 남아 있다.'));
  b.obj('shelf', 85, 25, 3, 1);
  b.carve(102, 20, 8, 9, 'hall');
  b.room('1층 복도', 2, 29, 108, 4, 'hall');
  b.regions.push({ name: '1층 복도', x: 2, y: 20, w: 108, h: 9 });

  // 아래쪽 줄 (y35~43)
  southRoom(b, '과학실', 2, 35, 8, 9, 'lab', 4);
  b.obj('labtable', 3, 37, 3, 2);
  b.obj('labtable', 3, 41, 3, 2);
  b.dec('blackboard', 6, 34, 4, 1, look('칠판. "다음 시간: 산화와 환원"'));
  southRoom(b, '과학실험실', 12, 35, 8, 9, 'lab', 14);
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
  b.obj('cabinet', 73, 42, 2, 1, { script: 'broadcastCabinet', prompt: '조사하기' });   // 방송부 자료 — 2020년대
  southRoom(b, '수학탐구실', 78, 35, 14, 9, 'wood', 80);
  b.obj('table', 81, 38, 4, 2);
  b.obj('table', 86, 38, 4, 2);
  southRoom(b, '학생자치실', 94, 35, 16, 9, 'carpet', 96);
  b.obj('table', 98, 38, 8, 2, look('학생회 회의 탁자. "기념식 합창 순서표"가 놓여 있다.'));

  // 건물 남쪽 외벽 + 현관 출입구
  b.carve(1, 44, 110, 3, 'wall');
  b.carve(58, 44, 4, 3, 'hall');
  b.dec('homeExit', 58, 45, 4, 2, { script: 'schoolExit', prompt: '집에 가기' });
  b.dec('plaque', 57, 44, 6, 1);
  for (let wx = 3; wx < 108; wx += 5) if (wx < 55 || wx > 63) b.dec('facadeWindow', wx, 45, 2, 2);

  // 앞마당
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
  b.obj('podium', 92, 59, 2, 1, { script: 'guestbook', prompt: '방명록 보기' });   // 기념식 방명록 (3장: 허진의 글씨)
  b.obj('trophycase', 105, 58, 3, 1, look('기념식 때 쓸 감사패들이 진열돼 있다.', '맨 앞 감사패. "허진 동문회장님 — 모교 발전 기금 5억 원"'));

  return finishFloor(b);
}

// ── 2층 (2학년 4반, 잠긴 창고) ─────────────────

function build2F() {
  const b = createFloor(2, 114, 34);
  hallway(b);
  stairs(b, { up: true, down: true });

  schoolRooms(b);
  northRoom(b, '진로진학실', 42, 8, 'carpet');
  b.obj('bookshelf', 42, 4, 4, 1, look('대학 안내 책자가 빼곡하다.'));
  b.obj('table', 45, 8, 3, 2);
  northRoom(b, '제2연구실', 52);
  for (const [tx, ty] of [[53, 6], [57, 6], [53, 10], [57, 10]]) b.obj('tdesk', tx, ty, 2, 2);
  northRoom(b, '컴퓨터실', 72, 8, 'lab');
  for (const ty of [5, 8, 11]) b.obj('table', 73, ty, 6, 1, ty === 5 ? { ...look('컴퓨터가 줄지어 있다. 화면 보호기에 학교 로고가 떠다닌다.'), script: 'pcEgg', prompt: '조사하기' } : {});

  b.dec('bulletin', 12, 15, 3, 1, { script: 'examBoard', prompt: '조사하기' });
  b.obj('trophycase', 72, 16, 3, 1, look('복도 전시장. 체육대회 트로피와 졸업생 기증 기념품들.'));

  // 2학년 4반 (지후네 반)
  const fourth = SLOT(9);
  b.objects.find(o => o.type === 'podium' && o.x === fourth + 3).text = ['교탁. 출석부 위에 "11/17 개교기념식 — 2학년은 합창"이라는 쪽지가 붙어 있다.'];
  Object.assign(b.objects.find(o => o.type === 'desk' && o.x === fourth + 2 && o.y === 11), look('내 자리. 책상 서랍에 구겨진 수학 학습지가 들어 있다.'));
  Object.assign(b.objects.find(o => o.type === 'desk' && o.x === fourth + 5 && o.y === 11), look('상욱이 자리. 책상 위에 "잠긴 교실 7대 미신"이라고 낙서돼 있다.', '…7개나 되나?'));

  // 전산실 (통제구역), 영어교과교실2
  southRoom(b, '전산실', 16, 22, 12, 9, 'lab', 20);
  b.obj('chain', 20, 20, 2, 2, look('"전산실 — ※통제구역※ 관계자 외 출입 금지"'));
  // 음악실
  southRoom(b, '음악실', 2, 22, 12, 9, 'wood', 10);
  b.dec('staffboard', 3, 21, 6, 1);
  b.obj('piano', 2, 23, 3, 2, { ...look('업라이트 피아노. 건반 몇 개가 누렇게 바랬다.'), script: 'myth', myth: 6, prompt: '조사하기' });
  b.obj('drums', 12, 23, 2, 2);
  b.obj('xylophone', 6, 28, 2, 1);
  b.obj('guitar', 13, 29);
  for (const sx of [5, 7, 9, 11]) b.obj('stool', sx, 26);
  // 상담실
  southRoom(b, '상담실', 29, 22, 4, 9, 'carpet', 30);
  b.obj('sofa', 29, 30, 4, 1, look('푹신한 소파. "편하게 앉아서 이야기해요"라는 쪽지가 붙어 있다.'));
  b.obj('plant', 32, 22);
  southRoom(b, '영어교과교실2', 34, 22, 14, 9, 'wood', 38);
  b.dec('blackboard', 41, 21, 6, 1, look('칠판. "Today\'s expression — Long time no see."'));
  for (const cx of [36, 39, 42, 45]) for (const cy of [24, 27]) b.obj('desk', cx, cy, 1, 2);

  // 도서실, 시청각실
  southRoom(b, '도서실', 49, 22, 14, 9, 'carpet', 55);
  for (const by of [22, 25, 28]) {
    b.obj('bookshelf', 49, by, 5, 1, by === 22 ? look('"이달의 추천 도서 — 셜록 홈즈의 모험"', '누군가 대출 카드에 "미스터리 추리동아리"라고 낙서해 놓았다.') : {});
    b.obj('bookshelf', 58, by, 5, 1);
  }
  b.obj('table', 55, 29, 2, 2);
  southRoom(b, '시청각실', 65, 22, 11, 9, 'carpet', 69);
  b.dec('whiteboard', 66, 21, 3, 1);
  b.obj('speaker', 65, 22);
  b.obj('speaker', 75, 22);
  for (const ty of [25, 28]) b.obj('table', 66, ty, 9, 1);

  // 잠긴 교실 — 지금은 '창고'. 2026년의 2학년 4반 교실 (우리 반 바로 앞, 화장실 옆)
  b.room('창고', 78, 22, 12, 9, 'wood');
  b.carve(88, 20, 2, 2, 'door');
  b.obj('padlock', 88, 20, 2, 2, { script: 'lockedDoor', prompt: '살펴보기' });
  // 벽과 창틀은 보이게 두고, 내부와 문 안쪽만 어둡게 가린다.
  b.regions.find(r => r.name === '창고').dark = [[78, 22, 12, 9], [88, 20, 2, 2, 'fade']];
  b.dec('sideWindow', 90, 25, 1, 2, { side: 'right', script: 'roomWindow', prompt: '창문으로 나가기' });
  b.dec('blackboard', 80, 21, 6, 1, clue('칠판 구석의 글씨',
    '칠판은 거의 다 지워져 있다.',
    '오른쪽 구석에만 유성 매직으로 쓴 글씨가 남아 있다. "미스터리 추리동아리"',
    '아무리 문질러도 안 지워진다. "칠판 글씨가 안 지워진다"는 미신… 이거였나.'));
  b.dec('calendar', 86, 21, 1, 1, clue('2026년 달력',
    '벽에 걸린 달력. "2026년 12월"',
    '18일에 빨간 동그라미. 그 옆에 볼펜 글씨. "J 마지막 날"',
    '그 뒤로는 한 장도 넘겨지지 않았다.'));
  Object.assign(b.deco[b.deco.length - 1], { flag: 'sawCalendar', event: { when: 'sawCalendar', done: 'sawDec23', script: 'calendarEgg' } });
  b.dec('chart', 87, 21, 1, 1, look('벽에 붙은 표. 햇빛에 바래서 글씨가 거의 안 보인다.',
    '"…기말고사 감독 배정"이라는 제목만 겨우 읽힌다. 3층 문서보관실에 원본이 있을까?'));
  b.obj('stackdesk', 80, 23, 2, 1);
  b.obj('stackdesk', 83, 23, 2, 1);
  b.obj('stackdesk', 87, 27, 2, 1);
  b.obj('desk', 85, 25, 1, 2, clue('책상의 J & J',
    '먼지 쌓인 책상. 상판에 칼로 새긴 글자가 있다.',
    '"J & J — 추리동아리 영원히"',
    'J랑 J… 누구 이니셜이지?'));
  b.obj('desk', 82, 26, 1, 2);
  b.obj('desk', 80, 27, 1, 2);
  b.obj('boxes', 86, 23);
  b.obj('boxes', 86, 24);
  b.obj('boxes', 78, 30);
  b.obj('oldlocker', 81, 30, 6, 1, { script: 'album', prompt: '사물함 열기' });
  b.obj('boxes', 89, 30);

  // 화장실 — 왼쪽 벽 창문이 맞붙은 창고 창문과 마주 본다
  southRoom(b, '화장실', 92, 22, 8, 9, 'lab', 94);
  b.dec('sideWindow', 91, 25, 1, 2, { side: 'left', script: 'toiletWindow', prompt: '창문 살펴보기' });
  b.obj('stall', 92, 22, 2, 2);
  b.obj('stall', 98, 25, 2, 2);
  b.obj('sink', 97, 28, 2, 1);

  // 동아리실 (모둠실 앞)
  southRoom(b, '동아리실', 102, 22, 8, 9, 'wood', 104);
  b.obj('table', 103, 25, 4, 2, look('동아리 탁자. 로봇부 부품과 밴드부 악보가 뒤섞여 있다.', '낡은 배정표. 2026년 미스터리 추리동아리 활동 장소는 2학년 4반 교실이다.'));
  b.obj('boxes', 108, 22);
  b.obj('boxes', 108, 30);

  return finishFloor(b);
}

// ── 3층 ───────────────────────────────────────

function build3F() {
  const b = createFloor(3, 114, 34);
  hallway(b);
  stairs(b, { roof: true, down: true });

  schoolRooms(b);
  northRoom(b, '미술실', 42, 8, 'wood');
  b.obj('easel', 43, 6, 2, 1, look('이젤 위에 그리다 만 정물화. 사과가 하나 빠져 있다.'));
  b.obj('table', 44, 9, 4, 2, look('탁자 위에 밀가루가 묻은 계량컵이 놓여 있다.'));
  northRoom(b, '제3연구실', 52);
  for (const [tx, ty] of [[53, 6], [57, 6], [53, 10], [57, 10]]) b.obj('tdesk', tx, ty, 2, 2);
  northRoom(b, '무한상상교실', 72, 8, 'carpet');
  b.obj('table', 73, 7, 3, 2, look('3D 프린터와 로봇 부품이 흩어져 있다.'));
  b.obj('table', 76, 10, 3, 2, look('조립하다 만 로봇. 바퀴가 하나 모자란다.'));
  b.dec('clock', 52, 15);
  // 계단 옆 층 안내판 (3층 단서를 찾아가기 쉽게, 정답은 말하지 않는다)
  b.dec('bulletin', 70, 15, 2, 1, look('3층 안내판.', '옥상 야외교실은 3층 왼쪽 복도에서 출입하세요.', '"← 미술실 · 제3연구실 · 체력단련실 · 옥상 야외교실 · 가사실"', '"→ 무한상상교실 · 자습실 · 문서보관실 · 화장실 · 학생 휴게실"'));

  // 가사실
  southRoom(b, '가사실', 2, 22, 10, 9, 'lab', 6);
  b.obj('counter', 2, 22, 4, 1, look('조리대. "가정 실습 — 다음 주: 김치볶음밥"'));
  b.obj('fridge', 9, 22, 2, 1);
  b.obj('dining', 4, 26, 3, 2);
  b.obj('dining', 8, 26, 3, 2);
  // 체력단련실, 자습실, 문서보관실
  southRoom(b, '체력단련실', 40, 22, 14, 9, 'gym', 46);
  b.obj('gymmat', 41, 24, 2, 1);
  b.obj('gymmat', 41, 26, 2, 1);
  b.obj('vault', 46, 26, 2, 1);
  b.obj('ballcart', 52, 23);
  southRoom(b, '자습실', 56, 22, 16, 9, 'carpet', 62);
  for (const tx of [57, 60, 63, 66, 69]) {
    b.obj('studydesk', tx, 24, 2, 2);
    b.obj('studydesk', tx, 27, 2, 2);
  }
  southRoom(b, '문서보관실', 74, 22, 16, 9, 'carpet', 80);
  for (const by of [22, 25, 28]) b.obj('bookshelf', 74, by, 6, 1, by === 22 ? { ...look('졸업앨범과 학급 앨범이 연도별로 꽂혀 있다.', '…2026년 2학년 4반의 학급 앨범만 없다. 창고에 있었으니까.'), script: 'gradAlbumEgg', prompt: '조사하기' } : {});
  b.obj('cabinet', 84, 22, 2, 1, clue('기말고사 감독표',
    '철제 서류함. 서랍마다 연도 라벨이 붙어 있다. "2026학년도 — 시험 관련"',
    '맨 위에 표 한 장. "2026학년도 2학기 기말고사 감독 배정 — 2학년 4반"',
    '12월 14일부터 17일까지. 감독 칸 대부분에 같은 이름이 적혀 있다. "담임 권도윤"',
    '첨부된 15일 3교시 감독 일지. 권도윤 서명, 응시 36명, 결시·중도 퇴실 없음.',
    '…권도윤? 어디서 들어 본 이름인데.'));
  b.obj('boxes', 88, 29);
  // 학생 휴게실 (모둠실 앞)
  southRoom(b, '학생 휴게실', 102, 22, 8, 9, 'carpet', 104);
  b.obj('sofa', 103, 27, 4, 1);
  b.obj('fountain', 108, 22);
  b.obj('plant', 102, 22);
  b.obj('shelf', 106, 24, 3, 1, clue('2026년 학교신문',
    '잡지꽂이 맨 아래에 누렇게 바랜 학교신문 묶음. "동산신문 2026년 12월호"',
    '방송부 소식. "12월 16일 점심 방송에서는 전학을 앞둔 2학년 4반 J 학생의 사연이 소개되었다."',
    '그 아래 작은 기사. "미스터리 추리동아리, 기말고사 뒤 활동 중단"',
    '…시험이 끝나자마자 동아리도, J도 사라졌다.'));

  // 3층 옥상 (야외교실)
  b.room('3층 옥상 (야외교실)', 14, 22, 24, 9, 'path');
  b.carve(24, 20, 4, 2, 'path');
  for (const bx of [17, 23, 29]) {
    b.obj('bench', bx, 25, 2, 1, bx === 23 ? { ...look('옥상 벤치. 누가 등받이에 정(正) 자를 잔뜩 그어 놓았다.'), script: 'myth', myth: 7, prompt: '조사하기' } : {});
    b.obj('bench', bx, 28, 2, 1);
  }
  b.dec('poster', 29, 21, 2, 1, clue('옥상 벽의 낙서',
    '옥상 출입구 옆 벽. 덧칠한 페인트 밑으로 오래된 낙서가 비쳐 보인다.',
    '"너도 전학 가고 싶냐?" 날카로운 걸로 꾹꾹 눌러 긁은 글씨.',
    '그 아래, 훨씬 작고 떨리는 글씨. "미안하다. 아무것도 못 봤다고 했다. — J"',
    '…J. 누구의 이니셜일까.'));
  b.obj('plant', 14, 22);
  b.obj('plant', 37, 22);
  b.obj('plant', 14, 30);
  b.obj('plant', 37, 30);

  // 화장실
  southRoom(b, '화장실', 92, 22, 8, 9, 'lab', 94);
  b.obj('stall', 92, 22, 2, 2);
  b.obj('stall', 92, 25, 2, 2);
  b.obj('sink', 97, 28, 2, 1);

  return finishFloor(b);
}

// ── 벽 생성 · 충돌 · 조사 ─────────────────────

function finishFloor(b) {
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
  b.obj('bookshelf', 2, 10, 3, 1, { gameCase: true, ...look('만화책 사이에 낡은 비디오 게임 케이스가 하나 끼어 있다.', '"CLASS X". 아빠가 중학생 때 하던 추리 게임이다.', '케이스 안쪽에 볼펜 글씨. "준호에게 — 생일 축하한다. J"', '뒷면 구석에는 제작자 사인이 새겨져 있다. "CJW"') });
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
      '장식장에 두꺼운 앨범이 꽂혀 있다. "대전동산중학교 제52회 졸업앨범 — 2028"',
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
  b.obj('npc', 28, 6, 1, 1, { who: 'driver', dir: 'right' });

  return finishFloor(b);
}

// 2026년 기억 속 층에서 쓰는 옛 교실 모양 (14칸)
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

// ── 2026년 2층 (기억 속): 지금의 창고가 아직 2학년 4반이던 때 ──
const EXAM_ROWS = [23, 25, 27];
const EXAM_COLUMNS = [41, 43, 45, 47, 49, 52];
function buildPast2F() {
  const b = createFloor('p2', 66, 34, { label: '2026년 · 2층' });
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

  // 2학년 4반 (2026)
  b.room('2학년 4반', 40, 22, 14, 9, 'wood');
  b.carve(50, 20, 2, 2, 'door');
  b.dec('blackboard', 41, 21, 6, 1, look('칠판. "2학기 기말고사 둘째 날 — 2교시 국어, 3교시 수학"', '오른쪽 구석에 작게, 유성 매직으로. "미스터리 추리동아리"'));
  b.dec('chart', 47, 21, 2, 1, look('감독 배정표. 2교시도 3교시도 "담임 권도윤".'));
  b.dec('calendar', 49, 21, 1, 1, look('2026년 12월 달력. 아직 아무 표시도 없다.'));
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
  return { home: buildHome(), bus: buildBus(), 1: build1F(), 2: build2F(), 3: build3F(), p2: buildPast2F() };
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
      if (!k) continue;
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
