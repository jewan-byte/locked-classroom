'use strict';
// ─────────────────────────────────────────────
// save.js — 자동 저장 (브라우저 localStorage)
// 컷신·대사·대결·화면 전환이 없을 때(= 스크립트와 스크립트 사이)만 2초마다 저장한다.
// 그래서 불러오면 항상 "자유롭게 걸어 다니던 순간"으로 돌아온다. 타이틀에서 이어하기를 고른다.
// ─────────────────────────────────────────────

// 연도 변경 전 저장과 장 선택 기록의 단서 이름을 현재 수첩과 맞춘다.
function savedClueName(name) {
  if (name === '2026년 달력') return '1996년 달력';
  if (name === '2026년 학교신문') return '1996년 학교신문';
  return name;
}

// 이전 저장본에는 획득 순서가 없어 보유한 단서 중 첫 항목을 연다.
function restoreLastClue(record) {
  lastClue = CLUES.find(c => c.found && c.name === savedClueName(record.lastClue))
    || CLUES.find(c => c.found) || null;
}

// 지도 판 번호. 방 배치가 바뀌면 올린다 (2: 2026-12-14 지후네 반 6반 → 4반, 위쪽 줄 방 용도 변경)
const MAP_VERSION = 3;
function relocateFromOldMap(s) {
  if (s.mapV >= MAP_VERSION || ![1,2,3].includes(s.floor)) return false;
  if ((flags.inRoom && !flags.leftRoom) || (flags.inRoom2 && !flags.leftRoom2)) setFloor(3,ROOM_LAND);
  else if (flags.fridayCheckpoint) setFloor(3,CLASS_SEAT);
  else if (flags.gyogamSeen && !flags.gyogamWon) setFloor(2,{x:76.5,y:17.5,dir:'up'});
  else setFloor(s.floor===1?1:s.floor+1,{x:61,y:18.5,dir:'up'});
  return true;
}

// 가구가 옮겨진 이전 버전의 저장만 보정한다. 같은 방의 가장 가까운 빈칸을 우선한다.
function relocateIfBlocked() {
  if (!blocked(player.x, player.y)) return false;
  const m = floor.map;
  const room = m.regionAt(...feetTile());
  let best = null;
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    if (m.isSolid(x, y) || m.warpAt(x, y) || m.kinds[y][x] === 'door') continue;
    const px = (x + 0.5) * TILE, py = (y + 0.5) * TILE + HITBOX.h / 2;
    const distance = Math.hypot(px - player.x, py - player.y);
    const score = distance + (m.regionAt(x, y) === room ? 0 : (m.w + m.h) * TILE);
    if (!best || score < best.score) best = { x: px, y: py, score };
  }
  if (!best) return false;
  player.x = best.x;
  player.y = best.y;
  updateRegion();
  return true;
}

// 이어하기와 장 선택을 각각 검증해 한 기록의 손상이 다른 기록으로 번지지 않게 한다.
function validStoryRecord(s) {
  const obj = v => v && typeof v === 'object' && !Array.isArray(v);
  if (!obj(s) || !obj(s.flags) || !obj(s.route) || !obj(s.route.heart)) return false;
  const f = s.flags, r = s.route;
  if (!Array.isArray(s.clues) || !s.clues.every(v => typeof v === 'string')) return false;
  if (![r.evidence, r.rumor, r.heart.dad, r.heart.suah, r.heart.jaemin].every(Number.isFinite)) return false;
  if (typeof f.talkedDad !== 'boolean' || typeof f.afterSchool !== 'boolean') return false;
  if (![null, undefined, 'suah', 'gyogam'].includes(f.memory) ||
      ![null, undefined, 'public', 'private', 'dad'].includes(f.finalChoice) ||
      ![undefined, 'gone', ...Object.keys(DAD_SPOTS)].includes(f.dadAt)) return false;
  return [f,r,r.heart].every(part => !Object.hasOwn(part, '__proto__')) &&
    Object.entries(f).every(([key,v]) => {
      if (['memory','finalChoice','dadAt'].includes(key)) return true;
      if (['breakfastSkips','ending','lockPokes','clockLooks','elevatorUses','elevSeq','bread','hoop'].includes(key)) return Number.isInteger(v);
      return typeof v === 'boolean';
    });
}

