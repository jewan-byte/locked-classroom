'use strict';
// ─────────────────────────────────────────────
// main.js — 입력, 이동, 장소 이동, 대사창, 카메라, 그리기
// 스토리 진행(컷신, 대사 순서)은 story.js
// ─────────────────────────────────────────────

let VIEW_W = 320;
const VIEW_H = 240;   // 언더테일과 같은 4:3 저해상도
const WALK_SPEED = 136;              // px/초

const FRAME_TIME = 0.13;            // 걷기 애니메이션 한 프레임
const HITBOX = { w: 10, h: 6 };     // 발밑 충돌 영역
const FADE_SPEED = 6;               // 화면 전환 (1/초)
const EXAMINE_RANGE = 28;           // 이 거리(px) 안에 들어오면 조사 가능
const SCHOOL_FLOORS = [1, 2, 3, 4];    // 엘리베이터로 갈 수 있는 층

const stage = document.getElementById('stage');
const canvas = document.getElementById('screen');
const banner = document.getElementById('banner');
const hint = document.getElementById('hint');
const dialogBox = document.getElementById('dialog');
const dialogName = document.getElementById('dialog-name');
const dialogText = document.getElementById('dialog-text');
const dialogChoices = document.getElementById('dialog-choices');
const dialogNext = document.getElementById('dialog-next');
const keyPrompt = document.getElementById('key-prompt');
const keyPromptLabel = keyPrompt.querySelector('.label');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const g = canvas.getContext('2d');
g.imageSmoothingEnabled = false;

// 모든 장소를 미리 그려둔다
const FLOORS = {};
for (const [n, map] of Object.entries(buildWorld())) {
  const props = map.objects.map(o => ({ ...o, ...makeObjectSprite(o) }));
  // 조사 가능한 것마다 반짝임용 그림을 준비 (src = 원래 그림)
  const spots = map.examinables.map(r => {
    const prop = props.find(p => p.x === r.x && p.y === r.y && p.type === r.type);
    const src = prop ? prop.canvas : makeDecoSprite(r);
    return { ref: r, prop, src, highlight: makeHighlight(src) };
  });
  FLOORS[n] = { map, canvas: renderFloor(map), mini: makeMinimap(map), props, spots };
}
// 조사하면 대사창 위에 뜨는 그림(책상 그림·싸인·이젤)을 미리 불러 둔다: 조사하는 순간 대사와 함께 뜨게
const PRELOADED = new Map();
for (const f of Object.values(FLOORS)) for (const r of f.map.examinables) {
  for (const src of [r.drawing, r.signature]) if (src && !PRELOADED.has(src)) PRELOADED.set(src, Object.assign(new Image(), { src }));
}
// 학교 곳곳의 CJW 그림 (엔딩 모음의 「CJW 그림」 수집)
const DRAWINGS = [...new Set(Object.values(FLOORS).flatMap(f => f.map.examinables.map(r => r.drawing).filter(Boolean)))];

// 단서 목록 (이야기 순서대로). 장소는 사물 바로 아래 칸이 속한 방 이름
const CLUES = [];
for (const key of ['home', ...SCHOOL_FLOORS]) {
  const f = FLOORS[key];
  for (const s of f.spots) {
    const r = s.ref;
    if (!r.name) continue;
    const region = f.map.regionAt(r.x, r.y + r.h) || f.map.regionAt(r.x, r.y);
    s.clue = { name: r.name, text: r.text, place: `${f.map.label} · ${region ? region.name : ''}`, found: false };
    CLUES.push(s.clue);
  }
}
// 회상 속에선 다른 사람(예: 1996년의 누군가)이 된다 — who: PEOPLE 이름, null 이면 지후
let railScene=null;
function drawRail({t,back}) {
  const offset=(VIEW_W-320)/2;
  const box=(x,y,w,h,c)=>rect(g,x+offset,y,w,h,c);
  box(-offset,0,VIEW_W,VIEW_H,'#603e46');
  for(let y=0;y<160;y+=9) for(let x=-offset-(y%2)*12;x<VIEW_W-offset;x+=24)
    box(x,y,23,8,'#955e55');
  for(const x of [52,268]) {
    box(x-37,39,74,77,'#483541');
    box(x-34,42,68,71,'#ffe2ae');
    box(x-30,46,60,65,x===52?'#b58163':'#312d40');
    box(x-40,111,80,6,'#d2b69a');
    MapText.label(x===52?'다목적교실2':'잠긴 교실',x+offset,24,75,16,'#fff1cf','#201d2a');
  }
  box(-offset,157,VIEW_W,83,'#784e43');
  box(-offset,163,VIEW_W,77,'#c58155');
  for(const y of [176,188,200]) box(-offset,y,VIEW_W,2,'#fbdc9a');
  box(-offset,213,VIEW_W,27,'#778055');
  MapText.label('운동장',160+offset,224,64,15,'#fff4cc','#403733');
  for(let x=10-offset;x<VIEW_W-offset;x+=30) box(x,97,4,55,'#343344');
  box(-offset,147,VIEW_W,7,'#383549');
  const dir=back?'left':'right';
  for(const [frames,delay] of [[friendFrames,.16],[playerFrames,0]]) {
    const u=Math.max(0,Math.min(1,(t-delay)/.84));
    if(u===0 || u===1) continue;
    const x=Math.round(52+216*(back?1-u:u));
    const y=Math.round(134-25*Math.pow(Math.abs(2*u-1),8));
    g.drawImage(frames[dir][1+Math.floor(u*10)%2],x+offset-16,y-44,32,48);
    box(x-12,94,24,6,'#292943');
  }
  box(-offset,95,VIEW_W,6,'#343344');
  box(-offset,95,VIEW_W,2,'#c8c5ae');
  for(const delay of [.16,0]) {
    const u=(t-delay)/.84;
    if(u<=0 || u>=1) continue;
    const x=Math.round(52+216*(back?1-u:u));
    for(const dx of [-12,7]) box(x+dx,94,6,6,'#fcd2ad');
  }
}

let playerFrames = makePlayerFrames();
function setPlayerLook(who) {
  playerFrames = who ? makePersonFrames(PEOPLE[who].pal, PEOPLE[who]) : makePlayerFrames();
}
const friendFrames = makePersonFrames(PEOPLE.dolsoe.pal, PEOPLE.dolsoe);

let floor = FLOORS.home;
const player = { x: 0, y: 0, dir: 'down', anim: 0, moving: false, scriptAnim: 0 };
let cutscene = false;   // 컷신 중엔 움직이거나 조사할 수 없다 (대사 넘기기만 가능)

// 동료(상욱): floor 층에 visible 이면 보이고, following 이면 플레이어가 지나간 길을 따라온다
const companion = { visible: false, following: false, floor: 1, x: 0, y: 0, dir: 'down', anim: 0, moving: false, moveTimer: 0 };
const COMPANION_GAP = 17;     // 플레이어 뒤로 얼마나(px) 떨어져서 따라오는지 (걸을 땐 조금 더 벌어진다)
const COMPANION_EASE = 9;     // 클수록 바짝, 작을수록 느긋하게 따라온다
let trail = [];               // 플레이어가 지나간 자리

// ── 화면 크기: 4:3 비율을 지키면서 화면을 최대한 꽉 채운다 (태블릿에서도 크게) ──
// 배율이 정수가 아니어도 캔버스는 pixelated 로 그려서 픽셀이 뭉개지지 않는다
function fit() {
  // 터치 대결에서는 캔버스 아래에 조작 전용 공간을 확보한다.
  const dock = stage.matches('.mobile.duel') ? stage.querySelector('.ex-pad').offsetHeight : 0;
  stage.style.marginBottom = dock + 'px';
  // 탐색 시에는 가로 시야를 넓힌다. 대결의 고정 좌표와 휴대폰 배치는 유지한다.
  const touch = stage.classList.contains('mobile');
  const wide = !stage.classList.contains('duel') && (!touch || innerHeight >= 540);
  const ratio = innerWidth / Math.max(innerHeight, 1);
  // PC: 게임 한 픽셀이 화면의 정수 개 픽셀이 되도록 배율을 맞춘다 (배율이 5.4배처럼 끊기지 않으면
  // 어떤 줄은 5칸, 어떤 줄은 6칸이 되어 테두리 두께가 들쭉날쭉하고 잘린 듯 보인다). 남는 가장자리는 검은 여백.
  const dpr = window.devicePixelRatio || 1;
  const sDev = Math.floor(Math.min((innerHeight - dock) * dpr / VIEW_H, innerWidth * dpr / 320));
  const crisp = !touch && sDev >= 2;
  let s;
  if (crisp) {
    s = sDev / dpr;
    VIEW_W = wide ? 2 * Math.floor(Math.max(320, Math.min(672, innerWidth / s)) / 2) : 320;   // 짝수 너비
  } else {
    VIEW_W = wide ? 2 * Math.round(Math.max(320, Math.min(touch ? 432 : 672, ratio * VIEW_H)) / 2) : 320;
    s = Math.max(0.5, Math.min(innerWidth / VIEW_W, (innerHeight - dock) / VIEW_H));
  }
  if (canvas.width !== VIEW_W) {
    canvas.width = VIEW_W;
    g.imageSmoothingEnabled = false;
    nightLayer.width = VIEW_W;
    if (FullMap.isOpen) FullMap.open(floor);
  }
  stage.style.width = (crisp ? VIEW_W * s : Math.floor(VIEW_W * s)) + 'px';
  stage.style.height = (crisp ? VIEW_H * s : Math.floor(VIEW_H * s)) + 'px';
  // 가운데 정렬이 반 픽셀에 걸리지 않게 화면 픽셀 단위로 맞춘다
  const snap = (free) => crisp ? (Math.floor(free / 2 * dpr) / dpr - free / 2) + 'px' : '';
  stage.style.left = snap(innerWidth - VIEW_W * s);
  stage.style.top = stage.classList.contains('mobile') ? '' : snap(innerHeight - dock - VIEW_H * s);
  stage.style.setProperty('--s', s);
}
addEventListener('resize', fit);
addEventListener('orientationchange', () => setTimeout(fit, 200));

