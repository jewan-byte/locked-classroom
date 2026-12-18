'use strict';
// ─────────────────────────────────────────────
// zombie.js — 옥상 오락실 게임기 「옥상 좀비 서바이벌」 (이스터 에그)
// 게임을 시작하면 옥상이 그대로 무대가 된다. 무한 생존: 시간이 갈수록 좀비가 많아지고 빨라진다.
// 조작: 이동 WASD/방향키 · 조준 마우스 · 사격 클릭(누르고 있으면 연사) 또는 Space · 재장전 R
//       터치: 왼쪽 조이스틱 이동, 오른쪽 조이스틱 조준(기울이고 있으면 사격), R 버튼 재장전
// 기본 총은 돌격소총: 한 발이 세고 빠른 연사, 25발 탄창. 계속 쏘면 반동으로 탄이 튀고, 끊어 쏘면 정확하다.
// 총 상자를 주우면 잠깐 관통 레이저. 우유를 주우면 하트 회복. 상욱이가 있으면 권총으로 거든다.
// main.js 의 update / draw 가 Zombie.active 일 때 이 파일의 함수를 부른다. 저장·보상은 없다.
// ─────────────────────────────────────────────

const Zombie = (() => {
  const RIFLE = { rate: 9.75, mag: 25, reload: 2.5, dmg: 1, speed: 620 };
  const LASER = { rate: 2.4, dmg: 4, time: 12 };
  const PISTOL = { rate: 1.2, dmg: 2, range: 140, speed: 420 };   // 상욱이
  const MAX_HEARTS = 3;
  const MOVE_SPEED = 104;
  // 연사할수록 탄이 옆으로 튄다 (라디안). 처음 몇 발은 거의 곧게, 그 뒤로는 흩어진다
  const RECOIL = [0, 0.008, -0.012, 0.025, 0.05, 0.075, 0.1, 0.085, 0.05, 0, -0.05, -0.09, -0.12, -0.1];
  const RECOVER = 0.32;   // 이만큼(초) 쉬면 반동이 풀린다

  // 난이도: 처음부터 빠르고 단단하다. 시간이 갈수록 더 많이, 더 빨리, 떼로 온다
  const TYPES = {
    normal:  { hp: 4, speed: 30, r: 5, score: 10 },
    student: { hp: 4, speed: 34, r: 5, score: 10 },
    fast:    { hp: 2, speed: 72, r: 4, score: 15 },
    teacher: { hp: 7, speed: 24, r: 5, score: 25, throws: true },
    tank:    { hp: 24, speed: 18, r: 8, score: 40, scale: 1.5 },
  };

  // ── 그림: 지후·상욱이와 같은 사람 모델(4방향 × 걷기 4프레임, 외곽선)에 좀비 모습을 덧그린다 ──
  const ZSKIN = { skin: '#a7c48e', skinSh: '#7f9e6a', eye: '#e8413a' };
  const VARIANTS = {
    normal: [   // 남학생 교복
      [{ ...PLAYER_PAL, ...ZSKIN, hair: '#2a211c', hairHi: '#45362c', blazer: '#3c4a6e', blazerDk: '#2c3854' }, { hair: 'short' }],
      [{ ...PLAYER_PAL, ...ZSKIN, hair: '#4a3020', hairHi: '#6a4a32', blazer: '#2f3f73', blazerDk: '#222e57' }, { hair: 'spiky', bag: true }],
    ],
    student: [   // 여학생 교복
      [{ ...PLAYER_PAL, ...ZSKIN, hair: '#1e1a1a', hairHi: '#3a3030', skirt: '#2f3f73', skirtDk: '#222e57' }, { hair: 'long', skirt: true }],
      [{ ...PLAYER_PAL, ...ZSKIN, hair: '#5a3424', hairHi: '#7a4a34', skirt: '#2f3f73', skirtDk: '#222e57' }, { hair: 'bob', skirt: true }],
    ],
    fast: [   // 체육복 차림으로 달려온다
      [{ ...PLAYER_PAL, ...ZSKIN, hair: '#1e1612', hairHi: '#3a2a22', blazer: '#c23b3b', blazerDk: '#9a2c2c', shirt: '#f0f0f0', pants: '#c23b3b', pantsDk: '#9a2c2c' }, { hair: 'crop', tie: false }],
    ],
    teacher: [   // 선생님: 안경, 분필
      [{ ...PLAYER_PAL, ...ZSKIN, hair: '#8a8a90', hairHi: '#a8a8ae', blazer: '#6d6f78', blazerDk: '#55575f', tie: '#2a3a6a', pants: '#4a4a52', pantsDk: '#3a3a42' }, { hair: 'balding', glasses: true }],
      [{ ...PLAYER_PAL, ...ZSKIN, hair: '#2a2a2a', hairHi: '#4a4a4a', blazer: '#7a5a46', blazerDk: '#5e4434', tie: '#7a2a2a' }, { hair: 'slick', glasses: true }],
    ],
    tank: [   // 덩치 큰 체육 선생님
      [{ ...PLAYER_PAL, ...ZSKIN, hair: '#1a1a1a', hairHi: '#333', blazer: '#2e4a3a', blazerDk: '#22382c', shirt: '#dadada', pants: '#2e4a3a', pantsDk: '#22382c' }, { hair: 'crop', big: true, beard: true, tie: false }],
    ],
  };

  // 좀비 모습: 앞으로 뻗은 팔, 찢어진 옷, 벌린 입, 얼룩
  function zombieOverlay(g, dir, f, P, o) {
    const bob = f % 2;
    const bx = o.big ? 3 : 4, bw = o.big ? 10 : 8;
    if (dir === 'down') {
      rect(g, bx, 12 + bob, 2, 2, P.skin);
      rect(g, bx + bw - 2, 13 - bob, 2, 2, P.skin);
      rect(g, bx, 13 + bob, 2, 1, P.skinSh);
      rect(g, bx + bw - 2, 14 - bob, 2, 1, P.skinSh);
      rect(g, bx + 2, 15, 2, 1, P.skinSh);              // 찢어진 옷
      rect(g, bx + bw - 3, 11, 1, 2, '#5d7a3a');          // 얼룩
      rect(g, 7, 9, 2, 1, '#3a1a1a');                     // 벌린 입
      if (o.teacher) rect(g, bx + bw - 1, 12 - bob, 1, 2, '#f4f4f4');   // 분필
    } else if (dir === 'left') {
      rect(g, 1, 12 + bob, 6, 2, P.skin);                 // 앞으로 뻗은 팔
      rect(g, 1, 13 + bob, 6, 1, P.skinSh);
      rect(g, 8, 15, 2, 1, P.skinSh);
      rect(g, 5, 9, 1, 1, '#3a1a1a');
      if (o.teacher) rect(g, 0, 12 + bob, 1, 2, '#f4f4f4');
    } else {
      rect(g, 6, 13, 2, 1, P.skinSh);
      rect(g, 9, 15, 1, 2, '#5d7a3a');
    }
  }
  function scaled(src, k) {
    if (k === 1) return src;
    const c = makeCanvas(Math.round(src.width * k), Math.round(src.height * k)), g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(src, 0, 0, c.width, c.height);
    return c;
  }
  function whiteOf(src) {
    const c = makeCanvas(src.width, src.height), g = c.getContext('2d');
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, c.width, c.height);
    return c;
  }
  function zombieFrames([pal, look], type) {
    const o = { ...look, teacher: type === 'teacher' }, k = TYPES[type].scale || 1;
    const frames = {};
    for (const dir of ['down', 'up', 'left']) {
      frames[dir] = [0, 1, 2, 3].map(f => {
        const c = makeCanvas(16, 24), g = c.getContext('2d');
        drawPerson(g, dir, f, pal, look);
        zombieOverlay(g, dir, f, pal, o);
        return scaled(addOutline(c), k);
      });
    }
    frames.right = frames.left.map(src => {
      const c = makeCanvas(src.width, src.height), g = c.getContext('2d');
      g.translate(src.width, 0);
      g.scale(-1, 1);
      g.drawImage(src, 0, 0);
      return c;
    });
    const white = {};
    for (const d of Object.keys(frames)) white[d] = frames[d].map(whiteOf);
    return { frames, white };
  }
  const SPRITES = {};
  for (const t of Object.keys(TYPES)) SPRITES[t] = VARIANTS[t].map(v => zombieFrames(v, t));

  // ── 총 그림 (옆모습, 오른쪽을 본다): 각진 몸통과 윗면 레일, 뼈대 개머리판, 앞으로 휜 탄창, 머즐 브레이크 ──
  const GUN_ART = [
    '..........LLLLLLL.............',
    '.........DMMMMMMMMD....D......',
    'DDDD.....DMMMMMMMMMDDDDDD...DD',
    'DMMMDDDDDMLLLLMMMMMHMHMHMMMMMD',
    'DMMMMMMMMMMMMMMMMMMDDDDDDMMMMD',
    'DDDDDDDD.DDDDDDDDDD.........DD',
    '...........TT.MMM.............',
    '..........TT...MMM............',
    '..........TT....MMM...........',
    '.........DD......DDD..........',
  ];
  const GUN_PIVOT = { x: 12, y: 6 }, GUN_MUZZLE = 18;   // 손잡이(1px 테두리 포함)와 총구까지의 거리
  function gunSprite(pal) {
    const c = makeCanvas(GUN_ART[0].length + 2, GUN_ART.length + 2), g = c.getContext('2d');
    GUN_ART.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (pal[row[x]]) rect(g, x + 1, y + 1, 1, 1, pal[row[x]]); });
    return addOutline(c);
  }
  const GUN = {
    rifle: gunSprite({ D: '#1b1c21', M: '#3f434d', L: '#7d8593', H: '#0e0f12', T: '#9a7048' }),
    laser: gunSprite({ D: '#123a48', M: '#2f8fae', L: '#bff4ff', H: '#0a2a36', T: '#6fe8ff' }),
  };

  // ── 상태 ──
  let active = false, st = null;
  const aim = { mouse: false, sx: 0, sy: 0, down: false, stick: null };   // stick: {ang, fire}

  function fresh() {
    return {
      t: 0, countdown: 3, over: 0, hearts: MAX_HEARTS, invuln: 0, shake: 0,
      score: 0, kills: 0,
      zombies: [], bullets: [], beams: [], pickups: [], parts: [], goo: [],
      spawnIn: 0.6, crateIn: 45,
      mag: RIFLE.mag, reload: 0, cool: 0, burst: 0, sinceShot: 9, flash: 0,
      laser: 0, ang: 0, buddyCool: 0.5,
    };
  }

  // 옥상 바닥 (map.js buildRoof): x 2~37, y 4~15
  const ARENA = { x0: 2, x1: 37, y0: 4, y1: 15 };
  const START = { x: 20 * TILE, y: 11.5 * TILE };
  const ARCADE_FRONT = { x: 11 * TILE, y: 6 * TILE, dir: 'up' };

  function start() {
    active = true;
    st = fresh();
    stage.classList.add('zombie');
    Object.assign(player, { x: START.x, y: START.y, dir: 'up', anim: 0 });
    if (companion.visible && companion.floor === floor.map.n) Object.assign(companion, { x: START.x + 26, y: START.y + 6, dir: 'up' });
    Sound.sfx('select');
  }

  function stop() {
    active = false;
    st = null;
    aim.down = false;
    stage.classList.remove('zombie');
  }

  function quit() {
    stop();
    fadeTo(() => {
      Object.assign(player, ARCADE_FRONT, { anim: 0 });
      if (companion.following) placeCompanionBehind();
    });
  }

  // ── 충돌 ──
  const solidPx = (x, y) => floor.map.isSolid(Math.floor(x / TILE), Math.floor(y / TILE));
  const freeAt = (x, y, r) => !solidPx(x - r, y) && !solidPx(x + r, y) && !solidPx(x - r, y - 4) && !solidPx(x + r, y - 4);

  function moveZombie(z, dx, dy) {
    const r = TYPES[z.type].r;
    if (freeAt(z.x + dx, z.y, r)) z.x += dx;
    if (freeAt(z.x, z.y + dy, r)) z.y += dy;
  }

  // ── 좀비 만들기 ──
  function pickType() {
    const t = st.t;
    const w = [['normal', 5], ['student', 5], ['fast', t > 8 ? 3 + t / 40 : 0], ['teacher', t > 20 ? 2 : 0], ['tank', t > 35 ? 1 + t / 90 : 0]];
    let n = Math.random() * w.reduce((s, [, v]) => s + v, 0);
    for (const [k, v] of w) if ((n -= v) < 0) return k;
    return 'normal';
  }
  let edge = null;
  function edgeTiles() {
    const out = [];
    for (let x = ARENA.x0; x <= ARENA.x1; x++) for (const y of [ARENA.y0, ARENA.y1]) out.push([x, y]);
    for (let y = ARENA.y0 + 1; y < ARENA.y1; y++) for (const x of [ARENA.x0, ARENA.x1]) out.push([x, y]);
    return out.filter(([x, y]) => !floor.map.isSolid(x, y));
  }
  function spawn() {
    if (!edge) edge = edgeTiles();
    for (let i = 0; i < 12; i++) {
      const [tx, ty] = edge[Math.floor(Math.random() * edge.length)];
      const x = (tx + 0.5) * TILE, y = (ty + 0.9) * TILE;
      if (Math.hypot(x - player.x, y - player.y) < 100) continue;
      const type = pickType(), T = TYPES[type];
      st.zombies.push({ type, v: Math.floor(Math.random() * VARIANTS[type].length), x, y, hp: T.hp, t: Math.random(), rise: 0.6, hit: 0, throwIn: 1.5 + Math.random() * 1.5, dir: 'down' });
      return;
    }
  }

  // ── 사격 ──
  const gunAt = () => ({ x: player.x, y: player.y - 9 });
  function fireRifle() {
    const idx = st.burst;
    let off = idx < RECOIL.length ? RECOIL[idx] : (Math.random() - 0.5) * 0.34;
    off += (Math.random() - 0.5) * 0.012 * Math.min(idx, 6);
    if (player.moving) off += (Math.random() - 0.5) * 0.22;   // 뛰면서 쏘면 부정확하다
    const a = st.ang + off, o = gunAt();
    const mx = o.x + Math.cos(a) * GUN_MUZZLE, my = o.y + Math.sin(a) * GUN_MUZZLE;
    st.bullets.push({ x: mx, y: my, px: mx, py: my, vx: Math.cos(a) * RIFLE.speed, vy: Math.sin(a) * RIFLE.speed, life: 0.6, dmg: RIFLE.dmg, kind: 'rifle' });
    st.parts.push({ x: o.x, y: o.y, vx: -Math.sin(a) * 40 + (Math.random() - 0.5) * 20, vy: Math.cos(a) * 40 - 30, t: 0.5, c: '#d9b04a', g: 160 });   // 탄피
    st.mag--;
    st.burst++;
    st.sinceShot = 0;
    st.flash = 0.05;
    st.shake = Math.max(st.shake, 0.06);
    Sound.sfx('shot');
    if (st.mag <= 0) startReload();
  }
  function startReload() {
    if (st.reload > 0 || st.mag === RIFLE.mag || st.laser > 0) return;
    st.reload = RIFLE.reload;
    Sound.sfx('reload');
  }
  function fireLaser() {
    const o = gunAt(), a = st.ang, cx = Math.cos(a), cy = Math.sin(a);
    let len = 0;
    while (len < 400 && !solidPx(o.x + cx * len, o.y + cy * len + 8)) len += 4;
    const x1 = o.x + cx * len, y1 = o.y + cy * len;
    for (const z of st.zombies) {
      if (z.rise > 0.3) continue;
      const zx = z.x, zy = z.y - 8;
      const t = Math.max(0, Math.min(len, (zx - o.x) * cx + (zy - o.y) * cy));
      if (Math.hypot(o.x + cx * t - zx, o.y + cy * t - zy) < TYPES[z.type].r + 5) damage(z, LASER.dmg, cx, cy);
    }
    st.beams.push({ x0: o.x, y0: o.y, x1, y1, t: 0.18 });
    st.flash = 0.06;
    Sound.sfx('laser');
  }

  function damage(z, dmg, kx, ky) {
    z.hp -= dmg;
    z.hit = 0.08;
    const push = z.type === 'tank' ? 1 : 3;
    moveZombie(z, kx * push, ky * push);
    for (let i = 0; i < 3; i++) st.parts.push({ x: z.x, y: z.y - 9, vx: kx * 60 + (Math.random() - 0.5) * 70, vy: ky * 60 + (Math.random() - 0.5) * 70, t: 0.3, c: '#7fbf4a', g: 0 });
    if (z.hp > 0) { Sound.sfx('zhit'); return; }
    // 쓰러짐
    z.dead = true;
    st.kills++;
    st.score += TYPES[z.type].score;
    st.goo.push({ x: z.x, y: z.y - 2, r: z.type === 'tank' ? 7 : 4, t: 6 });
    for (let i = 0; i < 8; i++) st.parts.push({ x: z.x, y: z.y - 8, vx: (Math.random() - 0.5) * 120, vy: (Math.random() - 0.7) * 120, t: 0.5, c: i % 2 ? '#7fbf4a' : '#4f7a3a', g: 220 });
    Sound.sfx('zdie');
    const roll = Math.random();
    if (roll < 0.045) st.pickups.push({ kind: 'milk', x: z.x, y: z.y, t: 8 });
    else if (roll < 0.07 && st.laser <= 0) st.pickups.push({ kind: 'crate', x: z.x, y: z.y, t: 10 });
  }

  function hurtPlayer(fromX, fromY) {
    if (st.invuln > 0 || st.over) return;
    st.hearts--;
    st.invuln = 1.0;
    st.shake = 0.3;
    Sound.sfx('hurt');
    const d = Math.hypot(player.x - fromX, player.y - fromY) || 1;
    moveAxis('x', (player.x - fromX) / d * 14);
    moveAxis('y', (player.y - fromY) / d * 14);
    if (st.hearts <= 0) st.over = 1.4;
  }

  // ── 입력 ──
  const toGame = (cx, cy) => {
    const r = canvas.getBoundingClientRect();
    return [(cx - r.left) / r.width * canvas.width, (cy - r.top) / r.height * canvas.height];
  };
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    [aim.sx, aim.sy] = toGame(e.clientX, e.clientY);
    if (active) aim.mouse = true;
  });
  addEventListener('pointerdown', e => {
    if (!active || e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('button, #menu, #devmenu, #dialog')) return;
    [aim.sx, aim.sy] = toGame(e.clientX, e.clientY);
    aim.mouse = true;
    aim.down = true;
  });
  addEventListener('pointerup', e => { if (e.pointerType === 'mouse') aim.down = false; });
  addEventListener('blur', () => { aim.down = false; });

  // 오른쪽 조준 조이스틱 (터치)
  const aimStick = document.querySelector('#touch .stick.aim');
  if (aimStick) {
    const knob = aimStick.querySelector('i');
    let id = null;
    const move = e => {
      const r = aimStick.getBoundingClientRect(), R = r.width / 2;
      let dx = (e.clientX - r.left - R) / R, dy = (e.clientY - r.top - R) / R;
      const m = Math.hypot(dx, dy);
      if (m > 1) { dx /= m; dy /= m; }
      knob.style.transform = `translate(${dx * R * 0.55}px, ${dy * R * 0.55}px)`;
      aim.stick = m > 0.3 ? { ang: Math.atan2(dy, dx), fire: true } : (aim.stick && { ang: aim.stick.ang, fire: false });
    };
    const release = e => {
      if (e.pointerId !== id) return;
      id = null;
      knob.style.transform = '';
      if (aim.stick) aim.stick.fire = false;
    };
    aimStick.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      if (id !== null) return;
      id = e.pointerId;
      aimStick.setPointerCapture(id);
      move(e);
    });
    aimStick.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); });
    aimStick.addEventListener('pointerup', release);
    aimStick.addEventListener('pointercancel', release);
    aimStick.addEventListener('lostpointercapture', release);
  }

  const DIR_ANG = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
  function faceFromAngle(a) {
    const c = Math.cos(a), s = Math.sin(a);
    return Math.abs(c) > Math.abs(s) ? (c > 0 ? 'right' : 'left') : (s > 0 ? 'down' : 'up');
  }

  // ── 매 프레임 ──
  function update(dt) {
    if (!st) return;
    st.shake = Math.max(0, st.shake - dt);
    st.flash = Math.max(0, st.flash - dt);
    for (const b of st.beams) b.t -= dt;
    st.beams = st.beams.filter(b => b.t > 0);
    updateParts(dt);

    // 게임 오버: 잠깐 멈췄다가 결과
    if (st.over) {
      st.over -= dt;
      player.moving = false;
      player.anim = 0;
      if (st.over <= 0) showResult();
      return;
    }

    // 이동
    const dx = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
    const dy = (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0);
    const moving = (dx || dy) && st.countdown <= 0;
    if (moving) {
      const sp = MOVE_SPEED * dt * (dx && dy ? Math.SQRT1_2 : 1);
      moveAxis('x', dx * sp);
      moveAxis('y', dy * sp);
      if (player.anim === 0) player.anim = FRAME_TIME;
      player.anim += dt * 1.7;
    } else player.anim = 0;
    player.moving = !!moving;

    // 조준
    const o = gunAt();
    if (aim.stick && Controls.mode === 'touch') st.ang = aim.stick.ang;
    else if (aim.mouse) st.ang = Math.atan2(aim.sy + camera.y - o.y, aim.sx + camera.x - o.x);
    else if (moving) st.ang = Math.atan2(dy, dx);
    else if (!st.angSet) st.ang = DIR_ANG[player.dir];
    st.angSet = true;
    player.dir = faceFromAngle(st.ang);

    if (st.countdown > 0) {
      const before = Math.ceil(st.countdown);
      st.countdown -= dt;
      if (Math.ceil(st.countdown) !== before) Sound.sfx(st.countdown > 0 ? 'move' : 'good');
      return;
    }
    st.t += dt;
    st.invuln = Math.max(0, st.invuln - dt);

    // 사격
    const firing = aim.down || keys.has('fire') || (aim.stick && aim.stick.fire && Controls.mode === 'touch');
    st.cool -= dt;
    st.sinceShot += dt;
    if (st.sinceShot > RECOVER) st.burst = 0;
    if (tapped.has('retry')) startReload();
    if (st.reload > 0) {
      st.reload -= dt;
      if (st.reload <= 0) { st.mag = RIFLE.mag; st.burst = 0; Sound.sfx('lock'); }
    }
    if (st.laser > 0) {
      st.laser -= dt;
      if (firing && st.cool <= 0) { fireLaser(); st.cool = 1 / LASER.rate; }
    } else if (firing && st.cool <= 0 && st.reload <= 0 && st.mag > 0) {
      fireRifle();
      st.cool += 1 / RIFLE.rate;
      if (st.cool < 0) st.cool = 0;
    }
    if (st.cool < 0 && !firing) st.cool = 0;

    // 좀비 나오기
    st.spawnIn -= dt;
    const maxAlive = Math.min(60, 10 + st.t / 3);
    if (st.spawnIn <= 0) {
      // 20초부터는 가끔 떼로 몰려온다
      const group = st.t > 20 && Math.random() < 0.25 ? 2 + Math.floor(Math.random() * Math.min(4, st.t / 20)) : 1;
      for (let i = 0; i < group && st.zombies.length < maxAlive; i++) spawn();
      st.spawnIn = Math.max(0.22, 1.25 - st.t * 0.02);
    }
    st.crateIn -= dt;
    if (st.crateIn <= 0) {
      st.crateIn = 50;
      if (!edge) edge = edgeTiles();
      for (let i = 0; i < 20; i++) {
        const x = (ARENA.x0 + 2 + Math.random() * (ARENA.x1 - ARENA.x0 - 4)) * TILE, y = (ARENA.y0 + 2 + Math.random() * (ARENA.y1 - ARENA.y0 - 3)) * TILE;
        if (freeAt(x, y, 4)) { st.pickups.push({ kind: 'crate', x, y, t: 12 }); break; }
      }
    }

    // 좀비 움직임
    const speedMul = 1 + Math.min(1, st.t / 120);
    for (const z of st.zombies) {
      const T = TYPES[z.type];
      z.t += dt;
      z.hit = Math.max(0, z.hit - dt);
      if (z.rise > 0) { z.rise -= dt; continue; }
      let vx = player.x - z.x, vy = player.y - z.y;
      const d = Math.hypot(vx, vy) || 1;
      vx /= d; vy /= d;
      z.dir = faceFromAngle(Math.atan2(vy, vx));
      // 선생님 좀비: 거리를 두고 분필을 던진다
      let go = 1;
      if (T.throws) {
        if (d < 70) go = -0.4; else if (d < 95) go = 0;
        z.throwIn -= dt;
        if (z.throwIn <= 0 && d < 170) {
          z.throwIn = 1.8 + Math.random();
          st.bullets.push({ x: z.x, y: z.y - 10, px: z.x, py: z.y - 10, vx: vx * 150, vy: vy * 150, life: 1.8, dmg: 1, kind: 'chalk' });
        }
      }
      // 서로 겹치지 않게 살짝 밀어낸다
      let sx = 0, sy = 0;
      for (const o2 of st.zombies) {
        if (o2 === z || o2.rise > 0) continue;
        const ex = z.x - o2.x, ey = z.y - o2.y, e = Math.hypot(ex, ey);
        if (e > 0 && e < 10) { sx += ex / e; sy += ey / e; }
      }
      const sp = T.speed * speedMul * dt;
      moveZombie(z, (vx * go + sx * 0.6) * sp, (vy * go + sy * 0.6) * sp);
      if (d < T.r + 6) hurtPlayer(z.x, z.y);
    }

    // 총알
    for (const b of st.bullets) {
      b.px = b.x; b.py = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (solidPx(b.x, b.y + 8)) {
        b.life = 0;
        st.parts.push({ x: b.x, y: b.y, vx: 0, vy: 0, t: 0.12, c: b.kind === 'chalk' ? '#ffffff' : '#ffe08a', g: 0 });
        continue;
      }
      if (b.kind === 'chalk') {
        if (Math.hypot(b.x - player.x, b.y - (player.y - 8)) < 7) { b.life = 0; hurtPlayer(b.x, b.y); }
        continue;
      }
      for (const z of st.zombies) {
        if (z.dead || z.rise > 0.3) continue;
        const r = TYPES[z.type].r + 3;
        if (Math.abs(b.x - z.x) < r && b.y > z.y - (z.type === 'tank' ? 32 : 20) && b.y < z.y) {
          const sp = Math.hypot(b.vx, b.vy);
          damage(z, b.dmg, b.vx / sp, b.vy / sp);
          b.life = 0;
          break;
        }
      }
    }
    st.bullets = st.bullets.filter(b => b.life > 0);
    st.zombies = st.zombies.filter(z => !z.dead);

    // 상욱이: 권총으로 가장 가까운 좀비를 쏜다
    if (companion.visible && companion.floor === floor.map.n) {
      st.buddyCool -= dt;
      let best = null, bd = PISTOL.range;
      for (const z of st.zombies) {
        if (z.rise > 0) continue;
        const d = Math.hypot(z.x - companion.x, z.y - companion.y);
        if (d < bd) { bd = d; best = z; }
      }
      if (best) {
        const a = Math.atan2(best.y - 8 - (companion.y - 9), best.x - companion.x);
        companion.dir = faceFromAngle(a);
        if (st.buddyCool <= 0) {
          st.buddyCool = 1 / PISTOL.rate;
          const x = companion.x, y = companion.y - 9;
          st.bullets.push({ x, y, px: x, py: y, vx: Math.cos(a) * PISTOL.speed, vy: Math.sin(a) * PISTOL.speed, life: 0.5, dmg: PISTOL.dmg, kind: 'pistol' });
          Sound.sfx('pistol');
        }
      }
    }

    // 아이템
    for (const p of st.pickups) {
      p.t -= dt;
      if (Math.hypot(p.x - player.x, p.y - player.y) < 12) {
        p.t = 0;
        if (p.kind === 'milk') {
          st.hearts = Math.min(MAX_HEARTS, st.hearts + 1);
          Toast.show('우유! 하트 +1');
        } else {
          st.laser = LASER.time;
          st.reload = 0;
          Toast.show('관통 레이저! 12초');
        }
        Sound.sfx('pickup');
      }
    }
    st.pickups = st.pickups.filter(p => p.t > 0);
    for (const gpt of st.goo) gpt.t -= dt;
    st.goo = st.goo.filter(gpt => gpt.t > 0);
  }

  function updateParts(dt) {
    for (const p of st.parts) {
      p.t -= dt;
      p.vy += (p.g || 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    st.parts = st.parts.filter(p => p.t > 0);
  }

  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function showResult() {
    const { t, kills, score } = st;
    aim.down = false;
    openDialog([
      `GAME OVER — 버틴 시간 ${clock(t)} · 처치 ${kills}마리 · 점수 ${score}`,
      '한 판 더 할까?',
    ], {
      options: ['다시 하기', '그만하기'],
      index: 0,
      onPick(i) {
        if (i === 0) start();
        else quit();
      },
    });
    st.over = 0;
    st.done = true;
  }

  // ── 그리기 ──
  // 바닥에 깔리는 것 (사물·사람보다 먼저)
  function drawGround(g, camX, camY) {
    for (const gpt of st.goo) {
      const a = Math.min(1, gpt.t / 2) * 0.7;
      g.fillStyle = `rgba(90,140,60,${a})`;
      g.fillRect(Math.round(gpt.x - gpt.r - camX), Math.round(gpt.y - camY), gpt.r * 2, 3);
      g.fillRect(Math.round(gpt.x - gpt.r + 2 - camX), Math.round(gpt.y - 1 - camY), gpt.r * 2 - 4, 5);
    }
    for (const p of st.pickups) {
      if (p.t < 3 && Math.floor(p.t * 8) % 2) continue;   // 사라지기 직전 깜빡
      const x = Math.round(p.x - camX), y = Math.round(p.y - camY), bob = Math.round(Math.sin(time * 5) * 1.5);
      if (p.kind === 'milk') {
        rect(g, x - 3, y - 10 + bob, 6, 8, '#f4f4f0');
        rect(g, x - 3, y - 10 + bob, 6, 2, '#5a8fd8');
        rect(g, x - 2, y - 6 + bob, 4, 2, '#e14a5a');
      } else {
        rect(g, x - 5, y - 9 + bob, 10, 8, '#6b5a3a');
        rect(g, x - 5, y - 9 + bob, 10, 2, '#8a7650');
        rect(g, x - 3, y - 6 + bob, 6, 2, '#6fe8ff');
      }
    }
  }

  // 발밑 기준으로 정렬되는 것들 (좀비, 지후 손의 총)
  function addDrawables(list, camX, camY) {
    for (const z of st.zombies) {
      const S = SPRITES[z.type][z.v], f = Math.floor(z.t * (z.type === 'fast' ? 10 : 6)) % 4;
      const img = (z.hit > 0 ? S.white : S.frames)[z.rise > 0 ? 'down' : z.dir][f];
      const w = img.width, h = img.height;
      list.push({ base: z.y, draw: () => {
        const X = Math.round(z.x - w / 2 - camX), Y = Math.round(z.y - h + 2 - camY);
        if (z.rise > 0) {   // 난간을 넘어 올라오는 중: 위에서부터 조금씩 보인다
          const vis = Math.max(1, Math.round(h * (1 - z.rise / 0.6)));
          g.globalAlpha = 0.85;
          g.drawImage(img, 0, 0, w, vis, X, Y + h - vis, w, vis);
          g.globalAlpha = 1;
          return;
        }
        g.drawImage(img, X, Y);
      } });
    }
    // 지후의 총: 위를 볼 땐 몸 뒤, 아니면 몸 앞
    const front = player.dir !== 'up';
    list.push({ base: player.y + (front ? 0.2 : -0.2), draw: () => drawGun(camX, camY) });
  }

  function drawGun(camX, camY) {
    const o = gunAt(), a = st.ang, left = Math.cos(a) < 0;
    const img = st.laser > 0 ? GUN.laser : GUN.rifle;
    g.save();
    g.translate(Math.round(o.x - camX), Math.round(o.y - camY));
    g.rotate(a);
    if (left) g.scale(1, -1);   // 왼쪽을 겨누면 총이 뒤집히지 않게
    g.drawImage(img, -GUN_PIVOT.x, -GUN_PIVOT.y);
    if (st.flash > 0) {
      const col = st.laser > 0 ? '#bff4ff' : '#ffd36a';
      rect(g, GUN_MUZZLE, -4, 4, 5, col);
      rect(g, GUN_MUZZLE + 4, -3, 2, 3, col);
      rect(g, GUN_MUZZLE, -3, 3, 3, '#ffffff');
    }
    g.restore();
  }

  // 사물·사람 위에 그리는 것 (총알, 레이저, 파편, 조준점)
  function drawFx(g, camX, camY) {
    for (const b of st.bullets) {
      const col = b.kind === 'chalk' ? '#ffffff' : b.kind === 'pistol' ? '#ffe9a8' : '#ffd36a';
      if (b.kind === 'chalk') { rect(g, Math.round(b.x - camX) - 1, Math.round(b.y - camY), 3, 1, col); continue; }
      // 예광탄 꼬리
      g.strokeStyle = col;
      g.lineWidth = 1;
      g.globalAlpha = 0.9;
      g.beginPath();
      g.moveTo(Math.round(b.px - camX) + 0.5, Math.round(b.py - camY) + 0.5);
      g.lineTo(Math.round(b.x - camX) + 0.5, Math.round(b.y - camY) + 0.5);
      g.stroke();
      g.globalAlpha = 1;
      rect(g, Math.round(b.x - camX), Math.round(b.y - camY), 1, 1, '#ffffff');
    }
    for (const bm of st.beams) {
      g.globalAlpha = Math.min(1, bm.t / 0.18);
      g.strokeStyle = '#6fe8ff';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(bm.x0 - camX, bm.y0 - camY);
      g.lineTo(bm.x1 - camX, bm.y1 - camY);
      g.stroke();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 1;
      g.stroke();
      g.globalAlpha = 1;
    }
    for (const p of st.parts) rect(g, Math.round(p.x - camX), Math.round(p.y - camY), 1, 1, p.c);
    // 조준점
    if (!st.over && !st.done) {
      const o = gunAt();
      let x, y;
      if (aim.mouse && !(aim.stick && Controls.mode === 'touch')) { x = Math.round(aim.sx); y = Math.round(aim.sy); }
      else { x = Math.round(o.x + Math.cos(st.ang) * 46 - camX); y = Math.round(o.y + Math.sin(st.ang) * 46 - camY); }
      const spread = st.laser > 0 ? 2 : 2 + Math.min(6, st.burst) + (player.moving ? 3 : 0);
      const col = st.reload > 0 ? '#ff8a6a' : '#ffffff';
      rect(g, x - spread - 3, y, 3, 1, col);
      rect(g, x + spread + 1, y, 3, 1, col);
      rect(g, x, y - spread - 3, 1, 3, col);
      rect(g, x, y + spread + 1, 1, 3, col);
      rect(g, x, y, 1, 1, '#ff4a4a');
    }
  }

  // 화면 고정 글자: 하트, 점수, 탄약
  function drawHud(g) {
    const W = canvas.width;
    for (let i = 0; i < MAX_HEARTS; i++) heart(g, 6 + i * 12, 6, i < st.hearts, st.invuln > 0 && i === st.hearts && Math.floor(time * 10) % 2);
    g.font = WORD_FONT;
    g.textBaseline = 'top';
    shadowText(g, `점수 ${st.score}`, W - 6, 5, 'right', '#ffe066');
    shadowText(g, clock(st.t), W - 6, 15, 'right', '#cfd8e3');
    // 탄약
    const y = VIEW_H - 16;
    if (st.laser > 0) {
      shadowText(g, `레이저 ${Math.ceil(st.laser)}초`, W - 6, y, 'right', '#6fe8ff');
    } else if (st.reload > 0) {
      const p = 1 - st.reload / RIFLE.reload;
      rect(g, W - 56, y + 2, 50, 5, '#2a3448');
      rect(g, W - 56, y + 2, Math.round(50 * p), 5, '#ffb86a');
      shadowText(g, '재장전', W - 60, y, 'right', '#ffb86a');
    } else {
      shadowText(g, `${st.mag} / ${RIFLE.mag}`, W - 6, y, 'right', st.mag <= 5 ? '#ff6a6a' : '#ffffff');
      for (let i = 0; i < st.mag; i++) rect(g, W - 46 - i * 2, y + 1, 1, 6, '#d9b04a');
    }
    if (st.countdown > 0) {
      g.font = '22px Galmuri11, monospace';
      shadowText(g, String(Math.ceil(st.countdown)), W / 2, VIEW_H / 2 - 30, 'center', '#ffffff');
      g.font = WORD_FONT;
      shadowText(g, Controls.mode === 'touch' ? '왼쪽 이동 · 오른쪽 조준(기울이면 사격) · R 재장전' : 'WASD 이동 · 마우스 조준 · 클릭 사격 · R 재장전', W / 2, VIEW_H / 2 - 6, 'center', '#cfd8e3');
      shadowText(g, '옥상 좀비 서바이벌', W / 2, VIEW_H / 2 - 48, 'center', '#7fdc6a');
    }
    if (st.over) {
      g.fillStyle = 'rgba(80,0,0,0.35)';
      g.fillRect(0, 0, W, VIEW_H);
      g.font = '22px Galmuri11, monospace';
      shadowText(g, 'GAME OVER', W / 2, VIEW_H / 2 - 12, 'center', '#ff6a6a');
    }
    if (st.invuln > 1.1) {   // 맞은 순간 붉게
      g.fillStyle = 'rgba(255,40,40,0.18)';
      g.fillRect(0, 0, W, VIEW_H);
    }
  }
  function shadowText(g, s, x, y, align, col) {
    g.textAlign = align;
    g.fillStyle = '#000';
    g.fillText(s, x + 1, y + 1);
    g.fillStyle = col;
    g.fillText(s, x, y);
    g.textAlign = 'left';
  }
  function heart(g, x, y, full, blink) {
    const col = blink ? '#ffffff' : full ? '#e8414f' : '#3a2a34';
    const rows = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];
    rows.forEach((row, r) => { for (let i = 0; i < 7; i++) if (row[i] === '1') rect(g, x + i, y + r, 1, 1, col); });
    if (full && !blink) rect(g, x + 1, y + 1, 1, 1, '#ffb3b8');
  }

  return {
    get active() { return active; },
    get shake() { return st ? st.shake : 0; },
    get state() { return st; },   // 테스트·개발자 확인용
    get sprites() { return { SPRITES, GUN }; },
    start, stop, update, drawGround, addDrawables, drawFx, drawHud,
  };
})();