function validPosition(p) {
  if (!p || !['number','string'].includes(typeof p.floor) || !Object.hasOwn(FLOORS, p.floor)) return false;
  const map = FLOORS[p.floor].map;
  return p.floor === map.n && ['up','down','left','right'].includes(p.dir) &&
    Number.isFinite(p.x) && Number.isFinite(p.y) && p.x >= 0 && p.y >= 0 &&
    p.x < map.w*TILE && p.y <= map.h*TILE;
}

const Save = (() => {
  const KEY = 'locked-classroom.save.v2';   // v2: 이름·연도가 바뀌어 예전 저장과 단서 이름이 맞지 않는다   // 「혜성이 지나갔던 밤에」 저장과 섞이지 않게
  // 개발자 메뉴를 연 뒤에는 따로 저장한다 (시연·테스트가 학생의 이어하기를 덮거나 지우지 않게)
  const slot = () => devUnlocked ? KEY + '.dev' : KEY;
  let last = '';

  const calm = () => !cutscene && !dialog.pages && !Experiment.isOpen && !fade.dir && fade.alpha === 0
    && !titleEl.classList.contains('show');

  function snapshot() {
    return {
      v: 1,
      mapV: MAP_VERSION,
      savedAt: Date.now(),
      flags: { ...flags },
      route: JSON.parse(JSON.stringify(route)),
      lastClue: lastClue?.found ? lastClue.name : null,
      clues: CLUES.filter(c => c.found).map(c => c.name),
      floor: floor.map.n,
      x: player.x, y: player.y, dir: player.dir,
      trail: companion.following ? trail.slice(1, -1) : [],
      companion: {
        visible: companion.visible, following: companion.following, floor: companion.floor,
        x: companion.x, y: companion.y, dir: companion.dir,
      },
    };
  }

  const note = document.getElementById('save-note');
  let noteTimer;
  // 실제 저장 칸은 건드리지 않고 쓰기 가능 여부를 확인한다.
  function canWrite() {
    const probe = KEY + '.probe';
    try {
      localStorage.setItem(probe, '1');
      localStorage.removeItem(probe);
      return true;
    } catch { return false; }
  }
  let saveFailed = !canWrite();
  if (saveFailed) document.getElementById('storage-warning').hidden = false;

  function notify(message, failed = false) {
    note.classList.toggle("failure", failed);
    note.textContent = message;
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => { note.textContent = ''; }, failed ? 4000 : 1250);
  }

  function tick(force = false, silent = false) {
    if (!calm()) return false;
    const s = snapshot();
    const key = slot() + JSON.stringify({ ...s, savedAt: 0 });   // 시각만 다르면 다시 쓰지 않는다 (개발자 칸으로 바뀌면 새로 쓴다)
    if (!force && key === last) return true;
    try {
      localStorage.setItem(slot(), JSON.stringify(s));
      last = key;
      saveFailed = false;
      if (force && !silent) notify(devUnlocked ? '✓ 저장 완료 (개발자 저장)' : '✓ 저장 완료');
      return true;
    } catch (e) {
      if (!saveFailed || (force && !silent)) notify('저장 실패 · 저장 공간과 권한을 확인해 주세요.', true);
      saveFailed = true;
      return false;
    }
  }
  setInterval(tick, 2000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) tick(true, true);
  });
  addEventListener('pagehide', () => tick(false, true));

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(slot()));
      if (s?.v !== 1 || !validStoryRecord(s) || !validPosition(s) || !validPosition(s.companion)) return null;
      if (typeof s.companion.visible !== 'boolean' || typeof s.companion.following !== 'boolean') return null;
      if (s.flags.memory && s.floor !== 'p2') return null;
      return s;
    } catch (e) {
      return null;
    }
  }

  function clear() {
    last = '';
    try { localStorage.removeItem(slot()); } catch (e) { /* 없음 */ }
  }

  // 저장해 둔 순간으로: 플래그·숨은 값·단서·위치, 그리고 그 장면의 색감
  function restore(s) {
    resetFlags();
    Object.assign(flags, s.flags);
    syncDad();
    Object.assign(route, JSON.parse(JSON.stringify(s.route)));
    const names = s.clues.map(savedClueName);
    for (const c of CLUES) c.found = names.includes(c.name);

    restoreLastClue(s);
    ambient = sceneAmbient();
    setFloor(s.floor, { x: s.x / TILE, y: s.y / TILE, dir: s.dir });
    const fromOld = relocateFromOldMap(s);
    const moved = relocateIfBlocked() || fromOld;
    // 상욱이는 저장 당시 자리 그대로, 따라오는 길(trail)만 그 자리에서 다시 시작
    Object.assign(companion, s.companion);
    const bends = Array.isArray(s.trail) && s.trail.length <= 512 ? s.trail : [];
    trail = [{ x: companion.x, y: companion.y }, ...bends, { x: player.x, y: player.y }];
    if (companion.following && (moved || blocked(companion.x, companion.y) ||
        trail.some((pt,i) => !pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y) ||
          pt.x < 0 || pt.x > floor.map.w*TILE || pt.y < 0 || pt.y > floor.map.h*TILE ||
          (i && !pathClear(trail[i-1], pt))))) placeCompanionBehind();
    // 화요일 점심: 교실에 남아 있던 학생들
    if (flags.ch2 && !flags.tueEvening) {
      addActor('student1', 42.8, 8.6, 'up', 3);
      addActor('student2', 48.6, 10.6, 'up', 3);
    }
    // 수요일 점심: 방송실에서 기다리는 가은
    if (flags.toBroadcast && !flags.heardTape) addActor('eunbi', 71.5, 39.8, 'down', 1);
    // 3장: 기억 속이면 그 사람의 모습과 기억 속 인물들, 아니면 교무실의 이수아 선생님
    if (flags.memory) {
      setPlayerLook(MEMORY_LOOK[flags.memory]);
      addMemoryActors();
    } else if (flags.suahClass && !flags.thuEvening) {
      addActor('suah', 76, 8.8, 'down', 2);
    }
    last = moved ? '' : slot() + JSON.stringify({ ...snapshot(), savedAt: 0 });
  }

  // 컷신 도중의 재시작 지점: 지금 상태를 정해 둔 자리(복도 등)에 선 것으로 저장한다
  function checkpoint(at) {
    const s = snapshot();
    s.trail = [];
    Object.assign(s, { floor: at.floor, x: at.x * TILE, y: at.y * TILE, dir: at.dir || 'up' });
    Object.assign(s.companion, { floor: at.floor, x: at.x * TILE, y: (at.y + 1) * TILE, dir: s.dir });
    try {
      localStorage.setItem(slot(), JSON.stringify(s));
      last = '';
      return true;
    } catch (e) {
      return false;
    }
  }

  return {
    load, clear, restore, checkpoint, flush: () => tick(true),
    saveStart: () => tick(true, true),
    warn: message => notify(message, true),
  };
})();