// ── 전체 화면 (브라우저 주소창·탭을 숨긴다) ──
const fullscreenOn = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
async function toggleFullscreen() {
  const el = document.documentElement;
  const exiting = fullscreenOn();
  try {
    const action = exiting ? document.exitFullscreen || document.webkitExitFullscreen
      : el.requestFullscreen || el.webkitRequestFullscreen;
    if (!action) return false;
    const result = action.call(exiting ? document : el);
    if (result) await result;
    else await new Promise(resolve => setTimeout(resolve, 500));
    return fullscreenOn() !== exiting;
  } catch { return false; }
}
// 터치 기기는 처음 화면을 누를 때 한 번 자동으로 전체 화면
addEventListener('pointerdown', function autoFull(e) {
  removeEventListener('pointerdown', autoFull);
  if (e.pointerType === 'touch' && !fullscreenOn()) {
    toggleFullscreen();
    // 휴대폰: 전체 화면이 되면 가로로 고정해 본다 (안 되는 브라우저는 세로 안내가 대신한다)
    setTimeout(() => { try { screen.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch (err) { /* 없음 */ } }, 300);
  }
});

// 자동 회전을 지원하지 않는 기기에서도 안내를 제공한다.
const portraitTouch = matchMedia('(orientation: portrait) and (pointer: coarse)');
function rotationHelp() {
  const hint = document.querySelector('#rotate small');
  hint.textContent = '가로 화면에서 플레이하는 게임이에요';
  clearTimeout(rotationHelp.timer);
  if (portraitTouch.matches) rotationHelp.timer = setTimeout(() => {
    hint.textContent = '자동 회전을 켜고 기기를 옆으로 돌려 주세요. 전체 화면은 메뉴에서도 켤 수 있어요.';
  }, 3000);
}
portraitTouch.addEventListener('change', rotationHelp);
rotationHelp();

// ── 입력 ──
const keys = new Set();     // 누르고 있는 키
const tapped = new Set();   // 이번 프레임에 새로 누른 키
const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyF: 'interact', Enter: 'interact',
  KeyQ: 'talk', KeyR: 'retry', KeyH: 'answer',
  Escape: 'menu', Backspace: 'duelBack',
  Tab: 'notebook',
  KeyM: 'map',
  KeyN: 'mute',
  Backquote: 'dev',
  Space: 'fire',   // 옥상 좀비 게임 사격 (zombie.js)
};

// 개발자 메뉴(` 키)에서 켜고 끄는 테스트용 설정
const dev = { noclip: false, fastText: false, fastMove: false, info: false };
let posterMode = false;   // 포스터 장면 (개발자 메뉴): 화면의 글자·지도·버튼을 모두 숨긴다 (story.js)
addEventListener('keydown', e => {
  Sound.start(); // 브라우저는 첫 키 입력 뒤에야 소리를 허락한다
  if (Notebook.isOpen && ['ArrowUp', 'ArrowDown'].includes(e.code)) {
    e.preventDefault();
    document.querySelector('.nb-detail').scrollBy(0, e.code === 'ArrowDown' ? 48 : -48);
    return;
  }
  const k = KEYMAP[e.code];
  if (!k) return;
  keys.add(k);
  // 방향키는 꾹 누르면 반복 입력 (메뉴·수첩 목록을 쭉 내려가게). 걷기는 keys 로 따로 처리
  if (!e.repeat || ['up', 'down', 'left', 'right'].includes(k)) tapped.add(k);
  e.preventDefault();
});
addEventListener('keyup', e => keys.delete(KEYMAP[e.code]));
addEventListener('blur', () => keys.clear());

// 단서 알림 끝에 붙는 수첩 여는 법 (태블릿은 화면의 수첩 버튼)
const notebookHint = () => Controls.mode === 'touch' ? '(수첩)' : '(Tab)';

// ── 충돌 ──
function blocked(x, y) {
  if (dev.noclip) return false;
  const x0 = Math.floor((x - HITBOX.w / 2) / TILE), x1 = Math.floor((x + HITBOX.w / 2 - 0.01) / TILE);
  const y0 = Math.floor((y - HITBOX.h) / TILE), y1 = Math.floor((y - 0.01) / TILE);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) if (floor.map.isSolid(tx, ty)) return true;
  }
  return false;
}

// 1px씩 나눠 움직여서 벽에 딱 붙어 멈춘다
function moveAxis(axis, amount) {
  let left = amount;
  while (left !== 0) {
    const step = Math.abs(left) > 1 ? Math.sign(left) : left;
    const nx = axis === 'x' ? player.x + step : player.x;
    const ny = axis === 'y' ? player.y + step : player.y;
    if (blocked(nx, ny)) break;
    player.x = nx;
    player.y = ny;
    left -= step;
  }
}

const feetTile = () => [Math.floor(player.x / TILE), Math.floor((player.y - 1) / TILE)];

// ── 장소 이름 표시 ──
// 컷신 중에도 시간이 지나면 사라지도록 타이머는 setTimeout 으로
let currentRegion = null, bannerTimer = 0, floorChanged = false;
function updateRegion() {
  const r = floor.map.regionAt(...feetTile());
  if (r && r !== currentRegion) {
    currentRegion = r;
    const showFloor = floorChanged && typeof floor.map.n === 'number' && !r.name.includes('층');
    banner.textContent = showFloor ? `${floor.map.label} · ${r.name}` : r.name;
    floorChanged = false;
    banner.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => banner.classList.remove('show'), 2200);
  }
}

// ── 장소 이동 + 화면 전환 ──
// fadeTo(action, done): 어두워지면 action, 다시 밝아지면 done
const fade = { alpha: 0, dir: 0, action: null, done: null };

function fadeTo(action, done = null) {
  fade.dir = 1;
  fade.action = action;
  fade.done = done;
}

// 검은 화면에서 밝아지기만
function fadeIn(done = null) {
  fade.alpha = 1;
  fade.dir = -1;
  fade.action = null;
  fade.done = done;
}

// to: { x, y, dir } — x, y 는 픽셀/16 (y는 발밑)
function setFloor(n, to) {
  if (Zombie.active) Zombie.stop();   // 다른 곳으로 옮겨지면 옥상 게임은 끝
  floor = FLOORS[n];
  if (n === 'home' && typeof syncDad === 'function') syncDad();   // 아빠를 이야기에 맞는 자리로 (story.js)
  camFocus = null;
  player.x = to.x * TILE;
  player.y = to.y * TILE;
  player.dir = to.dir;
  player.anim = 0;
  currentRegion = null;
  floorChanged = true;
  // 컷신으로 옮겨져도 (버스 등) 바로 새 장소 이름이 뜨게
  updateRegion();
  if (companion.following) placeCompanionBehind();
}

// ── 동료 따라오기 ──

// 플레이어 등 뒤 한 칸 (벽이면 같은 자리)
function placeCompanionBehind() {
  const [fx, fy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[player.dir];
  const bx = player.x - fx * COMPANION_GAP, by = player.y - fy * COMPANION_GAP;
  const free = pathClear(player, { x: bx, y: by });
  companion.x = free ? bx : player.x;
  companion.y = free ? by : player.y;
  companion.dir = player.dir;
  companion.floor = floor.map.n;
  companion.anim = 0;
  companion.moveTimer = 0;
  trail = [{ x: companion.x, y: companion.y }, { x: player.x, y: player.y }];
}

// 두 발 위치 사이를 1px 이하 간격으로 검사한다.
function pathClear(from, to) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
  for (let i = 1; i <= steps; i++) {
    if (blocked(from.x + dx * i / steps, from.y + dy * i / steps)) return false;
  }
  return true;
}

