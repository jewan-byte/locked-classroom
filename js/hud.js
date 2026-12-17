'use strict';
// ─────────────────────────────────────────────
// hud.js — 미니맵, 전체 맵(M), 단서 수첩(Tab), 새 단서 알림
// ─────────────────────────────────────────────

// ── 지도용 축소 그림: 타일 1칸 = 1px ──

const MINI_COLORS = {
  hall: '#c9c4b6', wood: '#b08a5c', lab: '#d8dde0', carpet: '#8a6d8c',
  stairs: '#a39d8f', stairsDown: '#7a7468', door: '#8a7457', gym: '#d9a868',
  exterior: '#000000', grass: '#5e9c4c', dirt: '#c8a36d', path: '#b8b3a6',
  oldhall: '#8a5a32', roof: '#7d7f86',
};
const MINI_WALL = '#3a3346';

function makeMinimap(map) {
  const c = makeCanvas(map.w, map.h);
  const g = c.getContext('2d');
  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) {
      const k = map.kinds[y][x];
      if (!k) continue;
      g.fillStyle = MINI_COLORS[k] || MINI_WALL;
      g.fillRect(x, y, 1, 1);
    }
  }
  g.fillStyle = 'rgba(40,30,50,0.45)';
  for (const o of map.objects) g.fillRect(o.x, o.y, o.w, o.h);
  g.fillStyle = '#6fa8ff';
  for (const d of map.deco) if (d.elevator) g.fillRect(d.x, d.y, d.w, d.h);
  return c;
}

function drawPlayerDot(g, x, y, time) {
  if (Math.floor(time * 3) % 3 === 2) return; // 깜빡
  rect(g, x - 2, y - 2, 5, 5, '#000');
  rect(g, x - 1, y - 1, 3, 3, '#ff4a4a');
}

// ── 미니맵 (오른쪽 아래) ──

const MINI = { w: 72, h: 54, scale: 2, margin: 6 };

// 어두운 방 (잠긴 창고): 그 안에 있지 않으면 지도에서도 어둡게 (형태만 희미하게)
function hideDarkRooms(g, floor, ox, oy, s) {
  for (const r of floor.map.regions) {
    if (!r.dark || r === currentRegion) continue;
    g.fillStyle = 'rgba(16,14,22,0.96)';
    for (const [x, y, w, h] of r.dark) g.fillRect(ox + x * s, oy + y * s, w * s, h * s);
  }
}

// 픽셀 캔버스 확대와 별개로 브라우저 해상도에서 한글을 표시한다.
const MapText = (() => {
  const layer = document.createElement('div');
  layer.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none;line-height:1.2';
  document.getElementById('screen').after(layer);
  const pool = [];
  let used = 0;
  function begin() { used = 0; }
  function label(text, x, y, width, height, color, bg, stair = false) {
    let el = pool[used++];
    if (!el) {
      el = document.createElement('span');
      el.style.cssText = 'position:absolute;display:grid;place-items:center;white-space:nowrap;transform:translate(-50%,-50%)';
      layer.appendChild(el);
      pool.push(el);
    }
    if (el.textContent !== text) el.textContent = text;
    const size = v => 'calc(var(--s) * ' + v + 'px)';
    Object.assign(el.style, {display:'grid', left:size(x), top:size(y), width:size(width),
      height:size(height), color, background:bg,
      fontFamily:stair ? 'inherit' : 'system-ui,sans-serif', fontWeight:stair ? 'inherit' : '600',
      fontSize:size(stair ? 6.5 : Math.min(height*.68,(width-1)/text.length))});
  }
  function end() {
    for (let i=used; i<pool.length; i++) pool[i].style.display='none';
  }
  return {begin, label, end};
})();