// ─────────────────────────────────────────────
// 진행 기록 — 이어하기 저장과 따로 남는다 (처음부터 다시 해도 지워지지 않는다)
//   endings:  본 엔딩 번호 (1~4), epilogue: 숨은 에필로그를 봤는지
//   chapters: 각 장에 처음 들어선 순간의 플래그·숨은 값·단서 → 타이틀의 '장 고르기'
// 개발자 메뉴를 연 뒤에는 기록하지 않는다 (테스트로 건너뛴 상태가 섞이지 않게)
// ─────────────────────────────────────────────
const Progress = (() => {
  const KEY = 'locked-classroom.progress.v1';
  // secrets: 엔딩과 따로 모으는 숨은 기록 (myths7 = 7대 미신 완성, myth8 = 여덟 번째 미신)
  // drawings: 찾아본 CJW 그림 (그림 파일 경로)
  let data = { endings: [], epilogue: false, chapters: {}, secrets: {}, drawings: [] };
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && typeof d === 'object') {
      data = {
        endings: Array.isArray(d.endings) ? d.endings.filter(n => Number.isInteger(n) && n >= 1 && n <= 4) : [],
        epilogue: d.epilogue === true,
        chapters: Object.fromEntries(Object.entries(d.chapters || {}).filter(([n,c]) =>
          /^[1-4]$/.test(n) && validStoryRecord(c))),
        secrets: Object.fromEntries(['myths7', 'myth8'].filter(k => d.secrets?.[k] === true).map(k => [k, true])),
        drawings: Array.isArray(d.drawings) ? [...new Set(d.drawings.filter(v => typeof v === 'string' && v.startsWith('assets/')))] : [],
      };
    }
  } catch (e) { /* 기록 없음 */ }
  const write = () => {
    try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
    catch (e) { return false; }
  };

  // 장 시작 스크립트 맨 앞에서 부른다
  function chapter(n) {
    if (devUnlocked) return;
    data.chapters[n] = {
      flags: { ...flags },
      route: JSON.parse(JSON.stringify(route)),
      lastClue: lastClue?.found ? lastClue.name : null,
      clues: CLUES.filter(c => c.found).map(c => c.name),
    };
    if (!write()) Save.warn(n + '장 진입 기록을 저장하지 못했습니다. 이 기록은 창을 닫으면 사라질 수 있어요.');
  }

  function ending(n, epilogue) {
    if (devUnlocked) return;
    const previous = { endings: [...data.endings], epilogue: data.epilogue };
    const added = [];
    if (!data.endings.includes(n)) {
      data.endings.push(n);
      added.push('「' + ENDINGS[n].name + '」');
    }
    if (epilogue && !data.epilogue) {
      data.epilogue = true;
      added.push('에필로그 「' + EPILOGUE.name + '」');
    }
    const saved = write();
    if (!saved) Object.assign(data, previous);
    return { added, saved };
  }

  // 숨은 기록 하나를 남긴다. 처음 남겼으면 true
  function secret(key) {
    if (devUnlocked || data.secrets[key]) return false;
    data.secrets[key] = true;
    if (write()) return true;
    delete data.secrets[key];
    return false;
  }

  // CJW 그림 하나를 찾았다. 처음 찾았으면 true
  function drawing(src) {
    if (devUnlocked || data.drawings.includes(src)) return false;
    data.drawings.push(src);
    if (write()) return true;
    data.drawings.pop();
    return false;
  }

  // 장 고르기: 그 장에 들어선 순간의 상태로 되돌린다 (위치·화면은 장 시작 스크립트가 맞춘다)
  function restoreChapter(n) {
    const c = data.chapters[n];
    if (!c) return false;
    resetFlags();
    Object.assign(flags, c.flags);
    syncDad();
    Object.assign(route, JSON.parse(JSON.stringify(c.route)));
    const names = c.clues.map(savedClueName);
    for (const k of CLUES) k.found = names.includes(k.name);
    restoreLastClue(c);
    return true;
  }

  return {
    chapter, ending, restoreChapter, secret,
    hasSecret: key => data.secrets[key] === true,
    drawing,
    hasDrawing: src => data.drawings.includes(src),
    get drawingCount() { return data.drawings.filter(src => DRAWINGS.includes(src)).length; },
    hasChapter: n => !!data.chapters[n],
    seenEnding: n => data.endings.includes(n),
    get epilogue() { return data.epilogue; },
    get count() { return data.endings.length + (data.epilogue ? 1 : 0); },
  };
})();