function recordStep() {
  if (!companion.following) return;
  const last = trail[trail.length - 1];
  if (!last || last.x !== player.x || last.y !== player.y) trail.push({ x: player.x, y: player.y });
}

function updateCompanion(dt) {
  if (!companion.following) return;
  recordStep();
  // 꺾인 모서리를 건너뛰지 않도록 지나간 경로를 앞에서부터 소비한다.
  let distance = 0;
  for (let i = 1; i < trail.length; i++) {
    distance += Math.hypot(trail[i].x - trail[i-1].x, trail[i].y - trail[i-1].y);
  }
  const startX = companion.x, startY = companion.y;
  let remaining = Math.max(0, distance - COMPANION_GAP) * (1 - Math.exp(-dt * COMPANION_EASE));
  while (remaining > 0.001 && trail.length > 1) {
    const next = trail[1], dx = next.x - companion.x, dy = next.y - companion.y;
    const len = Math.hypot(dx, dy);
    if (len < 0.001) { trail.shift(); continue; }
    const step = Math.min(remaining, len);
    const point = { x: companion.x + dx * step / len, y: companion.y + dy * step / len };
    if (!pathClear(companion, point)) break;
    companion.x = point.x;
    companion.y = point.y;
    if (step === len) trail.shift();
    else trail[0] = point;
    remaining -= step;
  }
  const dx = companion.x - startX, dy = companion.y - startY;
  const speed = Math.hypot(dx, dy) / Math.max(dt, 0.001);
  if (speed > 15) {
    companion.moveTimer = 0.15;   // 잠깐 멈칫해도 걷는 동작이 끊기지 않게
    // 한쪽 축이 확실히 클 때만 방향을 바꿔서 대각선에서 깜빡이지 않게
    if (Math.abs(dx) > Math.abs(dy) * 1.4) companion.dir = dx > 0 ? 'right' : 'left';
    else if (Math.abs(dy) > Math.abs(dx) * 1.4) companion.dir = dy > 0 ? 'down' : 'up';
  }
  companion.moveTimer -= dt;
  companion.moving = companion.moveTimer > 0;
  if (companion.moving) {
    if (companion.anim === 0) companion.anim = FRAME_TIME;
    companion.anim += dt * 1.7;
  } else {
    companion.anim = 0;
  }
}

function updateFade(dt) {
  fade.alpha += dt * FADE_SPEED * fade.dir;
  if (fade.dir > 0 && fade.alpha >= 1) {
    fade.alpha = 1;
    if (fade.action) fade.action();
    if (fade.dir > 0) fade.dir = -1;   // action 이 fade.dir = 0 으로 바꾸면 검은 화면 유지
  } else if (fade.dir < 0 && fade.alpha <= 0) {
    fade.alpha = 0;
    fade.dir = 0;
    const done = fade.done;
    fade.done = null;
    if (done) done();
  }
}

// ── 대사창 ──
// 페이지는 '문자열'(서술, * 표시) 또는 { who: '이름', text: '대사' }
const TYPE_SPEED = 48; // 초당 글자 수
const CHOICE_LOCK = 0.3; // 선택지가 다 나온 뒤 이만큼(초) 지나야 고를 수 있다
const dialog = { pages: null, page: 0, shown: 0, choice: null, resolve: null, choiceWait: 0, drawn: '' };
const pageText = p => (typeof p === 'string' ? p : p.text);
let lastClue = null;   // 마지막으로 얻은 단서 — 수첩을 열면 이것부터 보인다
const openNotebook = () => Notebook.open(CLUES, lastClue && lastClue.found ? CLUES.indexOf(lastClue) : -1);