function drawMinimap(g, floor, player, time) {
  // 터치 조작일 땐 오른쪽 아래가 버튼 자리라서 왼쪽 위(장소 이름 아래)로
  const touch = Controls.mode === 'touch';
  const x0 = touch ? MINI.margin : VIEW_W - MINI.w - MINI.margin;
  const y0 = touch ? 32 : VIEW_H - MINI.h - MINI.margin - 12;
  rect(g, x0 - 2, y0 - 2, MINI.w + 4, MINI.h + 4, '#fff');
  rect(g, x0 - 1, y0 - 1, MINI.w + 2, MINI.h + 2, '#000');

  // 캐릭터가 가운데 오도록
  const cx = player.x / TILE, cy = (player.y - 4) / TILE;
  const ox = Math.round(x0 + MINI.w / 2 - cx * MINI.scale);
  const oy = Math.round(y0 + MINI.h / 2 - cy * MINI.scale);
  g.save();
  g.beginPath();
  g.rect(x0, y0, MINI.w, MINI.h);
  g.clip();
  g.drawImage(floor.mini, ox, oy, floor.mini.width * MINI.scale, floor.mini.height * MINI.scale);
  hideDarkRooms(g, floor, ox, oy, MINI.scale);
  const occupied = [];
  const goal = typeof mapMarker === 'function' ? mapMarker() : null;
  if (goal && goal.floor === floor.map.n) {
    const x = Math.round(ox + (goal.x + .5) * MINI.scale);
    const y = Math.round(oy + (goal.y + .5) * MINI.scale);
    if (x >= x0 && x < x0+MINI.w && y >= y0 && y < y0+MINI.h) {
      occupied.push({x,y,w:7});
      rect(g,x-3,y-3,7,7,'#111');
      rect(g,x-2,y-2,5,5,'#ffd84a');
    }
  }
  // 방 중심이 잘린 경우에도 시선 앞에 보이는 부분으로 이름을 옮긴다.
  const [dx,dy] = {up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]}[player.dir] || [0,-1];
  const mx = x0 + MINI.w/2, my = y0 + MINI.h/2;
  const rooms = [];
  function addRoom({name,x,y,w,h}) {
    if (name.includes('복도')) return;
    const ahead = dx ? (cy>=y && cy<y+h && (dx>0 ? x>=cx : x+w<=cx))
                     : (cx>=x && cx<x+w && (dy>0 ? y>=cy : y+h<=cy));
    const left = Math.max(x0,ox+x*MINI.scale), right = Math.min(x0+MINI.w,ox+(x+w)*MINI.scale);
    const top = Math.max(y0,oy+y*MINI.scale), bottom = Math.min(y0+MINI.h,oy+(y+h)*MINI.scale);
    if (right<=left || bottom<=top) return;
    const px = Math.round(ox+(x+w/2)*MINI.scale), py = Math.round(oy+(y+h/2)*MINI.scale);
    if (!ahead && (px<x0 || px>x0+MINI.w || py<y0 || py>y0+MINI.h)) return;
    rooms.push({name,ahead,aligned:cx>=x && cx<x+w,px:ahead?Math.round((left+right)/2):px,py:ahead?Math.round((top+bottom)/2):py});
  }
  for (const room of floor.map.regions) addRoom(room);
  if (SCHOOL_FLOORS.includes(floor.map.n)) addRoom({name:'승강기',x:60,y:14,w:2,h:2});
  rooms.sort((a,b)=>b.ahead-a.ahead || b.aligned-a.aligned || Math.hypot(a.px-mx,a.py-my)-Math.hypot(b.px-mx,b.py-my));
  occupied.push({x:mx,y:my,w:7});
  for (const {name,ahead,aligned,px,py} of rooms) {
    const w = Math.min(MINI.w,name.length*7+3);
    const x = Math.max(x0+w/2,Math.min(x0+MINI.w-w/2,px));
    // 정면의 긴 이름과 양옆 이름은 서로 다른 줄에 표시한다.
    const side = py<my ? -1 : 1;
    const offsets = ahead || aligned ? [side*6,0,-side*6,side*11,-side*11] : [0,-side*6,side*6,-side*11,side*11];
    for (const offset of offsets) {
      const y = Math.max(y0+5,Math.min(y0+MINI.h-5,py+offset));
      if ((y-my)*side<0 || occupied.some(p=>Math.abs(x-p.x)<(w+p.w)/2+1 && Math.abs(y-p.y)<11)) continue;
      occupied.push({x,y,w});
      MapText.label(name,x,y,w,10,'#f4e7ca','#141926');
      break;
    }
  }
  g.restore();

  drawPlayerDot(g, x0 + MINI.w / 2, y0 + MINI.h / 2, time);
  MapText.label(currentRegion?.name || floor.map.label, x0+MINI.w/2, y0+MINI.h+8,
    MINI.w+4,12,'#ffe393','#101824');
}

// ── 전체 맵 (M) ──

const FullMap = (() => {
  const el = document.getElementById('fullmap');
  const title = el.querySelector('.fm-title');
  const labels = el.querySelector('.fm-labels');
  let layout = null, viewed = null;
  const tabs = el.querySelector('.fm-floors');
  function move(dir) {
    if (!layout || !SCHOOL_FLOORS.includes(viewed.map.n)) return;
    open(FLOORS[(viewed.map.n + dir + 3) % 4 + 1]);
  }
  tabs.addEventListener('click', e => {
    const n = Number(e.target.dataset.floor);
    if (layout && !tabs.hidden && SCHOOL_FLOORS.includes(n)) open(FLOORS[n]);
  });

  function layoutFor(map) {
    const fit = Math.max(1, Math.min((VIEW_W - 24) / map.w, (VIEW_H - 44) / map.h));
    const s = fit >= 2 ? Math.floor(fit) : fit;   // 정수 배율이어야 지도 칸 두께가 고르다
    const w = map.w * s, h = map.h * s;
    return { s, x0: (VIEW_W - w) >> 1, y0: 24 + ((VIEW_H - 32 - h) >> 1), w, h };
  }

  function open(floor) {
    viewed = floor;
    tabs.hidden = !SCHOOL_FLOORS.includes(floor.map.n);
    for (const b of tabs.children) b.setAttribute('aria-pressed', String(+b.dataset.floor === floor.map.n));
    layout = layoutFor(floor.map);
    // 목표가 다른 층에 있으면 제목 옆에 층을 알려 준다 (노란 점은 그 층 지도에서만 보인다)
    const goal = typeof mapMarker === 'function' ? mapMarker() : null;
    const away = goal && goal.floor !== floor.map.n && typeof goal.floor === 'number';
    title.textContent = floor.map.label + (away ? `  ·  목표는 ${goal.floor}층` : '');
    labels.textContent = '';
    el.classList.add('open');
    const occupied = [];
    const splits = {
      '교사 휴게실(여)':['교사휴게실','(여)'], '교사 휴게실(남)':['교사휴게실','(남)'],
      '교직원 휴게실(여)':['교직원','휴게실(여)'], '교직원 휴게실(남)':['교직원','휴게실(남)'],
      '학생자치실':['학생','자치실'], '수학교과교실':['수학교과','교실'],
      '다목적교실1':['다목적','교실1'], '다목적교실2':['다목적','교실2'], '무한상상실':['무한','상상실'],
      '제1연구실(교무실)':['제1연구실','(교무실)'], '진로진학상담실':['진로진학','상담실'],
      '포레스트 하모니':['포레스트','하모니'], '포레스트 라운지':['포레스트','라운지'],
      '여교사 휴게실':['여교사','휴게실'], 'Wee 클래스':['Wee','클래스'],
      '학습자료실':['학습','자료실'], '여직원 화장실':['여직원','화장실'],
      '남직원 화장실':['남직원','화장실'], '무한상상교실':['무한상상','교실'],
      '학생 휴게실':['학생','휴게실'], '과학준비실':['과학','준비실'],
      '과학실험실':['과학','실험실'], '진로진학실':['진로','진학실'],
      '제2연구실':['제2','연구실'], '제3연구실':['제3','연구실'],
      '영어교과교실2':['영어교과','교실2']
    };
    for (const r of floor.map.regions) {
      // 1층의 넓은 복도 판정 영역은 방과 겹치므로 실제 통로에만 표기한다.
      if (r.name.includes('복도') && r.h > 4) continue;
      const span = document.createElement('span');
      const lines = splits[r.name] || [r.name];
      const x = layout.x0 + (r.x + r.w / 2) * layout.s;
      const center = (r.y + r.h / 2) * layout.s;
      const cy = layout.y0 + center;
      const size = Math.min(5.6, layout.s * 2.1, (r.w+1.6)*layout.s/Math.max(...lines.map(l=>l.length)));
      const w = Math.max(...lines.map(l=>l.length)) * size + 1;
      const h = lines.length * size * 1.1;
      // 좁은 이웃 방은 같은 행 안에서 위아래로 엇갈려 놓는다.
      const dy = Math.max(0,(r.h*layout.s-h)/2);
      const offsets = r.w <= 4 && dy > 3 ? [-dy,dy,0] : [0,-dy,dy];
      const free = y => !occupied.some(p=>Math.abs(p.x-x)<(p.w+w)/2 && Math.abs(p.y-y)<(p.h+h)/2+.5);
      const y = offsets.map(d=>cy+d).find(free) ?? cy;
      occupied.push({x,y,w,h});
      span.textContent = lines.join('\n');
      span.style.setProperty('--x', x);
      span.style.setProperty('--y', y);
      span.style.cssText += ';white-space:pre;text-align:center;font:600 calc(var(--s) * '+size+'px)/1.1 system-ui,sans-serif';
      labels.appendChild(span);
    }
  }

  function close() {
    layout = null;
    el.classList.remove('open');
  }

  function draw(g, floor, player, time) {
    const showPlayer = floor === viewed;
    floor = viewed;
    const L = layout;
    g.fillStyle = 'rgba(0,0,0,0.9)';
    g.fillRect(0, 0, VIEW_W, VIEW_H);
    rect(g, L.x0 - 2, L.y0 - 2, L.w + 4, L.h + 4, '#fff');
    rect(g, L.x0 - 1, L.y0 - 1, L.w + 2, L.h + 2, '#000');
    g.drawImage(floor.mini, L.x0, L.y0, L.w, L.h);
    hideDarkRooms(g, floor, L.x0, L.y0, L.s);
    const goal = typeof mapMarker === 'function' ? mapMarker() : null;
    if (goal && goal.floor === floor.map.n && Math.floor(time * 3) % 2) {
      const gx = Math.round(L.x0 + (goal.x + 0.5) * L.s), gy = Math.round(L.y0 + (goal.y + 0.5) * L.s);
      rect(g, gx - 3, gy - 3, 7, 7, '#000');
      rect(g, gx - 2, gy - 2, 5, 5, '#ffd84a');
    }
    if (showPlayer) drawPlayerDot(g, Math.round(L.x0 + player.x / TILE * L.s), Math.round(L.y0 + (player.y - 4) / TILE * L.s), time);
  }

  return { open, close, draw, move, get isOpen() { return layout !== null; } };
})();