// 대사 속 중요한 낱말 (굵게 + 다른 색으로 보여 준다). 긴 것부터 찾는다
const KEYWORDS = [
  '미스터리 추리동아리', '추리동아리',
  '답은 언제나 맨 앞에 있다', '증거 없이는 말하지 않는다', '친구를 버리지 않는다',
  '앨범 내 얼굴 뒤', '얼굴 파인 사진', '파인 사진', '학급 앨범', '졸업앨범', '명렬표',
  '쪽지', '감독표', '방명록', '생활기록부', '활동 보고서', '사연', '감사패', '익명 게시판',
  '정재민', '허진', '권도윤', '허승원', '운영위원장',
  '잠긴 교실', '자료실', '방송실', '행정실', '열쇠함', '교무실', '체육관', '다목적교실2 창문', '잠긴 교실 창문',
  '12월 15일', '12월 16일', '12월 18일', '10시 55분', '기념식',
].sort((a, b) => b.length - a.length);
const KEYWORD_RE = new RegExp(KEYWORDS.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
const escapeHtml = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const markCache = new Map();   // 대사 전체 글 → 강조할 구간 [시작, 끝]
function keywordRanges(text) {
  let r = markCache.get(text);
  if (!r) {
    r = [...text.matchAll(KEYWORD_RE)].map(m => [m.index, m.index + m[0].length]);
    markCache.set(text, r);
  }
  return r;
}
// 타자 효과로 n글자까지만 보일 때도, 강조 낱말은 첫 글자부터 강조된 채로 찍힌다
function markedHtml(text, n = text.length) {
  let html = '', at = 0;
  for (const [s, e] of keywordRanges(text)) {
    if (s >= n) break;
    html += escapeHtml(text.slice(at, s)) + '<b>' + escapeHtml(text.slice(s, Math.min(e, n))) + '</b>';
    at = Math.min(e, n);
  }
  return html + escapeHtml(text.slice(at, n));
}

// choice: { options: [...], index, onPick(i) } — 마지막 페이지에서 고른다
// 대사창이 닫히면 끝나는 Promise를 돌려준다 (story.js에서 await)
function openDialog(pages, choice = null) {
  dialog.pages = pages;
  dialog.page = 0;
  dialog.shown = 0;
  dialog.choice = choice;
  dialog.drawnChoice = -1;
  dialog.choiceWait = 0;
  dialog.drawn = '';
  dialog.onPage = null;   // 페이지가 넘어갈 때 부를 함수 (있으면)
  // 캐릭터가 화면 아래쪽에 있으면 대사창을 위로
  const screenY = Math.round(player.y) - camera.y;
  // 화면을 고정한 컷신에선 위쪽(무대 등)을 가리지 않게 늘 아래에
  dialogBox.classList.toggle('top', !camFocus && screenY > VIEW_H * 0.6);
  dialogBox.classList.add('open');
  updateDialog(0);
  return new Promise(resolve => { dialog.resolve = resolve; });
}

// 그림 종이를 뒤로 넘겨 뒷면을 보여 준다 (반쯤 돌았을 때 그림을 바꿔 끼움)
function flipPaper(img, backSrc) {
  Sound.sfx('flip');
  const turn = (a, b, lift) => [
    { transform: `translateX(-50%) perspective(1400px) rotateY(${a}deg) scale(1)` },
    { transform: `translateX(-50%) perspective(1400px) rotateY(${(a + b) / 2}deg) scale(${lift})`, offset: 0.6 },
    { transform: `translateX(-50%) perspective(1400px) rotateY(${b}deg) scale(1)` },
  ];
  img.animate(turn(0, 90, 1.04), { duration: 230, easing: 'ease-in', fill: 'forwards' });
  setTimeout(() => {   // 옆으로 선 순간(230ms)에 뒷면으로 바꿔 끼운다
    if (!img.isConnected) return;
    img.src = backSrc;
    img.alt = '그림 뒷면의 CJW 싸인';
    img.getAnimations().forEach(an => an.cancel());
    img.animate(turn(-90, 0, 1.04), { duration: 300, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
  }, 230);
}

function closeDialog() {
  dialog.pages = null;
  dialogBox.querySelector('#desk-drawing')?.remove();
  dialogBox.classList.remove('open');
  const resolve = dialog.resolve;
  dialog.resolve = null;
  if (resolve) resolve();
}

function renderChoices() {
  dialogChoices.textContent = '';
  if (!dialog.choice) return;
  dialog.choice.options.forEach((label, i) => {
    const span = document.createElement('span');
    span.dataset.i = i;
    span.textContent = (i === dialog.choice.index ? '▶ ' : '  ') + label;
    if (i === dialog.choice.index) span.className = 'picked';
    dialogChoices.appendChild(span);
  });
}

// 선택지를 누르면 그 선택지가 골라진다 (잠금 시간이 지난 뒤에만)
dialogChoices.addEventListener('pointerdown', e => {
  e.stopPropagation();
  const span = e.target.closest('span[data-i]');
  if (!span || !dialog.choice || dialog.choiceWait < CHOICE_LOCK) return;
  dialog.choice.index = Number(span.dataset.i);
  tapped.add('interact');
});

function updateDialog(dt) {
  const lastPage = dialog.page === dialog.pages.length - 1;
  const typed = dialog.shown >= pageText(dialog.pages[dialog.page]).length;
  // 질문과 선택지가 모두 나온 뒤, 잠깐(CHOICE_LOCK) 지나야 고를 수 있다
  const choicesUp = lastPage && typed && dialog.choice;
  if (choicesUp) dialog.choiceWait += dt;
  const choosing = choicesUp && dialog.choiceWait >= CHOICE_LOCK;
  if (choicesUp && !choosing) tapped.delete('interact');

  if (choosing) {
    const c = dialog.choice, count = c.options.length;
    if (tapped.has('left') || tapped.has('up')) c.index = (c.index + count - 1) % count;
    if (tapped.has('right') || tapped.has('down')) c.index = (c.index + 1) % count;
  }
  if (tapped.has('interact')) {
    if (!typed) {
      dialog.shown = pageText(dialog.pages[dialog.page]).length;   // 타자 효과 건너뛰기
    } else if (!lastPage) {
      dialog.page++;
      dialog.shown = 0;
      dialog.onPage?.(dialog.page);
    } else {
      const c = dialog.choice;
      tapped.delete('interact');
      closeDialog();
      if (c) c.onPick(c.index);
      return;
    }
  }

  const p = dialog.pages[dialog.page];
  const text = pageText(p);
  const before = Math.floor(dialog.shown);
  dialog.shown = Math.min(text.length, dialog.shown + dt * TYPE_SPEED * (dev.fastText ? 6 : 1));
  const after = Math.floor(dialog.shown);
  if (after > before && text[after - 1].trim()) Sound.blip();  // 글자 나올 때 타자 소리

  const who = typeof p === 'string' ? '' : p.who;
  dialogName.textContent = who;
  dialogName.style.display = who ? '' : 'none';
  const key = dialog.page + ':' + after;
  if (key !== dialog.drawn) {   // 글자가 늘었을 때만 다시 그린다
    dialog.drawn = key;
    dialogText.innerHTML = (who ? '' : '* ') + markedHtml(text, after);
  }
  const showChoices = dialog.choice && lastPage && dialog.shown >= text.length;
  if (showChoices) {
    if (dialog.drawnChoice !== dialog.choice.index) {
      renderChoices();
      dialog.drawnChoice = dialog.choice.index;
    }
  }
  else dialogChoices.textContent = '';
  dialogChoices.classList.toggle('locked', !!showChoices && dialog.choiceWait < CHOICE_LOCK);
  dialogNext.classList.toggle('show', dialog.shown >= text.length && !showChoices);
}

// ── 엘리베이터 ──

// 옥상(5층)은 1→2→3→4층을 차례로 타야 버튼이 생긴다 (flags.roofOpen)
function useElevator() {
  const here = floor.map.n;
  const roof = !!flags.roofOpen;
  const ghost = !roof && (flags.elevatorUses || 0) % 7 === 6 && !flags.ghostTried;
  const top = SCHOOL_FLOORS.length;   // '5층' 선택지 자리
  const options = [...SCHOOL_FLOORS.map(n => `${n}층`), ...(roof || ghost ? ['5층'] : []), '취소'];
  openDialog([ghost ? '엘리베이터다. …버튼이 하나 더 있다?' : '엘리베이터다. 몇 층으로 갈까?'], {
    options,
    index: here === 'roof' ? top : SCHOOL_FLOORS.indexOf(here),
    onPick(i) {
      if (ghost && i === top) { flags.ghostTried = true; return runScript('elevatorEgg'); }
      const n = roof && i === top ? 'roof' : SCHOOL_FLOORS[i];
      if (n === undefined) return;
      if (n === here) {
        openDialog([n === 'roof' ? '여기가 옥상이다.' : `여기가 ${n}층이다.`]);
        return;
      }
      flags.elevatorUses = (flags.elevatorUses || 0) + 1;
      flags.ghostTried = false;
      // 1층에서 2층, 2층에서 3층, 3층에서 4층… 한 층씩 차례로 올라가야 이어진다
      flags.elevSeq = typeof n === 'number' && n === here + 1 && (here === 1 || flags.elevSeq === here) ? n : 0;
      const unlock = !roof && flags.elevSeq === 4;
      if (unlock) flags.roofOpen = true;
      if (n === 'roof') return fadeTo(() => setFloor('roof', ROOF_ARRIVE), () => runScript('roofArrive'));
      fadeTo(() => setFloor(n, ELEVATOR_ARRIVE), unlock ? () => runScript('roofUnlocked') : null);
    },
  });
}

// ── 조사 대상: 가까이 있는 것 중 가장 가까운 하나 ──
let target = null;
// 발밑 중심부터 목표까지 지나가는 칸을 검사한다. 벽 모서리 틈으로는 조사할 수 없다.
function clearSight(x, y, endX, endY, ref = null) {
  let tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
  const ex = Math.floor(endX / TILE), ey = Math.floor(endY / TILE);
  const dx = endX - x, dy = endY - y;
  const sx = Math.sign(dx), sy = Math.sign(dy);
  const open = (a, b) => floor.map.isFloor(a, b) &&
    (floor.map.kinds[b][a] !== 'door' || !floor.map.isSolid(a, b) || (ref?.type === 'padlock' || ref?.type === 'chain') && a >= ref.x && a < ref.x + ref.w && b >= ref.y && b < ref.y + ref.h);
  if (!open(tx, ty)) return false;
  while (tx !== ex || ty !== ey) {
    const nextX = tx === ex ? Infinity : ((tx + (sx > 0)) * TILE - x) / dx;
    const nextY = ty === ey ? Infinity : ((ty + (sy > 0)) * TILE - y) / dy;
    if (nextX === nextY && (!open(tx + sx, ty) || !open(tx, ty + sy))) return false;
    if (nextX <= nextY) tx += sx;
    if (nextY <= nextX) ty += sy;
    if (!open(tx, ty)) return false;
  }
  return true;
}

function canExamine(r) {
  const x = player.x, y = player.y - HITBOX.h / 2;
  const bottom = (r.y + r.h) * TILE;
  if (r.side === 'right' || r.side === 'left') {
    const dir = r.side === 'right' ? 1 : -1;
    const wallX = (r.x + (dir === 1 ? 0 : r.w)) * TILE;
    const nearY = Math.max(r.y * TILE + 0.01, Math.min(y, bottom - 0.01));
    return (wallX - x) * dir > 0 && clearSight(x, y, wallX - dir * 0.01, nearY);
  }
  const nearX = Math.max(r.x * TILE + 0.01, Math.min(x, (r.x + r.w) * TILE - 0.01));
  // 벽 장식은 아래쪽 면에 붙어 있다. 복도 쪽에서 창문과 단서를 만지지 못하게 한다.
  if (!floor.map.isFloor(r.x, r.y)) {
    return y >= bottom && clearSight(x, y, nearX, bottom + 0.01);
  }
  const nearY = Math.max(r.y * TILE + 0.01, Math.min(y, bottom - 0.01));
  return clearSight(x, y, nearX, nearY, r);
}

// 첫 아침에는 식탁 아래쪽에서도 아빠와 대화할 수 있다.
function breakfastDad(r) {
  return floor === FLOORS.home && r.script === 'dad' && flags.dadAt === 'table'
    && !flags.talkedDad && !flags.mondayEvening && !flags.ch2 && !flags.ch3 && !flags.ch4;
}

function findTarget() {
  const px = player.x, py = player.y - HITBOX.h;   // 몸 아래쪽 기준
  let best = null, bestD = EXAMINE_RANGE;
  for (const s of floor.spots) {
    const r = s.ref;
    if (breakfastDad(r) && px >= 20*TILE && px < 23*TILE && py >= 9*TILE && py <= 10*TILE) return s;
    if (r.script === 'schoolExit' && (!flags.leftRoom || flags.mondayEvening || flags.ch2)) continue;
    const dx = Math.max(r.x * TILE - px, 0, px - (r.x + r.w) * TILE);
    const dy = Math.max(r.y * TILE - py, 0, py - (r.y + r.h) * TILE);
    const d = Math.hypot(dx, dy);
    if (d <= bestD && canExamine(r)) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

function examine() {
  target = findTarget();
  if (!target) return;
  const r = target.ref;
  if (breakfastDad(r) && !cutscene) {
    // 옆에서 말을 걸어도 식사 장면은 식탁 맞은편에서 시작한다.
    Object.assign(player, { x: (r.x + 0.5) * TILE, y: 9.8 * TILE, dir: 'up', anim: 0 });
    updateRegion();
  }
  if (r.elevator) return useElevator();
  if (r.script) return runScript(r.script, r);   // 사람에게 말 걸기, 상황마다 달라지는 조사 (story.js)
  // 이야기 조건이 맞으면 평소 대사 대신 이벤트 (예: 1장 마무리 서랍)
  if (r.event && flags[r.event.when] && !flags[r.event.done]) return runScript(r.event.script);
  let pages = r.name === '옥상 벽의 낙서' && flags.sawReport
    ? [...r.text.slice(0, -1), '…J. 재민일까, 준호일까.'] : r.text;
  if (r.again && r.flag && flags[r.flag]) pages = r.again;   // 한 번 본 것을 다시 조사하면
  if (flags.memory === 'suah' && flags.shHall && r.type === 'lockers') pages = ['진이가 방금 발로 찬 자리다. 철판이 움푹 들어갔다.'];
  if (r.name === '기말고사 감독표' && flags.foundAlbum) pages = [...pages.slice(0,-1), '권도윤. 지금 우리 학교 교감 선생님이다.'];
  let newDrawing = false;
  if (r.drawing) {
    // 상욱이가 옆에 있을 때 / 혼자일 때 덧붙는 대사
    const withFriend = companion.following && !flags.memory;
    if (withFriend && r.friendText) pages = [...pages, ...r.friendText];
    else if (!withFriend && r.aloneText) pages = [...pages, ...r.aloneText];
    // 처음 보는 그림이 마지막 한 장이면 한 줄 더
    newDrawing = !devUnlocked && !Progress.hasDrawing(r.drawing);
    if (newDrawing && Progress.drawingCount === DRAWINGS.length - 1) {
      pages = [...pages, '…이걸로 학교에 있는 CJW 그림은 전부 다 본 것 같다.', '그 게임 제작자, 공부는 언제 하는 걸까.'];
    }
    // 미리 불러 둔 그림을 복제해 쓴다 (이미 받아 둔 그림이라 곧바로 보인다)
    const drawing = PRELOADED.get(r.drawing)?.cloneNode() || new Image();
    drawing.id = 'desk-drawing';
    drawing.alt = r.alt || (r.type === 'easel' ? '이젤에 걸린 그림' : '2학년 4반 책상 위의 그림');
    drawing.onerror = () => drawing.remove();   // 그림 파일이 없으면 대사만
    drawing.src = r.drawing;
    dialogBox.appendChild(drawing);
  }
  let back = null;   // 뒤집으면 나오는 뒷면 (싸인 사진)
  if (r.drawing && r.signature) back = PRELOADED.get(r.signature) || Object.assign(new Image(), { src: r.signature });
  const closed = openDialog(pages);
  if (newDrawing && Progress.drawing(r.drawing)) {
    const n = Progress.drawingCount;
    Toast.show(n === DRAWINGS.length ? `CJW 그림 ${n}/${n} · 전부 찾았다!` : `CJW 그림 ${n}/${DRAWINGS.length}`);
  }
  if (back) dialog.onPage = page => {
    const img = dialogBox.querySelector('#desk-drawing');
    if (page === r.flipAt && img && back.complete && back.naturalWidth) flipPaper(img, back.src);
  };
  if (r.flag) flags[r.flag] = true;
  const c = target.clue;
  if (c && !c.found) {
    c.found = true;
    lastClue = c;
    Toast.show(`새 단서: ${c.name}  ${notebookHint()}`, clueImage(c.name));
    closed.then(onClueFound);   // 대사가 끝나면 이야기 진행 확인 (story.js)
  }
}

// ── 컷신용 인물 (잠깐 등장했다 사라지는 NPC) ──
const actors = [];
function addActor(who, x, y, dir, floorKey) {
  const a = {
    who, frames: makePersonFrames(PEOPLE[who].pal, PEOPLE[who]),
    x: x * TILE, y: y * TILE, dir, floor: floorKey, moving: false, anim: 0,
  };
  actors.push(a);
  return a;
}
function removeActor(a) {
  const i = actors.indexOf(a);
  if (i >= 0) actors.splice(i, 1);
}

// ── Esc 메뉴 ──
let notebookFromMenu = false;
let minimapOn = true;

const menuItems = () => [
  { id: 'resume', label: '계속하기' },
  { id: 'notebook', label: '단서 수첩' },
  { id: 'map', label: '전체 지도' },
  { id: 'minimap', label: minimapOn ? '미니맵 끄기' : '미니맵 켜기' },
  { id: 'sound', label: Sound.muted ? '소리 켜기' : '소리 끄기' },
  { id: 'controls', label: `조작 방식: ${Controls.mode === 'touch' ? '터치 (조이스틱)' : '키보드'}` },
  { id: 'fullscreen', label: fullscreenOn() ? '전체 화면 끄기' : '전체 화면' },
  { id: 'developer', label: '개발자 메뉴' },
  { id: 'title', label: dialog.pages || Experiment.isOpen ? '타이틀로 돌아가기' : '저장하고 타이틀로' },
  { id: 'reset', label: '처음부터 다시' },
];

function pickMenu(id) {
  switch (id) {
    case 'developer':
      openDevMenu();
      break;
    case 'resume':
      Menu.close();
      break;
    case 'notebook':
      Menu.close();
      openNotebook();
      notebookFromMenu = true;
      break;
    case 'map':
      Menu.close();
      FullMap.open(floor);
      break;
    case 'minimap':
      minimapOn = !minimapOn;
      Menu.show(menuItems(), '', 3);
      break;
    case 'sound':
      Sound.toggleMute();
      Menu.show(menuItems(), '', 4);
      break;
    case 'controls':
      Controls.toggle();
      Menu.show(menuItems(), Controls.mode === 'touch'
        ? '왼쪽 조이스틱으로 이동.\nF 조사 · Q 상욱 · ☰ 메뉴 · 수첩 · 지도'
        : 'WASD 이동 · F 조사\nQ 상욱 · Tab 수첩 · M 지도 · Esc 메뉴', 5);
      break;
    case 'fullscreen':
      toggleFullscreen().then(ok => {
        if (!Menu.isOpen || Menu.selected.id !== 'fullscreen') return;
        if (ok) Menu.close();
        else Menu.show(menuItems(), '전체 화면을 전환할 수 없어요. 브라우저 설정을 확인해 주세요.', 6);
      });
      break;
    case 'title':
      if (dialog.pages || Experiment.isOpen) {
        Menu.show(
          [{ id: 'title-stay', label: '계속 플레이' }, { id: 'title-nosave', label: '타이틀로 돌아가기' }],
          '대화와 대결 도중에는 저장할 수 없어요.\n마지막 저장 이후의 진행을 잃게 됩니다.',
        );
        break;
      }
      if (!Save.flush()) {
        Menu.show(
          [{ id: 'title-stay', label: '계속 플레이' }, { id: 'title-nosave', label: '저장 없이 타이틀로' }],
          '저장하지 못했습니다. (브라우저 저장 공간이나 권한 문제)\n지금 나가면 마지막 저장 지점부터 이어집니다.',
        );
        break;
      }
      // fallthrough
    case 'title-nosave':
      Menu.close();
      stopStory();
      resetFlags();
      for (const c of CLUES) c.found = false;
      startStory(true);
      break;
    case 'title-stay':
      Menu.show(menuItems());
      break;
    case 'reset':
      Menu.show(
        [{ id: 'reset-no', label: '아니요' }, { id: 'reset-yes', label: '네, 처음부터' }],
        '정말 처음부터 다시 할까?\n찾은 단서가 모두 사라진다.',
      );
      break;
    case 'reset-no':
      Menu.show(menuItems());
      break;
    case 'reset-yes':
      Menu.close();
      resetGame();
      break;
  }
}

// 처음 상태로: 단서 초기화 후 프롤로그(집에서 눈뜨기)부터
function resetGame() {
  for (const c of CLUES) c.found = false;
  restartStory();
}

// Esc: 열려 있는 창을 하나 닫거나, 아무것도 없으면 메뉴를 연다
function handleEscape() {
  if (Notebook.isOpen) {
    Notebook.close();
    if (notebookFromMenu) Menu.open(menuItems());
    notebookFromMenu = false;
  } else if (FullMap.isOpen) {
    FullMap.close();
  } else if (Menu.isOpen) {
    Menu.close();
  } else {
    Menu.open(menuItems());
  }
}

// ── 업데이트 ──
let hintShown = true;
let time = 0;
let creakTimer = 0;
function update(dt) {
  time += dt;
  player.moving = false;

  // 개발자 메뉴는 컷신·대사 중에도 열린다 (story.js 의 devMenuItems / pickDev)
  if (tapped.has('dev') || (DevMenu.isOpen && tapped.has('menu'))) {
    if (DevMenu.isOpen) DevMenu.close();
    else openDevMenu();   // 비밀번호 확인 (story.js)
    tapped.clear();
  }
  if (DevMenu.isOpen) {
    if (tapped.has('up')) DevMenu.move(-1);
    if (tapped.has('down')) DevMenu.move(1);
    if (tapped.has('interact')) {
      tapped.delete('interact');
      pickDev(DevMenu.selected.id);
    }
    player.anim = 0;
    return;
  }
  // 타이틀 메뉴 (story.js 의 titleMenu 가 고른 항목을 기다린다)
  if (TitleMenu.isOpen) {
    if (tapped.has('up')) TitleMenu.move(-1);
    if (tapped.has('down')) TitleMenu.move(1);
    if (tapped.has('interact')) {
      tapped.delete('interact');
      pickTitleMenu(TitleMenu.selected.id);
    } else if (tapped.has('menu')) {
      pickTitleMenu('back');
    }
    tapped.clear();
    player.anim = 0;
    return;
  }

  if (fade.dir) {
    updateFade(dt);
    player.anim = 0;
    target = null;
    return;
  }
  // 대화나 대결 위에 연 메뉴가 입력을 독점한다. 닫은 프레임의 입력도 넘기지 않는다.
  const pausedScene = !!dialog.pages || Experiment.isOpen;
  if (pausedScene && !Menu.isOpen && !Notebook.isOpen && !FullMap.isOpen && !tapped.has('menu')) {
    player.anim = 0;
    target = null;
    if (dialog.pages) updateDialog(dt);
    else Experiment.update(dt);
    return;
  }
  if (!pausedScene && cutscene && Notebook.isOpen) {
    if (tapped.has('menu') || tapped.has('notebook') || tapped.has('interact')) Notebook.close();
    else if (tapped.has('up')) Notebook.move(-1);
    else if (tapped.has('down')) Notebook.move(1);
    return;
  }
  if (!pausedScene && cutscene) {
    player.anim = 0;
    target = null;
    return;
  }

  if (tapped.has('menu')) {
    handleEscape();
    return;
  }

  // 메뉴 / 단서 수첩 / 전체 맵이 열려 있으면 게임은 멈춘다
  if (Menu.isOpen) {
    if (tapped.has('up')) Menu.move(-1);
    if (tapped.has('down')) Menu.move(1);
    if (tapped.has('interact')) {
      tapped.delete('interact'); // 메뉴를 닫은 같은 키 입력으로 조사까지 되지 않게
      pickMenu(Menu.selected.id);
    }
  } else {
    if (tapped.has('mute')) Toast.show(Sound.toggleMute() ? '소리 끔' : '소리 켬');
    if (tapped.has('notebook') && !FullMap.isOpen) {
      if (Notebook.isOpen) handleEscape();
      else openNotebook();
    }
    if (FullMap.isOpen && tapped.has('left')) FullMap.move(-1);
    if (FullMap.isOpen && tapped.has('right')) FullMap.move(1);
    if (tapped.has('map') && !Notebook.isOpen) {
      if (FullMap.isOpen) FullMap.close();
      else FullMap.open(floor);
    }
    if (Notebook.isOpen) {
      if (tapped.has('up')) Notebook.move(-1);
      if (tapped.has('down')) Notebook.move(1);
    }
  }
  if (pausedScene || Menu.isOpen || Notebook.isOpen || FullMap.isOpen || fade.dir || cutscene) {
    player.anim = 0;
    target = null;
    return;
  }
  // 옥상 오락실 게임 중에는 조사·대화 대신 좀비 게임이 입력을 받는다 (zombie.js)
  if (Zombie.active) {
    Zombie.update(dt);
    target = null;
    return;
  }

  if (tapped.has('interact')) {
    tapped.delete('interact');
    examine();
    if (dialog.pages || cutscene) return;
  }
  // Q: 따라다니는 동료에게 묻기 (story.js)
  if (tapped.has('talk') && flags.friendJoined) {
    if (companion.following) {
      if (!clearSight(player.x, player.y - HITBOX.h / 2, companion.x, companion.y - HITBOX.h / 2)) {
        Toast.show('상욱이가 보이는 곳으로 조금 이동한 뒤 다시 물어보자.');
        return;
      }
      runScript('friend');
      return;
    }
    Toast.show(flags.memory ? '상욱이가 없는 기억 속' : '상욱이는 지금 곁에 없다.');
  }

  const dx = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
  const dy = (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0);
  const moving = dx !== 0 || dy !== 0;

  if (moving) {
    // 대각선 이동 중엔 이미 보고 있던 방향을 유지
    const want = [];
    if (dy < 0) want.push('up');
    if (dy > 0) want.push('down');
    if (dx < 0) want.push('left');
    if (dx > 0) want.push('right');
    if (!want.includes(player.dir)) player.dir = want[0];

    const speed = WALK_SPEED * (dev.fastMove ? 2.5 : 1) * dt;
    const norm = dx && dy ? Math.SQRT1_2 : 1;
    moveAxis('x', dx * speed * norm);
    recordStep();
    moveAxis('y', dy * speed * norm);

    if (player.anim === 0) player.anim = FRAME_TIME; // 첫 걸음부터 발을 뗀다
    player.anim += dt * 1.7;

    // 1986년 나무 마루는 걸을 때 삐걱거린다
    const [ftx, fty] = feetTile();
    if (floor.map.kinds[fty] && floor.map.kinds[fty][ftx] === 'oldhall' && (creakTimer -= dt) <= 0) {
      Sound.sfx('creak');
      creakTimer = 0.45 + Math.random() * 0.5;
    }

    if (hintShown) {
      hintShown = false;
      setTimeout(() => hint.classList.add('hide'), 2500);
    }
  } else {
    player.anim = 0;
  }
  player.moving = moving;
  updateCompanion(dt);
  if (typeof storyTick === 'function') storyTick(dt);   // 가만히 서 있을 때 생기는 일 (story.js)

  // 계단이나 현관 같은 출구를 밟으면
  const warp = floor.map.warpAt(...feetTile());
  if (warp) {
    // once: 그 플래그가 켜지면 다시는 실행 안 하는 이벤트 구역
    if (warp.script) {
      if (!warp.once || !flags[warp.once]) runScript(warp.script);
    } else {
      fadeTo(() => setFloor(warp.to.floor, warp.to));
    }
  }

  target = findTarget();
  updateRegion();
}

// ── 그리기 ──
const camera = { x: 0, y: 0 };
let camFocus = null;   // 컷신에서 화면을 한 자리에 고정할 때 (픽셀 좌표). 층을 옮기면 풀린다

// 맵이 화면보다 작으면 가운데, 크면 캐릭터를 따라가되 맵 밖은 안 보이게
function follow(center, mapSize, view) {
  if (mapSize <= view) return Math.round((mapSize - view) / 2);
  // 정수로 맞춘다: 화면 너비가 홀수면 반 픽셀 카메라가 되어 1픽셀 테두리가 빠져 보인다 (소파·인물 가장자리가 잘린 듯)
  return Math.round(Math.max(0, Math.min(mapSize - view, center - view / 2)));
}

function draw() {
  const px = Math.round(player.x), py = Math.round(player.y);
  const mapW = floor.map.w * TILE, mapH = floor.map.h * TILE;
  // 옥상 게임에서 총을 쏘거나 맞으면 화면이 살짝 흔들린다
  const jolt = () => (Zombie.active && Zombie.shake > 0 ? Math.round((Math.random() * 2 - 1) * 2) : 0);
  const camX = camera.x = follow(camFocus ? camFocus.x : px, mapW, VIEW_W) + jolt();
  const camY = camera.y = follow(camFocus ? camFocus.y : py - 12, mapH, VIEW_H) + jolt();

  g.fillStyle = '#000';
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  // 버스 창밖 풍경 (맵 그림의 창문이 뚫려 있어서 뒤에 깔린다)
  // 버스 몸체(양 끝 두 칸 벽 안쪽)에서만: 넓은 화면에서 풍경이 버스 밖으로 삐져나오지 않게
  if (floor.map.scenery !== null) drawScenery(g, 2 * TILE - camX, floor.map.scenery * TILE - camY, mapW - 4 * TILE, 2 * TILE, time);
  if (floor.map.night && floor.map.night.sky) drawStars(camX, camY);
  const upperSchool = floor.map.n >= 2 && floor.map.n <= 4;
  g.drawImage(floor.canvas, -camX, -camY);

  // 계단 입구에서 도착 층을 확인할 수 있다.
  MapText.begin();
  if (SCHOOL_FLOORS.includes(floor.map.n) && !FullMap.isOpen && !Experiment.isOpen && !cutscene && !fade.alpha) {
    const n = floor.map.n;
    // 바닥 화살표와 같은 반투명 흰색에 장면의 조명을 반영한다.
    const paint = ambient === DUSK ? 'rgba(224,192,186,.55)'
      : ambient === EVENING ? 'rgba(166,166,178,.55)'
      : ambient === DUST ? 'rgba(170,155,145,.55)' : 'rgba(255,255,255,.55)';
    function sign(x, label, y=11) {
      const sx = x * TILE - camX, sy = y * TILE - camY;
      if (sx < -16 || sx > VIEW_W+16 || sy < -14 || sy > VIEW_H) return;
      MapText.label(label, sx, sy+6, 32, 12, paint, 'transparent', true);
    }
    for (const x of SIDE_STAIRS) {
      if(n<4) sign(x+2,(n+1)+'층',23);
      if(n>1) sign(x+6,(n-1)+'층',23);
    }
    sign(64, n < 4 ? (n+1) + '층' : '상층');
    if (n > 1) sign(68, (n-1) + '층');
  }

  if (floor.map.n === 1 && flags.leftRoom && !flags.ch2 && !flags.mondayEvening) {
    for (let i=0; i<8; i++) rect(g,60*TILE-camX-8+i,46*TILE-camY+i,16-2*i,1,'#ffe4a1');
  }
  if (floor.map.n === 3 && flags.foundAlbum && !flags.ending) {
    for (let i = 0; i < 6; i++) {
      const x = Math.round((118 + i * .47) * TILE) - camX, y = 11 * TILE - camY + i % 2 * 4;
      rect(g,x,y,4,2,'#513423'); rect(g,x+5,y,2,2,'#513423');
      if (flags.inRoom2) rect(g,x+1,y-3,5,2,'#39271e');
    }
  }
  // 조사 가능한 것 근처면 1픽셀 노란 테두리
  const lit = target && !dialog.pages ? target : null;
  const drawLit = (s, sx, sy) => {
    if (s.prop) g.drawImage(s.src, sx, sy);   // 벽·바닥 장식은 이미 맵에 그려져 있다
    g.drawImage(s.highlight, sx - 1, sy - 1);
  };
  if (lit && !lit.prop) drawLit(lit, lit.ref.x * TILE - camX, lit.ref.y * TILE - camY);

  if (Zombie.active) Zombie.drawGround(g, camX, camY);
  // 사물과 캐릭터를 발밑(y) 기준으로 정렬해 앞뒤를 맞춘다
  const drawables = [];
  const exam = floor.map.n === 'p2' && actors.some(a => a.seated);
  // 기억 속 교실은 쉬는 시간과 시험 중 모두 책상을 학생보다 먼저 그린다.
  function drawExamDesk(x, y) {
    const X = x - camX, Y = y - camY;
    rect(g, X-11, Y-16, 22, 9, '#815532');
    rect(g, X-11, Y-16, 22, 7, '#c99660');
    rect(g, X+3, Y-15, 6, 5, '#f8eed2');
  }
  function seated(frame, x, y) {
    drawExamDesk(x, y);
    drawables.push({ base: y, draw: () => {
      const X = x - camX, Y = y - camY;
      g.drawImage(frame, 0, 0, 16, 15, X-8, Y-15, 16, 15);   // 얼굴이 깨지지 않도록 윗몸 15줄만 원본 크기로 그린다.
      rect(g, X-5, Y-3, 10, 3, '#566273');
      rect(g, X-5, Y-3, 10, 1, '#94a1ab');
    } });
  }
  if (flags.clubRoom && floor.map.n === 3) {
    for (const x of [113,116,119,122]) for (const y of [5,7,11]) {
      const desk = floor.props.find(p=>p.type==='desk');
      if (desk) g.drawImage(desk.canvas,x*TILE-camX,y*TILE-camY-desk.up);
    }
  }
  for (const p of floor.props) {
    if (flags.clubRoom && p.x>=112 && p.x<124 && p.y>=4 && p.y<=13) continue;
    if (exam && p.type === 'desk' && p.y >= 23) continue;
    const sx = p.x * TILE - camX, sy = p.y * TILE - p.up - camY;
    if (sx > VIEW_W || sy > VIEW_H || sx + p.canvas.width < 0 || sy + p.canvas.height < 0) continue;
    const s = lit && lit.prop === p ? lit : null;
    const base = floor.map.n === 'p2' && p.type === 'desk' ? -1 : (p.y + p.h) * TILE;
    drawables.push({ base, draw: () => (s ? drawLit(s, sx, sy) : g.drawImage(p.canvas, sx, sy)) });
  }
  // 컷신에서 걷게 할 땐 scriptAnim (story.js 의 walkActor)
  const walkAnim = player.scriptAnim || (player.moving ? player.anim : 0);
  const frame = walkAnim ? Math.floor(walkAnim / FRAME_TIME) % 4 : 0;
  if (exam && flags.memory === 'suah') seated(playerFrames.up[0], px, py);
  // 버스 창가 자리(BUS_SEAT 13.5, 4.95 = 216, 79px)에서는 다른 승객처럼 좌석에 앉아 오른쪽(진행 방향)을 본다. 윗몸 19줄만, 좌석이 허리를 가린다
  else if (floor.map.n === 'bus' && !player.moving && px === 216 && py === 79) drawables.push({base: py, draw: () => g.drawImage(playerFrames.right[0], 0, 0, 16, 19, px - 8 - camX, py - 27 - camY, 16, 19)});
  else drawables.push({ base: py, draw: () => g.drawImage(playerFrames[player.dir][frame], px - 8 - camX, py - 22 - camY) });
  for (const a of actors) {
    if (a.floor !== floor.map.n) continue;
    const ax = Math.round(a.x), ay = Math.round(a.y);
    const af = a.moving ? Math.floor(a.anim / FRAME_TIME) % 4 : 0;
    if (a.seated) seated(a.frames.up[0], ax, ay);
    else drawables.push({ base: ay, draw: () => g.drawImage(a.frames[a.dir][af], ax - 8 - camX, ay - 22 - camY) });
  }
  if (companion.visible && companion.floor === floor.map.n) {
    const cx = Math.round(companion.x), cy = Math.round(companion.y);
    const cf = companion.moving ? Math.floor(companion.anim / FRAME_TIME) % 4 : 0;
    // 같은 줄이면 플레이어가 앞에 오도록 살짝 뒤로
    drawables.push({ base: cy - 0.5, draw: () => g.drawImage(friendFrames[companion.dir][cf], cx - 8 - camX, cy - 22 - camY) });
  }
  if (Zombie.active) Zombie.addDrawables(drawables, camX, camY);
  drawables.sort((a, b) => a.base - b.base);
  for (const d of drawables) d.draw();
  if (Zombie.active) Zombie.drawFx(g, camX, camY);
  // 어두운 방 (잠긴 교실): 그 방 안에 있지 않으면 까맣게 가린다
  for (const r of floor.map.regions) {
    if (!r.dark || r === currentRegion) continue;
    // 안쪽 벽에 붙은 단서 대신 바깥에서 보이는 빈 벽면을 그린다.
    const left = r.x * TILE - camX, top = r.y * TILE - camY;
    for (let x = r.x; x < r.x + r.w; x++) {
      if (floor.map.kinds[r.y-1][x] === 'faceLower') {
        TILE_ART.faceLower(g, x*TILE - camX, top - TILE);
      }
    }
    const edge = '#978c9c';
    rect(g, left-2, top-TILE, 2, (r.h+1)*TILE, edge);
    rect(g, left+r.w*TILE, top-TILE, 2, (r.h+1)*TILE, edge);
    rect(g, left-2, top+r.h*TILE, r.w*TILE+4, 2, edge);
    for (const [dx, dy, dw, dh, how] of r.dark) {
      const X = dx * TILE - camX, Y = dy * TILE - camY;
      if (how === 'fade') {
        // 문간: 복도 쪽(위)은 옅게, 방 안쪽(아래)으로 갈수록 방과 같은 어둠으로
        const grad = g.createLinearGradient(0, Y, 0, Y + dh * TILE);
        grad.addColorStop(0, 'rgba(3,3,8,0.05)');
        grad.addColorStop(0.6, 'rgba(3,3,8,0.35)');
        grad.addColorStop(1, 'rgba(3,3,8,0.96)');
        g.fillStyle = grad;
      } else {
        g.fillStyle = 'rgba(3,3,8,0.96)';
      }
      g.fillRect(X, Y, dw * TILE, dh * TILE);
    }
  }
  if (floor.map.night) {
    drawNight(camX, camY, px, py);
    if (smoke === floor.map.n) drawSmoke();
    // 엔딩 옥상: 고개를 들면 보이는 혜성 — 밤하늘 띠와 함께 화면 위쪽에 겹쳐 그린다
    if (floor.map.night.comet) {
      const sky = g.createLinearGradient(0, 0, 0, 90);
      sky.addColorStop(0, 'rgba(8,12,34,0.95)');
      sky.addColorStop(1, 'rgba(8,12,34,0)');
      g.fillStyle = sky;
      g.fillRect(0, 0, VIEW_W, 90);
      for (let i = 0; i < 40; i++) rect(g, Math.floor(hash(i, 7, 51) * VIEW_W), Math.floor(hash(7, i, 52) * 60), 1, 1, hash(i, Math.floor(time * 2), 53) < 0.08 ? '#8a8aa0' : '#e8e8ff');
      drawComet(250, 26);
    }
  } else if (ambient) {
    for (const c of ambient) {
      g.fillStyle = c;
      g.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }

  // 위층의 건물 바깥은 노을·저녁 색이 덧씌워지지 않게 한다.
  if (upperSchool && ambient) {
    if (!floor.exterior) {
      const mask = new Path2D();
      floor.map.kinds.forEach((row, y) => row.forEach((kind, x) => {
        if (kind === 'exterior') mask.rect(x*TILE, y*TILE, TILE, TILE);
      }));
      floor.exterior = mask;
    }
    g.save();
    g.translate(-camX, -camY);
    g.fillStyle = '#000';
    g.fill(floor.exterior);
    g.restore();
  }

  // 캐릭터 옆 상호작용 표시 (글자를 또렷하게 하려고 HTML로 띄운다, 위치는 게임 픽셀 단위)
  const showPrompt = lit && !fade.dir && !Experiment.isOpen;
  keyPrompt.classList.toggle('show', !!showPrompt);
  if (showPrompt) {
    keyPrompt.style.setProperty('--x', px + 9 - camX);
    keyPrompt.style.setProperty('--y', py - 16 - camY);
    keyPromptLabel.textContent = lit.ref.prompt || (lit.ref.elevator ? '엘리베이터 타기' : lit.ref.script ? '말 걸기' : '조사하기');
  }

  // 지금 하고 있는 일: 화면을 가리는 게 없을 때만
  const statusOn = !Zombie.active && !cutscene && !posterMode && !Experiment.isOpen && !dialog.pages && !Notebook.isOpen && !Menu.isOpen && !DevMenu.isOpen
    && !FullMap.isOpen && fade.alpha < 0.5 && !titleEl.classList.contains('show');
  Status.show(statusOn);
  if (statusOn) Status.set(statusLines());

  if (Experiment.isOpen) Experiment.draw(g, time);
  else if (FullMap.isOpen) FullMap.draw(g, floor, player, time);
  else if (Zombie.active) Zombie.drawHud(g);
  else if (minimapOn && !cutscene && !dialog.pages && !Notebook.isOpen && !Menu.isOpen && !DevMenu.isOpen && !fade.alpha) drawMinimap(g, floor, player, time);
  if (posterMode && POSTER_SPOTS[poster.spot][4] === 'cover') drawCoverPoster();
  if (railScene) drawRail(railScene);
  MapText.end();

  if (fade.alpha > 0) {
    g.fillStyle = `rgba(0,0,0,${fade.alpha})`;
    g.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (time < glitchUntil) drawGlitch();

  DebugInfo.show(dev.info);
  if (dev.info) {
    const [tx, ty] = feetTile();
    const on = Object.entries(flags).filter(([, v]) => v).map(([k]) => k).join(' ');
    DebugInfo.set(
      `FPS ${Math.round(fps)}  (프레임 ${(1000 / fps).toFixed(1)}ms)\n` +
      `${floor.map.label} [${floor.map.n}]  타일 ${tx},${ty}  ${currentRegion ? currentRegion.name : '-'}\n` +
      `단서 ${CLUES.filter(c => c.found).length}/${CLUES.length}  컷신 ${cutscene ? 'O' : 'X'}\n` +
      `숨은 값: 증거 ${route.evidence} · 소문 ${route.rumor} · 마음 아빠 ${route.heart.dad} 수아 ${route.heart.suah} 재민 ${route.heart.jaemin}\n` +
      `플래그: ${on || '-'}`,
    );
  }
}

// ── 시간대 색감: 밤이 아닌 장소에 덧칠할 색들 (예: 방과 후 노을), null 이면 없음 ──
let ambient = null;
const DUSK = ['rgba(255,120,40,0.22)', 'rgba(60,20,70,0.16)'];
const EVENING = ['rgba(18,26,72,0.4)', 'rgba(255,200,120,0.06)'];   // 저녁 집: 푸른 어둠 + 형광등

// ── 불이 난 층: 연기 + 일렁이는 붉은빛 (smoke = 그 층 이름, 없으면 null) ──
let smoke = null;
function drawSmoke() {
  g.fillStyle = 'rgba(120,112,118,0.24)';
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  g.fillStyle = `rgba(255,70,20,${0.05 + Math.abs(Math.sin(time * 5)) * 0.06})`;
  g.fillRect(0, 0, VIEW_W, VIEW_H);
}

// ── 회상으로 넘어갈 때 지지직 ──
let glitchUntil = 0;
function startGlitch(sec) {
  glitchUntil = time + sec;
  Sound.sfx('static');
}
function drawGlitch() {
  for (let i = 0; i < 16; i++) {
    const y = Math.floor(Math.random() * VIEW_H), h = 1 + Math.floor(Math.random() * 3);
    const c = ['255,255,255', '120,220,255', '255,90,120'][i % 3];
    g.fillStyle = `rgba(${c},${0.08 + Math.random() * 0.3})`;
    g.fillRect(Math.floor(Math.random() * 40) - 20, y, VIEW_W, h);
  }
}

// ── 밤 장면 (1986년 회상) ──
// 화면 전체를 어둡게 덮고, 손전등(플레이어 주변)과 맵의 lights 자리만 둥글게 걷어낸다
const nightLayer = makeCanvas(VIEW_W, VIEW_H);
const ng = nightLayer.getContext('2d');
fit();
const FLASHLIGHT = 62;

function drawNight(camX, camY, px, py) {
  const { dark } = floor.map.night;
  ng.globalCompositeOperation = 'source-over';
  ng.clearRect(0, 0, VIEW_W, VIEW_H);
  ng.fillStyle = `rgba(6,8,24,${dark})`;
  ng.fillRect(0, 0, VIEW_W, VIEW_H);
  ng.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r) => {
    const gr = ng.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(0,0,0,1)');
    gr.addColorStop(0.55, 'rgba(0,0,0,0.85)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    ng.fillStyle = gr;
    ng.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const flicker = Math.sin(time * 13) * 1.2 + Math.sin(time * 31) * 0.8;
  hole(px - camX, py - 10 - camY, FLASHLIGHT + flicker);
  for (const l of floor.map.lights) hole(l.x * TILE - camX, l.y * TILE - camY, l.r);
  g.drawImage(nightLayer, 0, 0);

  // 색 있는 불빛 (암실 안전등, 난로 …)은 위에 한 번 더 물들인다
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const l of floor.map.lights) {
    if (!l.color) continue;
    const x = l.x * TILE - camX, y = l.y * TILE - camY;
    const gr = g.createRadialGradient(x, y, 0, x, y, l.r);
    gr.addColorStop(0, `rgba(${l.color},0.32)`);
    gr.addColorStop(1, `rgba(${l.color},0)`);
    g.fillStyle = gr;
    g.fillRect(x - l.r, y - l.r, l.r * 2, l.r * 2);
  }
  g.restore();
}

// 바깥 장면의 별 (맵 바깥 검은 곳에 깔린다, 카메라보다 천천히 움직인다)
function drawStars(camX, camY) {
  for (let i = 0; i < 90; i++) {
    const sx = Math.floor((hash(i, 1, 21) * 640 - camX * 0.3) % 640 + 640) % 640 - 160;
    const sy = Math.floor((hash(1, i, 22) * 480 - camY * 0.3) % 480 + 480) % 480 - 120;
    const tw = hash(i, Math.floor(time * 2), 23) < 0.06 ? '#8a8aa0' : '#e8e8ff';
    rect(g, sx, sy, 1, 1, tw);
  }
}

// 40년 만에 돌아온 혜성 (하늘에 고정, 꼬리는 천천히 일렁인다)
function drawComet(x, y) {
  for (let i = 0; i < 70; i++) {
    const a = 0.5 * (1 - i / 70);
    const wob = Math.sin(time * 1.5 + i * 0.15) * (i / 70) * 2;
    g.fillStyle = `rgba(170,200,255,${a})`;
    g.fillRect(Math.round(x - i * 1.2), Math.round(y + i * 0.45 + wob), 1 + (i >> 4), 1 + (i >> 5));
  }
  rect(g, Math.round(x) - 1, Math.round(y) - 1, 3, 3, '#ffffff');
  rect(g, Math.round(x) - 2, Math.round(y), 5, 1, 'rgba(255,255,255,0.6)');
}

// ── 루프 ──
let last = performance.now();
// 초당 프레임 (개발자 메뉴 "좌표·플래그 보기"에 표시) — 튀지 않게 부드럽게 평균
let fps = 60;
function loop(now) {
  const real = (now - last) / 1000;
  if (real > 0) fps += (1 / real - fps) * 0.05;
  const dt = Math.min(real, 1 / 30);
  last = now;
  Controls.update(dt);
  Sound.setTrack(musicTrack());   // 장면이 바뀌면 배경음악도 (story.js)
  update(dt);
  tapped.clear();
  draw();
  requestAnimationFrame(loop);
}
// story.js 까지 다 읽은 뒤에 시작 (스크립트 사이에 첫 프레임이 돌면 story.js 쪽 이름을 못 찾는다)
addEventListener('DOMContentLoaded', () => {
  last = performance.now();
  requestAnimationFrame(loop);
});