// ── 단서 수첩 (Tab) ──

const Notebook = (() => {
  const el = document.getElementById('notebook');
  const count = el.querySelector('.nb-count');
  const list = el.querySelector('.nb-list');
  const art = el.querySelector('.nb-art').getContext('2d');
  const name = el.querySelector('.nb-name');
  const place = el.querySelector('.nb-place');
  const text = el.querySelector('.nb-text');
  let clues = [], index = 0, opened = false;

  function render() {
    count.textContent = `${clues.filter(c => c.found).length} / ${clues.length}`;
    list.textContent = '';
    clues.forEach((c, i) => {
      const li = document.createElement('li');
      li.textContent = (i === index ? '▶ ' : '   ') + (c.found ? c.name : '???');
      if (i === index) li.className = 'sel';
      if (!c.found) li.classList.add('unknown');
      li.addEventListener('click', () => {
        index = i;
        render();
      });
      list.appendChild(li);
    });
    el.querySelector('.nb-detail').scrollTop = 0;
    const c = clues[index];
    art.clearRect(0, 0, CLUE_W, CLUE_H);
    if (c.found) {
      art.drawImage(clueImage(c.name), 0, 0);
    } else {
      // 못 찾은 단서: 어두운 칸에 물음표
      rect(art, 0, 0, CLUE_W, CLUE_H, '#141018');
      for (const [x, y, w, h] of [[17, 8, 6, 2], [22, 10, 2, 4], [19, 14, 3, 2], [19, 16, 2, 3], [19, 21, 2, 2]]) {
        rect(art, x, y, w, h, '#4a4458');
      }
    }
    name.textContent = c.found ? c.name : '???';
    place.textContent = c.found ? c.place : '';
    text.textContent = c.found ? c.text.map(t => '* ' + t).join('\n') : '아직 찾지 못한 단서다.';
    const sel = list.children[index];
    if (sel) sel.scrollIntoView({ block: 'nearest' });
  }

  let done = null;
  function review() {
    openNotebook();
    return new Promise(resolve => { done = resolve; });
  }
  function open(all, at = -1) {
    clues = all;
    index = at >= 0 ? at : 0;
    opened = true;
    el.classList.add('open');
    render();
  }

  function close() {
    opened = false;
    el.classList.remove('open');
    if (done) { done(); done = null; }
  }

  function move(d) {
    index = (index + d + clues.length) % clues.length;
    render();
  }

  return { open, close, move, review, get isOpen() { return opened; } };
})();

// ── 목록형 메뉴 (Esc 메뉴, 개발자 메뉴) ──
// items: [{ id, label }] — 고른 항목은 main.js가 처리한다

function createMenu(id) {
  const el = document.getElementById(id);
  const list = el.querySelector('.mn-list');
  const msg = el.querySelector('.mn-msg');
  let items = [], index = 0, opened = false;

  function render() {
    el.classList.toggle('root-menu', id === 'titlemenu' && items.some(it => it.id === 'new'));
    list.textContent = '';
    items.forEach((it, i) => {
      const li = document.createElement('li');
      li.textContent = (i === index ? '▶ ' : '   ') + it.label;
      if (i === index) li.className = 'sel';
      // 스크롤을 시작할 때 항목이 선택되지 않도록 탭이 끝난 뒤 처리한다.
      li.addEventListener('click', e => {
        e.stopPropagation();
        index = i;
        render();
        tapped.add('interact');   // main.js 가 고른 항목을 처리한다
      });
      list.appendChild(li);
    });
    const sel = list.children[index];
    if (sel) sel.scrollIntoView({ block: 'nearest' });
  }

  // 메뉴 내용 바꾸기 (하위 메뉴, 확인 질문 등). at: 처음 고른 칸
  function show(newItems, message = '', at = 0) {
    items = newItems;
    index = at;
    msg.textContent = message;
    msg.style.display = message ? '' : 'none';
    render();
  }

  return {
    open(newItems) {
      opened = true;
      el.classList.add('open');
      show(newItems);
    },
    close() {
      opened = false;
      el.classList.remove('open');
    },
    show,
    move(d) {
      index = (index + d + items.length) % items.length;
      render();
    },
    get selected() { return items[index]; },
    get isOpen() { return opened; },
  };
}

const Menu = createMenu('menu');
const DevMenu = createMenu('devmenu');
const TitleMenu = createMenu('titlemenu');   // 타이틀: 이어하기 · 처음부터 · 장 고르기 · 엔딩 모음 (story.js 의 titleMenu)

// ── 개발자용 디버그 정보 (왼쪽 위) ──
const DebugInfo = (() => {
  const el = document.getElementById('debug');
  return {
    show(on) { el.style.display = on ? 'block' : 'none'; },
    set(text) { el.textContent = text; },
  };
})();

// ── 지금 하고 있는 일 (왼쪽 위) ──
// lines: [{ text, key?, kind? }] — 내용은 story.js 의 statusLines()
const Status = (() => {
  const el = document.getElementById('status');
  let last = '';
  return {
    set(lines) {
      const sig = JSON.stringify(lines);
      if (sig === last) return;
      last = sig;
      el.textContent = '';
      for (const l of lines) {
        const div = document.createElement('div');
        if (l.kind) div.className = l.kind;
        div.textContent = l.text;
        if (l.key) div.append(Object.assign(document.createElement('span'), { className: 'key', textContent: `  [${l.key}]` }));
        el.appendChild(div);
      }
    },
    show(on) { el.classList.toggle('show', on); },
  };
})();

// ── 새 단서 알림 ──

// img: 옆에 같이 보여줄 그림 (단서 일러스트), 없으면 글자만
const Toast = (() => {
  const el = document.getElementById('toast');
  const artEl = el.querySelector('.toast-art');
  const art = artEl.getContext('2d');
  const msgEl = el.querySelector('.toast-msg');
  let timer = 0;
  return {
    show(msg, img = null) {
      msgEl.textContent = msg;
      artEl.style.display = img ? '' : 'none';
      if (img) {
        art.clearRect(0, 0, CLUE_W, CLUE_H);
        art.drawImage(img, 0, 0);
      }
      el.classList.add('show');
      clearTimeout(timer);
      timer = setTimeout(() => el.classList.remove('show'), 2600);
    },
  };
})();
