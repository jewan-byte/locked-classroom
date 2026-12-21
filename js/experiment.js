'use strict';
// ─────────────────────────────────────────────
// experiment.js — 추리 대결 ("추리 노트" 화면, 「혜성」의 실험 노트를 고쳐 씀)
// 누군가의 '주장'을 [관찰] [단서 제시] [실험] [반박]으로 무너뜨린다.
//   주장의 신뢰도: 맞는 단서·성공한 실험이 깎는다. 0이 되면 [반박]으로 끝낸다.
//   비찬의 정신력: 틀린 단서, 실패한 실험, 성급한 반박이 깎는다. 0이 되면 처음부터 다시 정리한다.
// 주장의 대사·단서 반응은 story.js 의 EXPERIMENTS, 실험 미니게임은 아래 MINIGAMES.
// Experiment.start(data) 는 반박에 성공하면 true 로 끝나는 Promise.
// ─────────────────────────────────────────────

const EX_ACTIONS = ['관찰', '단서 제시', '추리', '반박'];
const MAX_MIND = 8;   // 2026-12-21 품평회 테스트: 너무 어렵다는 의견으로 5 → 8
const rebutTop = (pick, length) => Controls.mode === 'touch'
  ? Math.max(0, Math.min(pick - 1, length - 4))
  : Math.max(0, Math.min(pick - 3, length - 7));
const WORD_FONT = '10px Galmuri9';

// 화면 배치 (게임 픽셀)
const EX = {
  portrait: { x: 10, y: 8, w: 48, h: 60 },
  card: { x: 64, y: 8, w: 248, h: 44 },
  cred: { x: 104, y: 57, w: 208, h: 7 },
  actions: { x: 8, y: 76, w: 76, h: 126 },
  panel: { x: 90, y: 76, w: 222, h: 126 },
  mini: { x: 16, y: 22, w: 288, h: 150 },   // 실험할 땐 위쪽을 다 쓴다
  mindY: 210,
};
const EX_COLORS = {
  bg: '#0e1420', grid: '#151f33', line: '#3d5278', panel: 'rgba(18,27,44,0.92)',
  accent: '#6fd3ff', select: '#20304c', paper: '#efe9dc', paperEdge: '#c9c0aa',
  credOn: '#6fd3ff', credOff: '#24324c', mind: '#ffb86a', mindOff: '#2a3448', warn: '#ff6a6a',
};

// ── 실험 미니게임 ──
// init() → 상태, update(m, dt) → 끝나면 { dmg, pages, solved?, once?, miss? }, draw(g, m, ox, oy, t)
//   miss: 실패한 시도 (정신력이 깎인다)
// 대결에서 힌트로 짚어 준 단서 이름 (최종 반박 목록에 ★ 표시). 대결 상태 st 는 아래 닫힌 범위 안에 있다
let duelSuggest = null;

// 받침에 따라 조사 고르기 (을/를, 이/가 …)
function josa(word, withFinal, without) {
  const ch = word.replace(/[^가-힣]/g, '').slice(-1);
  if (!ch) return without;
  return (ch.charCodeAt(0) - 0xac00) % 28 ? withFinal : without;
}

const MINIGAMES = {
  // 최종 반박: 허진의 변명 네 마디에, 수첩에서 그걸 무너뜨릴 단서를 하나씩 맞춰 낸다
  rebut: (() => {
    const W = 282, H = 142;
    const ROUNDS = [
      { say: '"그 낙서 한 장으로 날 잡겠다고?"', ok: ['쪽지 원본'], why: '뒷면에 "— 허진"이라고 직접 써 놓으셨잖아요.' },
      { say: '"뒷면 글씨가 내 거라는 증거라도 있나?"', ok: ['기념식 방명록'], why: '그저께 이 체육관 방명록에 쓰신 서명과 같은 사람이 쓴 글씨예요.' },
      { say: '"정재민? 폭력으로 찍힌 애 말을 믿어?"', ok: ['기말고사 감독표'], why: '감독 일지에는 결시도 중도 퇴실도 없어요. 정재민 씨는 시험 중이었어요.' },
      { say: '"감히 우리 아버지까지 물고 늘어져?"', ok: ['교감의 자백'], why: '교감 선생님이 인정했어요. 당신 아버지가 거짓 기록을 지시했다고요.' },
    ];
    const list = () => CLUES.filter(c => c.found);

    return {
      init: saved => (saved ? { ...saved, t: 0 } : { round: 0, pick: 0, t: 0, flash: 0 }),
      step: m => m.round,
      answer: m => ({ clue: ROUNDS[m.round].ok[0], text: `「${ROUNDS[m.round].ok[0]}」${josa(ROUNDS[m.round].ok[0], '을', '를')} 들이밀자.` }),

      update(m, dt) {
        m.t += dt;
        m.flash = Math.max(0, m.flash - dt);
        const L = list();
        const d = (tapped.has('down') ? 1 : 0) - (tapped.has('up') ? 1 : 0);
        if (d) {
          m.pick = (m.pick + d + L.length) % L.length;
          Sound.sfx('move');
        }
        if (m.t > 0.3 && tapped.has('interact')) {
          const R = ROUNDS[m.round], c = L[m.pick];
          if (!R.ok.includes(c.name)) {
            return { dmg: 0, miss: true, keep: m, pages: [`「${c.name}」…`, '이걸로는 저 말을 무너뜨릴 수 없다.'] };
          }
          Sound.sfx('good');
          m.flash = 0.5;
          m.last = R.why;
          m.round++;
          m.t = 0;
          if (m.round < ROUNDS.length) return null;
          return {
            dmg: 60, solved: true,
            pages: [
              { who: ME, text: R.why },
              '네 마디의 변명이, 하나씩 무너졌다.',
              { who: ME, text: '쪽지 뒷면의 협박과 거짓 기록이 어떻게 이어지는지 보이시죠?' },
              { who: ME, text: '그리고 정재민 씨는 그걸 바로잡으려다 이 학교에서 쫓겨났어요.' },
              '허진의 웃음이 처음으로 굳었다!',
            ],
          };
        }
        return null;
      },

      draw(g, m, ox, oy, t) {
        rect(g, ox, oy, W, H, '#14182a');
        g.font = WORD_FONT;
        g.textBaseline = 'middle';
        const R = ROUNDS[Math.min(m.round, ROUNDS.length - 1)];
        // 허진의 말 (말풍선)
        rect(g, ox + 6, oy + 6, W - 12, 24, '#efe9dc');
        rect(g, ox + 20, oy + 30, 6, 4, '#efe9dc');
        g.fillStyle = '#2a2a30';
        g.fillText(R.say, ox + 12, oy + 18);
        for (let i = 0; i < ROUNDS.length; i++) rect(g, ox + W - 50 + i * 11, oy + 38, 8, 8, i < m.round ? '#5fdc7a' : '#2a3448');
        // 단서 목록
        const L = list(), top = rebutTop(m.pick, L.length);
        if (Controls.mode !== 'touch') L.slice(top, top + 7).forEach((c, i) => {
          const sel = top + i === m.pick, y = oy + 44 + i * 12;
          if (sel) rect(g, ox + 6, y - 6, 200, 12, '#20304c');
          g.fillStyle = sel ? '#ffe066' : '#8fa6c8';
          g.fillText((sel ? '▸ ' : '  ') + (duelSuggest === c.name ? '★ ' : '') + c.name, ox + 10, y);
        });
        if (m.last) {
          rect(g, ox + 6, oy + H - 20, W - 12, 16, '#203a2c');
          g.fillStyle = '#c8f0d0';
          g.fillText(m.last, ox + 10, oy + H - 12);
        }
      },
    };
  })(),

  // 필체 대조: 쪽지 뒷면의 거친 글씨를 두 사람의 글씨와 한 글자씩 비교한다
  //   세 글자(허 · 진 · 줄표 —) 각각, 어느 쪽 글씨와 같은지 A/D 로 고르고 F
  handwriting: (() => {
    const W = 282, H = 142;
    // 7×7 픽셀 글씨 (1 = 획). 쪽지 = 허진 (비스듬하고 꺾쇠처럼 날카롭다), 수아 = 둥글고 반듯하다
    const G = {
      hyung: {
        rough: ['1100001', '0111001', '0000011', '0110110', '1001010', '0110010', '0000100'],
        suah: ['0100010', '1110010', '0000010', '0100110', '1010010', '0100010', '0000010'],
      },
      seok: {
        rough: ['1111001', '0010001', '0101011', '1000010', '1000000', '0100000', '0011111'],
        suah: ['1110010', '0100010', '1010010', '0000010', '0100000', '0100000', '0111110'],
      },
      dash: {
        rough: ['0000000', '0000000', '0000000', '1111110', '0000011', '0000000', '0000000'],
        suah: ['0000000', '0000000', '0000000', '0111110', '0000000', '0000000', '0000000'],
      },
    };
    const ROUNDS = [
      { key: 'hyung', label: '"허" — ㅎ 꼭지가 길게 누웠다' },
      { key: 'seok', label: '"진" — ㅈ이 X자처럼 엇갈린다' },
      { key: 'dash', label: '"—" — 끝이 갈고리처럼 꺾인다' },
    ];
    const questions = [
      {
        title: '필체가 일치해도 남는 의문은?',
        context: ['앞면은 수아의 답안, 뒷면은 허진의 지시.', '“다음 시간도 똑같이. 안 하면 알지?”'],
        options: ['답안을 쓴 사람은 누구인가', '첫 답안도 강요로 썼는가', '다음 시험을 요구한 사람은 누구인가'],
        answer: 1, hint: '필체로 쓴 사람은 짐작할 수 있어도, 앞면을 쓸 때의 사정까지 알 수 있을까?',
      },
      {
        title: '“처음엔 자발적이었다”를 깨는 근거는?',
        context: ['2교시 국어 시험에서 답을 넘겼다.', '첫 답안을 쓰기 전의 일을 가려내자.'],
        options: ['쉬는 시간에 어머니 가게를 들먹인 말', '쪽지 뒷면의 “다음 시간도”라는 문구', '시험 중 창밖만 바라본 감독'],
        answer: 0, hint: '감독의 태도나 다음 시험 지시보다 앞선 장면이 있다. 사물함 앞에서 허진이 한 말을 떠올리자.',
      },
      {
        title: '두 장면을 잇는 말 “안 하면 알지?”',
        context: ['시험 전엔 가족을 거론하며 한 위협.', '쪽지에는 그 뒤의 결과가 생략돼 있다.'],
        options: ['두 번 모두 같은 말을 했으니 필체도 같다', '가게 얘기가 없어서 쪽지는 단순 부탁이다', '앞서 한 위협을 다시 떠올리게 한 것이다'],
        answer: 2, hint: '같은 말이 같은 필체를 증명하지는 않는다. 수아는 이미 거절하면 어떻게 될지 들었다.',
      },
    ];
    const SAMPLES = ['이수아의 비교용 필기', '허진의 서명 (기념식 방명록)'];
    const sample = m => m.pick ^ (m.round % 2);
    const ROUGH = 1;   // 정답: 허진
    const glyph = (g, rows, x, y, s, c) => rows.forEach((row, r) => {
      for (let i = 0; i < 7; i++) if (row[i] === '1') rect(g, x + i * s, y + r * s, s, s, c);
    });

    return {
      init: saved => (saved ? { ...saved, t: 0 } : { round: 0, pick: 0, t: 0 }),
      step: m => m.round,
      answer: m => {
        const q = questions[m.round - ROUNDS.length];
        return { text: q ? `답은 "${q.options[q.answer]}" 쪽이다.` : '오른쪽 견본을 「허진의 서명 (기념식 방명록)」으로 바꿔 놓고 확인하자.' };
      },

      update(m, dt) {
        m.t += dt;
        const d = (tapped.has('right') || tapped.has('down') ? 1 : 0) - (tapped.has('left') || tapped.has('up') ? 1 : 0);
        const q = questions[m.round - ROUNDS.length];
        const count = q ? q.options.length : 2;
        if (d) {
          m.pick = (m.pick + d + count) % count;
          Sound.sfx('move');
        }
        if (m.t > 0.3 && tapped.has('interact')) {
          if (q ? m.pick !== q.answer : sample(m) !== ROUGH) {
            return { dmg: 0, miss: true, keep: m, pages: [q ? q.hint : '획의 시작과 끝을 다시 대조하자.'] };
          }
          Sound.sfx('good');
          m.round++;
          m.t = 0;
          m.pick = 0;
          if (m.round < ROUNDS.length + questions.length) return null;
          return {
            dmg: 50, solved: true,
            pages: [
              '세 부분 모두, 방명록에 서명한 사람의 글씨다.',
              { who: ME, text: '쪽지 앞면의 답은 선생님 글씨. 뒷면의 "안 하면 알지?"는 허진 글씨예요.' },
              { who: ME, text: '첫 시험 전에도 가게 얘기를 하며 “안 하면 알지?”라고 했죠. 뒷면에 같은 말을 써서 또 겁을 준 거예요.' },
              '주장의 신뢰도가 크게 무너졌다!',
            ],
          };
        }
        return null;
      },

      draw(g, m, ox, oy, t) {
        rect(g, ox, oy, W, H, '#1a1e2a');
        g.font = WORD_FONT;
        g.textBaseline = 'middle';
        const index = m.round - ROUNDS.length;
        if (index >= 0) {
          const q = questions[Math.min(index, questions.length - 1)];
          g.fillStyle = '#ffe066';
          g.fillText('추리 ' + (index + 1) + '/3  ' + q.title, ox + 9, oy + 13, W - 18);
          g.fillStyle = '#d1dcec';
          q.context.forEach((line, i) => g.fillText(line, ox + 9, oy + 34 + i * 15, W - 18));
          q.options.forEach((line, i) => {
            const y = oy + 65 + i * 24;
            rect(g, ox + 6, y, W - 12, 21, m.pick === i ? '#31547a' : '#101725');
            g.fillStyle = m.pick === i ? '#fff1ac' : '#ced6e5';
            g.fillText((m.pick === i ? '▶ ' : '   ') + line, ox + 11, y + 11, W - 22);
          });
          return;
        }
        const R = ROUNDS[Math.min(m.round, ROUNDS.length - 1)];
        g.fillStyle = '#8fa6c8';
        g.fillText(`비교 ${Math.min(m.round + 1, 3)} / 3   ${R.label}`, ox + 8, oy + 10);
        // 왼쪽: 쪽지 뒷면 (확대경)
        rect(g, ox + 10, oy + 22, 110, 84, '#f4f0e0');
        g.fillStyle = '#7a6a5a';
        g.fillText('쪽지 뒷면', ox + 14, oy + 30);
        glyph(g, G[R.key].rough, ox + 37, oy + 42, 8, '#8a2a2a');
        ring(g, ox + 65, oy + 70, 36, '#c8a03a');
        // 오른쪽: 고른 견본
        const sx = ox + 160;
        rect(g, sx, oy + 22, 110, 84, '#f4f0e0');
        g.fillStyle = '#7a6a5a';
        g.fillText(sample(m) ? '방명록 서명' : '수아의 필기', sx + 4, oy + 30);
        glyph(g, sample(m) ? G[R.key].rough : G[R.key].suah, sx + 27, oy + 42, 8, sample(m) ? '#2a2a2a' : '#2a2a6a');
        // 가운데 화살표
        g.fillStyle = '#ffe066';
        g.fillText('◀ ▶', ox + 128, oy + 64);
        // 지난 판정
        for (let i = 0; i < 3; i++) rect(g, ox + 230 + i * 12, oy + 6, 8, 8, i < m.round ? '#5fdc7a' : '#2a3448');
        rect(g, ox + 4, oy + H - 24, W - 8, 20, '#0e1420');
        g.fillStyle = '#e8eef8';
        g.fillText(`견본: ${SAMPLES[sample(m)]}`, ox + 10, oy + H - 14);
      },
    };
  })(),

  // 감독표 대조: "12월 17일 10시 55분, 2층 복도"라는 기록이 시험 시간표의 어느 칸에 들어가는지 찾고,
  //   그 시각 정재민과 권도윤이 어디 있었는지 따진다
  timetable: (() => {
    const W = 282, H = 142;
    const DAYS = ['12.16 (월)', '12.17 (화)', '12.18 (수)', '12.19 (목)'];
    const PERIODS = [
      { label: '1교시 8:50~9:40', subj: ['국사', '영어', '과학', '사회'] },
      { label: '2교시 9:50~10:40', subj: ['수학', '국어', '한문', '영어'] },
      { label: '3교시 10:50~11:40', subj: ['과학', '수학', '국어', '기술'] },
      { label: '쉬는 시간 11:40~', subj: ['', '', '', ''] },
    ];
    const TARGET = { day: 1, period: 2 };
    const QUIZ = { q: '12월 17일 10시 55분. 정재민은 어디 있었을까?', options: ['2층 복도', '2학년 4반 시험장', '보건실'], answer: 1 };

    return {
      init: saved => saved || { day: 0, period: 0, phase: 'grid', pick: 0, t: 0 },
      step: m => m.phase,
      answer: m => ({ text: m.phase === 'grid'
        ? '12.17 (화) 줄에서 3교시(10:50~11:40) 칸이다. 그 칸의 과목은 수학.'
        : '답은 "2학년 4반 시험장"이다. 3교시 수학 시험 중이었으니까.' }),

      update(m, dt) {
        m.t += dt;
        if (m.phase === 'grid') {
          const dx = (tapped.has('right') ? 1 : 0) - (tapped.has('left') ? 1 : 0);
          const dy = (tapped.has('down') ? 1 : 0) - (tapped.has('up') ? 1 : 0);
          if (dx || dy) {
            m.day = (m.day + dx + 4) % 4;
            m.period = (m.period + dy + 4) % 4;
            Sound.sfx('move');
          }
          if (m.t > 0.3 && tapped.has('interact')) {
            if (m.day === TARGET.day && m.period === TARGET.period) {
              Sound.sfx('good');
              m.phase = 'quiz';
              m.t = 0;
              return null;
            }
            return { dmg: 0, miss: true, keep: { ...m, t: 0 }, pages: ['…그 칸이 아니다.', '기록의 시각은 12월 17일 10시 55분. 날짜와 시각을 다시 맞춰 보자.'] };
          }
          return null;
        }
        const d = (tapped.has('down') || tapped.has('right') ? 1 : 0) - (tapped.has('up') || tapped.has('left') ? 1 : 0);
        if (d) {
          m.pick = (m.pick + d + QUIZ.options.length) % QUIZ.options.length;
          Sound.sfx('move');
        }
        if (m.t > 0.3 && tapped.has('interact')) {
          if (m.pick === QUIZ.answer) {
            return {
              dmg: 50, solved: true,
              pages: [
                '12월 17일, 3교시 수학. 10시 50분부터 11시 40분까지.',
                '감독: 담임 권도윤. 장소: 2학년 4반. 응시: 36명 전원.',
                { who: ME, text: '10시 55분이면 시험 시작 5분 뒤예요. 정재민 씨는 교실에서 시험을 보고 있었어요.' },
                { who: ME, text: '그리고 교감 선생님은… 그 교실 감독석에 계셨어요. 응시 기록에도 중도 퇴실은 없어요.' },
                '기록의 신뢰도가 크게 무너졌다!',
              ],
            };
          }
          return { dmg: 0, miss: true, keep: { ...m, t: 0 }, pages: ['…그럴 수 없다. 3교시는 시험 중이었다.'] };
        }
        return null;
      },

      draw(g, m, ox, oy, t) {
        rect(g, ox, oy, W, H, '#efe8d6');
        g.font = WORD_FONT;
        g.textBaseline = 'middle';
        g.fillStyle = '#5a4a3a';
        g.fillText('1996 2학기 기말고사 · 2학년 4반 · 감독 권도윤', ox + 6, oy + 8);
        const X0 = ox + 74, Y0 = oy + 18, CW = 50, CH = 20;
        DAYS.forEach((d, i) => {
          g.fillStyle = '#5a4a3a';
          g.fillText(d, X0 + i * CW + 4, Y0 + 6);
        });
        PERIODS.forEach((p, r) => {
          const y = Y0 + 14 + r * CH;
          g.fillStyle = '#5a4a3a';
          g.fillText(p.label.slice(0, p.label.lastIndexOf(' ')), ox + 6, y + 6);
          g.fillStyle = '#8a7a6a';
          g.fillText(p.label.slice(p.label.lastIndexOf(' ') + 1), ox + 6, y + 15);
          p.subj.forEach((s, c) => {
            const x = X0 + c * CW, sel = m.phase === 'grid' && m.day === c && m.period === r;
            const hit = m.phase === 'quiz' && c === TARGET.day && r === TARGET.period;
            rect(g, x, y, CW - 2, CH - 2, hit ? '#ffe066' : sel ? '#cfe3f2' : '#f8f4ea');
            rect(g, x, y + CH - 3, CW - 2, 1, '#c8c0aa');
            g.fillStyle = '#2a2a30';
            g.fillText(s || '—', x + 6, y + 9);
          });
        });
        rect(g, ox + 4, oy + H - 22, W - 8, 20, '#0e1420');
        g.fillStyle = '#e8eef8';
        if (m.phase === 'quiz') {
          g.fillText(QUIZ.q, ox + 8, oy + H - 17);
          QUIZ.options.forEach((o, i) => {
            g.fillStyle = i === m.pick ? '#ffe066' : '#8fa6c8';
            g.fillText((i === m.pick ? '▸ ' : '  ') + o, ox + 8 + i * 90, oy + H - 7);
          });
        } else {
          g.fillText('기록: "12.17 10:55, 2층 복도, 정재민 폭행" — 어느 칸?', ox + 8, oy + H - 12);
        }
      },
    };
  })(),

  // 사연 해독: 1996년 정재민의 사연 여섯 문장에서 글자를 뽑아 숨은 말을 찾는다
  //   읽는 방법(A/D) × 순서(W/S)를 바꾸면 뽑힌 글자가 바로 보인다. F로 확정.
  acrostic: (() => {
    const W = 282, H = 142;
    const LINES = [
      '앨리스처럼 이상한 나라에 떨어진 기분이야.',
      '범인 찾기가 내 취미였던 거, 다들 알지?',
      '내가 이 학교를 떠나는 날은 금요일이야.',
      '얼마 안 됐지만 정말 즐거웠어.',
      '굴러다니던 추리소설은 동아리방에 두고 갈게.',
      '뒤돌아보지 말라는데, 자꾸 돌아보게 되네.',
    ];
    const letters = s => [...s].map((ch, i) => ({ ch, i })).filter(o => /[가-힣]/.test(o.ch));
    const RULES = [
      { label: '문장 첫 글자', pick: s => letters(s)[0].i },
      { label: '문장 두 번째 글자', pick: s => letters(s)[1].i },
      { label: '문장 마지막 글자', pick: s => letters(s).at(-1).i },
    ];
    const ORDERS = ['위에서 아래로', '아래에서 위로'];
    const ANSWER = { rule: 0, order: 0 };
    const word = m => {
      const picked = LINES.map(s => s[RULES[m.rule].pick(s)]);
      return (m.order ? picked.reverse() : picked).join('');
    };

    return {
      init: () => ({ rule: 1, order: 1, t: 0 }),
      step: () => 0,
      answer: () => ({ text: '읽는 법은 「문장 첫 글자」, 순서는 「위에서 아래로」로 맞춰 보자.' }),

      update(m, dt) {
        m.t += dt;
        const dr = (tapped.has('right') ? 1 : 0) - (tapped.has('left') ? 1 : 0);
        const dO = (tapped.has('down') ? 1 : 0) - (tapped.has('up') ? 1 : 0);
        if (dr) {
          m.rule = (m.rule + dr + RULES.length) % RULES.length;
          Sound.sfx('move');
        }
        if (dO) {
          m.order = (m.order + dO + ORDERS.length) % ORDERS.length;
          Sound.sfx('move');
        }
        if (m.t > 0.3 && tapped.has('interact')) {
          if (m.rule === ANSWER.rule && m.order === ANSWER.order) {
            return {
              dmg: 50, solved: true,
              pages: [
                '여섯 문장의 첫 글자를 위에서부터 이었다.',
                '앨. 범. 내. 얼. 굴. 뒤.',
                { who: ME, text: '"앨범 내 얼굴 뒤."' },
                { who: ME, text: '그냥 작별 인사가 아니었어. 정재민 씨는 아빠한테 길을 알려 준 거야.' },
                '사연의 신뢰도가 크게 무너졌다!',
              ],
            };
          }
          return { dmg: 0, miss: true, pages: [`"${word(m)}"…`, '아무 뜻도 없다. 다른 방법으로 읽어 보자.'] };
        }
        return null;
      },

      draw(g, m, ox, oy, t) {
        rect(g, ox, oy, W, H, '#f4efe2');
        for (let y = oy + 24; y < oy + H; y += 13) rect(g, ox + 4, y + 9, W - 8, 1, '#d8d0bc');
        rect(g, ox + 14, oy, 1, H, '#e0a0a0');
        g.font = WORD_FONT;
        g.textBaseline = 'middle';
        g.fillStyle = '#7a6a5a';
        g.fillText('1996. 12. 18 점심 방송 — 2학년 4반 J의 사연', ox + 20, oy + 10);
        LINES.forEach((s, li) => {
          const y = oy + 30 + li * 13, at = RULES[m.rule].pick(s);
          let x = ox + 20;
          [...s].forEach((ch, i) => {
            const w = g.measureText(ch).width;
            if (i === at) rect(g, Math.round(x) - 1, y - 6, Math.ceil(w) + 2, 12, '#ffe066');
            g.fillStyle = i === at ? '#b8323f' : '#2a2a30';
            g.fillText(ch, x, y);
            x += w;
          });
        });
        // 뽑힌 글자 + 읽는 방법
        rect(g, ox + 4, oy + H - 30, W - 8, 26, '#0e1420');
        g.fillStyle = '#8fa6c8';
        g.fillText(`◂ ${RULES[m.rule].label} ▸   ▴ ${ORDERS[m.order]} ▾`, ox + 10, oy + H - 23);
        g.fillStyle = '#ffe066';
        g.fillText(`→ "${[...word(m)].join(' ')}"`, ox + 10, oy + H - 10);
        if (Math.floor(t * 2) % 2) rect(g, ox + W - 14, oy + H - 14, 4, 4, '#ffe066');
      },
    };
  })(),

  // 연소 실험: 열원을 놓고 불을 붙여서, 벽에 남은 V자 그을음과 겹치는 자리를 찾는다
  combustion: (() => {
    const W = 282, H = 142, FLOOR = 128;
    const TABLE = { x0: 34, x1: 104, top: 92 };
    const OUTLET = { x: 194, y: 112 };
    const APEX = { x: 198, y: 124 };            // 실제 발화점 (콘센트 앞 바닥)
    const SLOPE = 0.45;                         // V자가 벌어지는 정도 (tan 24°)
    const KEEP = 66;                            // 이 높이(y)보다 아래는 닦여서 안 보인다
    const BURN_TIME = 1.6;
    const SUCCESS_DIST = 12;

    const heightAt = (x, raised) => (raised && x >= TABLE.x0 && x <= TABLE.x1 ? TABLE.top - 2 : FLOOR - 2);

    function sootRows(g, ox, oy, sx, sy, top, alpha) {
      for (let y = Math.floor(sy); y >= top; y--) {
        const half = 3 + (sy - y) * SLOPE;
        const n = hash(Math.floor(sx), y, 3);
        g.fillStyle = `rgba(30,20,20,${alpha * (0.7 + n * 0.3)})`;
        g.fillRect(Math.round(ox + sx - half), oy + y, Math.round(half * 2), 1);
      }
    }

    function judge(m) {
      if (m.ok) {
        return {
          dmg: 50, solved: true,
          pages: [
            '불길이 번지며 벽에 V자를 그린다…',
            `남아 있던 그을음과 정확히 겹친다! 일치율 ${m.match}%`,
            { who: ME, text: '꼭짓점은 작업대 위가 아니야. 바닥… 콘센트 바로 앞이야.' },
            '주장의 신뢰도가 크게 흔들렸다!',
          ],
        };
      }
      if (m.sy < FLOOR - 10) {
        // 작업대(램프 자리): 처음 한 번은 "램프 자리가 아니다"는 걸 알게 되는 성과
        return {
          dmg: 10, once: 'table', miss: m.tableTried,
          pages: [
            '알코올램프가 있던 작업대 위에서 불을 붙였다.',
            `그을음이 훨씬 높은 데서부터 퍼진다. 일치율 ${m.match}%`,
            m.tableTried ? '역시 램프 자리는 아니다. …같은 걸 또 해 버렸다.' : '…램프 자리에서는 이런 모양이 나오지 않는다.',
          ],
        };
      }
      const hint = m.x < APEX.x ? '선을 아래로 이어 보면… 꼭짓점은 조금 더 오른쪽이다.' : '선을 아래로 이어 보면… 꼭짓점은 조금 더 왼쪽이다.';
      return { dmg: 0, miss: true, pages: [`남은 자국과 어긋난다. 일치율 ${m.match}%`, hint] };
    }

    return {
      init: () => ({ x: 140, raised: false, phase: 'aim', t: 0 }),

      update(m, dt) {
        if (m.phase === 'aim') {
          const dx = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
          m.x = Math.max(8, Math.min(W - 8, m.x + dx * 90 * dt));
          if (tapped.has('up') && m.x >= TABLE.x0 && m.x <= TABLE.x1) m.raised = true;
          if (tapped.has('down')) m.raised = false;
          if (m.x < TABLE.x0 || m.x > TABLE.x1) m.raised = false;
          if (tapped.has('interact')) {
            m.phase = 'burn';
            m.t = 0;
            m.sy = heightAt(m.x, m.raised);
            Sound.sfx('fire');
          }
          return null;
        }
        m.t += dt;
        if (m.phase === 'burn' && m.t >= BURN_TIME) {
          m.phase = 'show';
          m.t = 0;
          const dist = Math.hypot(m.x - APEX.x, m.sy - APEX.y);
          m.match = Math.max(2, Math.min(99, Math.round(100 - dist * 0.75)));
          m.ok = dist <= SUCCESS_DIST;
          Sound.sfx(m.ok ? 'good' : 'bad');
        }
        if (m.phase === 'show' && m.t >= 1.4) return judge(m);
        return null;
      },

      draw(g, m, ox, oy, t) {
        // 과학준비실 벽 (옆에서 본 모습)
        rect(g, ox, oy, W, FLOOR, '#c9cfd3');
        for (let x = 0; x < W; x += 24) rect(g, ox + x, oy, 1, FLOOR, '#b6bdc2');
        for (let y = 20; y < FLOOR; y += 24) rect(g, ox, oy + y, W, 1, '#b6bdc2');
        rect(g, ox, oy + FLOOR, W, H - FLOOR, '#7a6a58');
        rect(g, ox, oy + FLOOR, W, 1, '#5a4c3e');
        // 선반, 시계
        rect(g, ox + 236, oy + 26, 38, 3, '#8a7457');
        for (let i = 0; i < 5; i++) rect(g, ox + 240 + i * 7, oy + 15 + (i % 2) * 3, 4, 11 - (i % 2) * 3, ['#8fd3c9', '#e4a2c0', '#a4adb5'][i % 3]);
        ring(g, ox + 40, oy + 26, 7, '#3a3a44');
        rect(g, ox + 40, oy + 21, 1, 5, '#1a1a1a');

        // 남아 있는 그을음 (위쪽만 — 아래는 닦여서 안 보인다)
        const keepTop = 8;
        for (let y = keepTop; y < KEEP; y++) {
          const half = 3 + (APEX.y - y) * SLOPE;
          const fade = 1 - (y - keepTop) / (KEEP - keepTop) * 0.6;
          for (const side of [-1, 1]) {
            const ex = Math.round(ox + APEX.x + side * half);
            if (hash(ex, y, 9) < 0.85) rect(g, side < 0 ? ex : ex - 2, oy + y, 2, 1, `rgba(40,28,28,${0.55 * fade})`);
          }
          if (y % 2 === 0) {
            g.fillStyle = `rgba(40,28,28,${0.08 * fade})`;
            g.fillRect(Math.round(ox + APEX.x - half), oy + y, Math.round(half * 2), 1);
          }
        }
        // 닦아낸 자국
        for (let i = 0; i < 6; i++) rect(g, ox + 150 + i * 16, oy + KEEP + 4 + (i % 3) * 9, 10, 1, '#d6dbde');

        // 콘센트
        rect(g, ox + OUTLET.x, oy + OUTLET.y, 8, 8, '#e8e4da');
        rect(g, ox + OUTLET.x, oy + OUTLET.y, 8, 1, '#b8b4aa');
        rect(g, ox + OUTLET.x + 2, oy + OUTLET.y + 3, 1, 2, '#3a3a3a');
        rect(g, ox + OUTLET.x + 5, oy + OUTLET.y + 3, 1, 2, '#3a3a3a');

        // 작업대 + 알코올램프
        rect(g, ox + TABLE.x0, oy + TABLE.top, TABLE.x1 - TABLE.x0, 4, '#8f6236');
        rect(g, ox + TABLE.x0, oy + TABLE.top, TABLE.x1 - TABLE.x0, 1, '#b98a55');
        rect(g, ox + TABLE.x0 + 3, oy + TABLE.top + 4, 3, FLOOR - TABLE.top - 4, '#6a4a2a');
        rect(g, ox + TABLE.x1 - 6, oy + TABLE.top + 4, 3, FLOOR - TABLE.top - 4, '#6a4a2a');
        rect(g, ox + 62, oy + TABLE.top - 7, 8, 7, '#bfe3ef');
        rect(g, ox + 62, oy + TABLE.top - 3, 8, 3, '#7fb8d8');
        rect(g, ox + 65, oy + TABLE.top - 9, 2, 2, '#8a8f98');

        // 내가 만든 그을음
        if (m.phase !== 'aim') {
          const p = m.phase === 'burn' ? Math.min(1, m.t / BURN_TIME) : 1;
          const top = Math.max(2, Math.round(m.sy - p * (m.sy - 2)));
          sootRows(g, ox, oy, m.x, m.sy, top, 0.35);
          if (m.phase === 'burn') {
            const fh = 6 + Math.round(Math.sin(t * 30) * 2);
            rect(g, ox + m.x - 3, oy + m.sy - fh, 6, fh, '#ff8a2a');
            rect(g, ox + m.x - 1, oy + m.sy - fh + 3, 2, fh - 3, '#ffe066');
          }
        }

        // 열원 표시
        if (m.phase === 'aim') {
          const sy = heightAt(m.x, m.raised);
          const blink = Math.floor(t * 4) % 2 === 0;
          rect(g, ox + m.x - 4, oy + sy - 4, 8, 6, blink ? '#ff4a4a' : '#d03a3a');
          rect(g, ox + m.x - 2, oy + sy - 2, 4, 2, '#ffd0a0');
          if (!m.raised && m.x >= TABLE.x0 && m.x <= TABLE.x1) {
            rect(g, ox + m.x, oy + sy - 12, 1, 5, '#ffe066');
            rect(g, ox + m.x - 1, oy + sy - 11, 3, 1, '#ffe066');
          }
        }

        if (m.phase === 'show') {
          rect(g, ox + 80, oy + 4, 122, 18, '#000');
          g.font = WORD_FONT;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillStyle = m.ok ? '#ffe066' : '#ffffff';
          g.fillText(`일치율 ${m.match}%`, ox + 141, oy + 13);
          g.textAlign = 'left';
        }
      },
    };
  })(),

  // 위치 대조: 일지의 3/14 · 3/17 · 3/20 위치로 3/21 새벽 4:25 위치를 예측해 찍고, 원판 #12의 실제 위치를 겹친다
  //   사흘에 한 칸씩 움직였으니, 하루면 그 1/3 쯤 — 살짝 휘는 길을 따라
  orbit: (() => {
    const W = 282, H = 142;
    const PTS = [{ x: 58, y: 104, d: '3/14' }, { x: 112, y: 82, d: '3/17' }, { x: 162, y: 66, d: '3/20' }];
    const ACTUAL = { x: 178, y: 61 };          // 원판 #12 에 찍힌 3/21 04:25 위치
    const OK = 9;
    const stars = Array.from({ length: 60 }, (_, i) => ({ x: Math.floor(hash(i, 4, 41) * W), y: Math.floor(hash(4, i, 42) * H) }));

    return {
      init: saved => saved || { cx: 140, cy: 40, phase: 'aim', t: 0 },

      update(m, dt) {
        m.t += dt;
        if (m.phase === 'aim') {
          const dx = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
          const dy = (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0);
          m.cx = Math.max(4, Math.min(W - 4, m.cx + dx * 50 * dt));
          m.cy = Math.max(4, Math.min(H - 4, m.cy + dy * 50 * dt));
          if (tapped.has('interact')) {
            m.phase = 'overlay';
            m.t = 0;
            m.ok = Math.hypot(m.cx - ACTUAL.x, m.cy - ACTUAL.y) <= OK;
            Sound.sfx(m.ok ? 'good' : 'bad');
          }
          return null;
        }
        if (m.t < 1.6) return null;
        if (m.ok) {
          return {
            dmg: 50, solved: true,
            pages: [
              '예측한 점 위로 원판 #12를 겹쳤다. …흐릿한 혜성의 머리가, 정확히 그 자리에 내려앉는다.',
              { who: ME, text: '3월 14일, 17일, 20일. 천문부는 이 혜성을 매일 쫓았어요. 그리고 21일 새벽, 예측한 자리에 그대로 있었어요.' },
              { who: ME, text: '처음 알아보고 추적한 건 박사님이 아니라, 천문부였어요.' },
              '강연장이 술렁였다!',
            ],
          };
        }
        return {
          dmg: 0, miss: true, keep: { cx: m.cx, cy: m.cy, phase: 'aim', t: 0 },
          pages: ['원판 #12의 혜성은 예측한 점과 어긋난 자리에 있다.', '사흘에 그만큼 움직였다면… 하루면 그 3분의 1쯤일 것이다. 길은 조금씩 휘어 있다.'],
        };
      },

      draw(g, m, ox, oy, t) {
        rect(g, ox, oy, W, H, '#0c1430');
        for (const s of stars) rect(g, ox + s.x, oy + s.y, 1, 1, '#c8d0f0');
        // 핼리 (참고)
        rect(g, ox + 30, oy + 30, 3, 3, '#ffffff');
        for (let i = 0; i < 14; i++) rect(g, ox + 26 - i, oy + 31 + (i >> 2), 1, 1, 'rgba(200,220,255,0.5)');
        g.font = WORD_FONT;
        g.textBaseline = 'middle';
        // 일지의 기록 위치 + 날짜
        PTS.forEach((p, i) => {
          rect(g, ox + p.x - 2, oy + p.y - 2, 5, 5, '#ffb86a');
          g.fillStyle = '#ffb86a';
          g.fillText(p.d, ox + p.x - 10, oy + p.y + 10);
          if (i) {
            const q = PTS[i - 1];
            for (let k = 0; k <= 10; k++) rect(g, Math.round(ox + q.x + (p.x - q.x) * k / 10), Math.round(oy + q.y + (p.y - q.y) * k / 10), 1, 1, 'rgba(255,184,106,0.6)');
          }
        });
        // 예측 표시
        const cx = Math.round(ox + m.cx), cy = Math.round(oy + m.cy);
        rect(g, cx - 5, cy, 11, 1, '#6fd3ff');
        rect(g, cx, cy - 5, 1, 11, '#6fd3ff');
        g.fillStyle = '#6fd3ff';
        g.fillText('3/21 04:25 ?', cx + 6, cy - 7);
        if (m.phase === 'overlay') {
          // 원판 #12 의 혜성이 서서히 겹쳐진다
          g.save();
          g.globalAlpha = Math.min(1, m.t / 1.2);
          rect(g, ox + ACTUAL.x - 2, oy + ACTUAL.y - 2, 5, 5, '#ffffff');
          for (let i = 0; i < 9; i++) rect(g, ox + ACTUAL.x + 3 + i, oy + ACTUAL.y + (i >> 2), 1, 1, 'rgba(220,230,255,0.7)');
          g.fillStyle = m.ok ? '#ffe066' : '#ff8a8a';
          g.fillText('원판 #12', ox + ACTUAL.x - 12, oy + ACTUAL.y + 12);
          g.restore();
        }
        rect(g, ox + 6, oy + H - 16, W - 12, 12, 'rgba(0,0,0,0.6)');
        g.fillStyle = '#e8eef8';
        g.fillText(m.phase === 'aim' ? '일지의 세 위치로 3월 21일 새벽 4:25 위치를 예측해 F' : '원판 #12를 겹쳐 본다…', ox + 10, oy + H - 10);
      },
    };
  })(),

  // 원판 현상: 40년 동안 현상되지 않은 원판 #12를 현상액에서 알맞은 순간에 꺼내고(타이밍),
  //   음화(밤하늘이 투명, 별이 검은 점)에서 핼리 말고 "또 하나의 혜성"을 찾아낸다
  plate: (() => {
    const W = 282, H = 142;
    const DEV_TIME = 6;                       // 현상 막대가 다 차는 데 걸리는 시간(초)
    const GOOD = [0.56, 0.76];                // 꺼내기 좋은 구간
    const P = { x: 70, y: 14, w: 142, h: 104 };   // 원판 그림 자리
    const HALLEY = { x: 52, y: 40 }, NEW = { x: 104, y: 70 };   // 원판 안 좌표
    const stars = Array.from({ length: 46 }, (_, i) => ({ x: Math.floor(hash(i, 2, 31) * P.w), y: Math.floor(hash(2, i, 32) * P.h), s: hash(i, i, 33) < 0.2 ? 2 : 1 }));
    const near = (m, o, r) => Math.hypot(m.cx - o.x, m.cy - o.y) <= r;

    function drawPlate(g, ox, oy, dev, t) {
      const x0 = ox + P.x, y0 = oy + P.y;
      // 유리판 (투명한 바탕일수록 현상이 덜 된 것) — dev: 0(흐림)~1(진함)
      rect(g, x0 - 2, y0 - 2, P.w + 4, P.h + 4, '#5a5a62');
      rect(g, x0, y0, P.w, P.h, '#d8dcd0');
      g.save();
      g.globalAlpha = Math.min(1, dev);
      for (const s of stars) rect(g, x0 + s.x, y0 + s.y, s.s, s.s, '#1a1a1e');
      // 핼리: 크고 진한 머리 + 긴 꼬리
      rect(g, x0 + HALLEY.x - 2, y0 + HALLEY.y - 2, 5, 5, '#121216');
      for (let i = 0; i < 22; i++) rect(g, x0 + HALLEY.x - 3 - i, y0 + HALLEY.y - 1 - (i >> 2), 1, 2 + (i >> 3), 'rgba(18,18,22,0.6)');
      // 새 혜성: 작고 흐린 머리 + 짧은 꼬리 (dev 가 충분해야 보인다)
      g.globalAlpha = Math.max(0, Math.min(1, (dev - 0.45) * 2.2));
      rect(g, x0 + NEW.x - 1, y0 + NEW.y - 1, 3, 3, '#2a2a30');
      for (let i = 0; i < 9; i++) rect(g, x0 + NEW.x + 2 + i, y0 + NEW.y + (i >> 2), 1, 1, 'rgba(30,30,36,0.5)');
      g.restore();
      // 천문부 원판의 표시: 모서리 V자 흠 + 긁어 쓴 번호
      rect(g, x0 + P.w - 9, y0, 9, 1, '#5a5a62');
      for (let i = 0; i < 5; i++) rect(g, x0 + P.w - 9 + i, y0 + i, 1, 1, '#5a5a62');
      for (let i = 0; i < 5; i++) rect(g, x0 + P.w - 1 - i, y0 + i, 1, 1, '#5a5a62');
      g.font = WORD_FONT;
      g.textBaseline = 'top';
      g.fillStyle = '#5a5a62';
      g.fillText('#12', x0 + 3, y0 + P.h - 12);
    }

    return {
      init: saved => saved || { phase: 'dev', t: 0, cx: 70, cy: 50, msg: null },

      update(m, dt) {
        m.t += dt;
        if (m.phase === 'dev') {
          const p = m.t / DEV_TIME;
          if (tapped.has('interact') || p >= 1.15) {
            if (p >= GOOD[0] && p <= GOOD[1]) {
              m.phase = 'scan';
              m.dev = p / GOOD[1];
              Sound.sfx('good');
              return null;
            }
            const early = p < GOOD[0];
            return {
              dmg: 0, miss: true, keep: { phase: 'dev', t: 0, cx: 70, cy: 50, msg: null },
              pages: early
                ? ['너무 일찍 꺼냈다. 상이 거의 떠오르지 않았다.', '…다행히 가장자리 시험 조각이었다. 다시 해 보자.']
                : ['너무 오래 담갔다. 시험 조각이 새까맣게 타 버렸다.', '본판은 무사하다. 다시 해 보자.'],
            };
          }
          return null;
        }
        // 판독: WASD 로 돋보기를 옮기고 F
        const dx = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
        const dy = (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0);
        m.cx = Math.max(0, Math.min(P.w, m.cx + dx * 60 * dt));
        m.cy = Math.max(0, Math.min(P.h, m.cy + dy * 60 * dt));
        if (tapped.has('interact')) {
          if (near(m, NEW, 6)) {
            return {
              dmg: 50, solved: true,
              pages: [
                '돋보기 아래— 핼리의 오른쪽 아래, 흐릿한 점 하나에 짧은 꼬리가 붙어 있다.',
                '별이 아니다. 이건… 또 하나의 혜성이다.',
                { who: ME, text: '천문부 원판 #12. 1986년 3월 21일 새벽 4시 25분, 아빠가 찍은 마지막 한 장.' },
                { who: ME, text: '3월 22일보다 하루 먼저, 천문부 원판엔 이미 이 혜성이 찍혀 있었어요.' },
                '"천문부 원판엔 아무것도 없었다"는 주장이 크게 흔들렸다!',
              ],
            };
          }
          if (near(m, HALLEY, 8)) {
            return {
              dmg: 0, miss: true, keep: { ...m },
              pages: ['…이건 핼리 혜성이다. 크고 진한 머리, 긴 꼬리.', '찾아야 하는 건 "또 하나"다.'],
            };
          }
          m.msg = '…그냥 별이다. 더 흐리고, 꼬리가 달린 걸 찾자.';
          Sound.sfx('move');
        }
        return null;
      },

      draw(g, m, ox, oy, t) {
        rect(g, ox, oy, W, H, '#2a0a08');                                   // 암실: 빨간 안전등 아래
        g.fillStyle = 'rgba(255,40,30,0.18)';
        g.fillRect(ox, oy, W, H);
        g.font = WORD_FONT;
        g.textBaseline = 'middle';
        if (m.phase === 'dev') {
          const p = Math.min(1.15, m.t / DEV_TIME);
          // 현상 쟁반 속 원판: 시간이 지날수록 상이 떠오른다
          rect(g, ox + P.x - 8, oy + P.y - 6, P.w + 16, P.h + 12, '#e8e4da');
          rect(g, ox + P.x - 6, oy + P.y - 4, P.w + 12, P.h + 8, '#c9a95a');
          drawPlate(g, ox, oy, p, t);
          // 막대: 좋은 구간 표시
          const bx = ox + 20, by = oy + H - 14, bw = W - 40;
          rect(g, bx, by, bw, 6, '#1a1a1e');
          rect(g, Math.round(bx + bw * GOOD[0] / 1.15), by, Math.round(bw * (GOOD[1] - GOOD[0]) / 1.15), 6, '#3a7a4a');
          rect(g, Math.round(bx + bw * Math.min(1, p / 1.15)), by - 2, 2, 10, '#ffe066');
          g.fillStyle = '#e8eef8';
          g.fillText('상이 떠오르면, 초록 구간에서 F로 꺼낸다', ox + 20, oy + H - 22);
          return;
        }
        drawPlate(g, ox, oy, m.dev, t);
        // 돋보기
        const cx = Math.round(ox + P.x + m.cx), cy = Math.round(oy + P.y + m.cy);
        ring(g, cx, cy, 7, '#ffe066');
        rect(g, cx + 5, cy + 5, 3, 3, '#ffe066');
        rect(g, ox + 6, oy + H - 18, W - 12, 14, '#0e1420');
        g.fillStyle = '#e8eef8';
        g.fillText(m.msg || '원판을 판독한다. 핼리 말고 "또 하나"를 찾아 F.', ox + 10, oy + H - 11);
      },
    };
  })(),

  // 소리 분석: 1986년 관악부 녹음테이프의 파형을 훑어 네 순간을 찾고, 시간 간격을 따진다
  //   카운터 000 = 3시 55분, 1칸 = 5초. 화면에는 4시 15분(240)~4시 40분(540)만 보인다.
  sound: (() => {
    const W = 282, H = 142;
    const C0 = 240, C1 = 540;                          // 보이는 카운터 범위
    const WAVE = { x: 10, y: 50, w: 262, h: 54 };
    const EVENTS = [
      { id: 'down', c: 348, len: 10, amp: 0.55, label: '"어, 이노 선배! 이 시간에 어디 가요?" "쉿. 금방 올라가."' },
      { id: 'up', c: 396, len: 10, amp: 0.5, label: '"선배, 1층에 최 선생님 계시죠?" …"응, 암실에."' },
      { id: 'bang', c: 432, len: 3, amp: 1, label: '폭발음 (바닥 너머로 둔탁하게 울리는 소리)' },
      { id: 'bell', c: 456, len: 60, amp: 0.85, label: '따르르르릉— (화재벨. 연주가 뚝 끊긴다)' },
    ];
    const QUIZ = {
      q: '이노 선배가 계단을 올라간 뒤, 몇 분 뒤에 폭발음이 났을까?',
      options: ['곧바로 (0분)', '3분 뒤', '7분 뒤'],
      answer: 1,
    };
    const time = c => {
      const sec = 55 * 60 + c * 5, m = Math.floor(sec / 60);
      return `${3 + Math.floor(m / 60)}시 ${String(m % 60).padStart(2, '0')}분`;
    };
    const xOf = c => WAVE.x + (c - C0) / (C1 - C0) * WAVE.w;
    const eventAt = c => EVENTS.find(e => c >= e.c - 3 && c <= e.c + e.len + 3);
    // 파형 높이: 합주 소리(잔잔) + 사건들(튀어나옴)
    const amp = c => {
      const e = EVENTS.find(v => c >= v.c && c <= v.c + v.len);
      const band = c >= 456 ? 0.05 : 0.18 + hash(c, 3, 14) * 0.14;   // 벨 뒤엔 연주가 끊긴다
      return e ? Math.max(band, e.amp * (0.7 + hash(c, 5, 15) * 0.3)) : band;
    };

    return {
      init: saved => saved || { c: 300, found: new Set(), heard: null, phase: 'scan', pick: 0, t: 0 },

      update(m, dt) {
        m.t += dt;
        if (m.phase === 'scan') {
          const dx = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
          m.c = Math.max(C0, Math.min(C1, m.c + dx * 60 * dt * (keys.has('run') ? 2.5 : 1)));
          const done = m.found.size === EVENTS.length;
          // 다 찾은 뒤엔 바를 찾은 소리 위에 올리기만 해도 그 소리가 다시 들린다
          const over = eventAt(m.c);
          if (done && dx && over) m.heard = over.label;
          if (tapped.has('interact')) {
            const e = eventAt(m.c);
            // 다 찾았으면 빈 곳에서 F → 질문으로
            if (done && !e) {
              m.phase = 'quiz';
              m.t = 0;
              return null;
            }
            if (e) m.c = e.c;   // 그 소리가 시작되는 자리로 맞춘다 (시각이 해설과 어긋나지 않게)
            m.heard = e ? e.label : '…합주 소리뿐이다.';
            if (e && !m.found.has(e.id)) {
              m.found.add(e.id);
              Sound.sfx('good');
            } else {
              Sound.sfx('move');
            }
          }
          return null;
        }
        // 질문: 고르고 F, Backspace면 파형으로 돌아가 다시 듣는다
        if (tapped.has('duelBack')) {
          m.phase = 'scan';
          m.heard = '소리 위에서 F로 다시 듣고, 빈 곳에서 F를 누르면 질문으로.';
          return null;
        }
        const d = (tapped.has('down') || tapped.has('right') ? 1 : 0) - (tapped.has('up') || tapped.has('left') ? 1 : 0);
        if (d) {
          m.pick = (m.pick + d + QUIZ.options.length) % QUIZ.options.length;
          Sound.sfx('move');
        }
        if (m.t > 0.3 && tapped.has('interact')) {
          if (m.pick === QUIZ.answer) {
            return {
              dmg: 50, solved: true,
              pages: [
                '4시 24분, 내려가는 인사. 4시 28분, 올라오는 대답 — "응, 암실에."',
                '그리고 4시 31분, 폭발음. 4시 33분, 화재벨.',
                { who: ME, text: '선생님은 폭발음이 들리기 3분 전에 이미 과학준비실을 나와 계단을 오르고 계셨어요.' },
                { who: ME, text: '불이 시작된 곳은 선반이 아니라 콘센트였고, 그날 램프는 옥상에 있었어요.' },
                { who: ME, text: '그리고 "암실에" 누가 있었는지… 직접 대답하셨어요.' },
                '증언의 신뢰도가 크게 무너졌다!',
              ],
            };
          }
          return {
            dmg: 0, miss: true, keep: m,
            pages: ['…다시 계산해 보자. 올라오는 대답은 몇 분이었고, 폭발음은 몇 분이었지?'],
          };
        }
        return null;
      },

      draw(g, m, ox, oy, t) {
        // 카세트 데크
        rect(g, ox, oy, W, H, '#1c1c22');
        rect(g, ox + 8, oy + 6, 120, 30, '#2a2a32');
        rect(g, ox + 12, oy + 10, 112, 22, '#e8e2cc');
        rect(g, ox + 14, oy + 12, 108, 5, '#4a6ac8');                        // 라벨: 86.3.21 새벽 합주
        ring(g, ox + 40, oy + 25, 4, '#3a3a44');
        ring(g, ox + 96, oy + 25, 4, '#3a3a44');
        rect(g, ox + 44, oy + 23, 48, 4, '#6a4a30');
        // 카운터 · 시각
        g.font = WORD_FONT;
        g.textBaseline = 'middle';
        g.fillStyle = '#ff9a4a';
        g.fillText(`카운터 ${String(Math.round(m.c)).padStart(3, '0')}`, ox + 140, oy + 15);
        g.fillStyle = '#e8eef8';
        g.fillText(`≈ ${time(Math.round(m.c))}`, ox + 140, oy + 29);
        // 찾은 것
        g.fillStyle = '#8fa6c8';
        g.fillText(`찾은 순간 ${m.found.size} / ${EVENTS.length}`, ox + 210, oy + 15);
        if (m.found.size === EVENTS.length) {
          g.fillStyle = '#ffe066';
          g.fillText('빈 곳 F → 질문', ox + 210, oy + 29);
        }

        // 파형
        rect(g, ox + WAVE.x - 2, oy + WAVE.y - 2, WAVE.w + 4, WAVE.h + 4, '#0e1420');
        const mid = oy + WAVE.y + WAVE.h / 2;
        for (let px = 0; px < WAVE.w; px++) {
          const c = C0 + px / WAVE.w * (C1 - C0);
          const a = amp(Math.floor(c)) * (WAVE.h / 2 - 2);
          const e = EVENTS.find(v => c >= v.c && c <= v.c + v.len);
          rect(g, ox + WAVE.x + px, Math.round(mid - a), 1, Math.max(1, Math.round(a * 2)),
            e && m.found.has(e.id) ? '#ffe066' : '#5fdc7a');
        }
        // 시각 눈금 (5분마다)
        for (let c = C0; c <= C1; c += 60) {
          const x = Math.round(ox + xOf(c));
          rect(g, x, oy + WAVE.y + WAVE.h + 3, 1, 3, '#6f84a6');
          g.fillStyle = '#6f84a6';
          g.fillText(time(c).replace('시 ', ':').replace('분', ''), x - 10, oy + WAVE.y + WAVE.h + 12);
        }
        // 찾은 순간: 파형 위에 기준 시각을 달아 둔다
        // 가까이 붙은 두 순간(4:31 폭발음, 4:33 화재벨)은 글자가 겹치지 않게 앞은 왼쪽, 뒤는 오른쪽으로 비켜 쓴다
        const NEAR = 30;
        EVENTS.forEach((e, i) => {
          if (!m.found.has(e.id)) return;
          const ex = Math.round(ox + xOf(e.c));
          const prev = EVENTS[i - 1], next = EVENTS[i + 1];
          const nearNext = next && xOf(next.c) - xOf(e.c) < NEAR;
          const nearPrev = prev && xOf(e.c) - xOf(prev.c) < NEAR;
          const lx = nearNext ? ex - 16 : nearPrev ? ex + 2 : ex - 10;
          rect(g, ex, oy + WAVE.y - 4, 1, 4, '#ffe066');
          g.fillStyle = '#ffe066';
          g.fillText(time(e.c).replace('시 ', ':').replace('분', ''), lx, oy + WAVE.y - 9);
        });
        // 재생 위치
        const hx = Math.round(ox + xOf(m.c));
        rect(g, hx, oy + WAVE.y - 6, 1, WAVE.h + 12, '#ff6a6a');
        rect(g, hx - 2, oy + WAVE.y - 8, 5, 3, '#ff6a6a');

        // 들은 내용 / 질문 (두 줄)
        rect(g, ox + 6, oy + 112, W - 12, 28, '#0e1420');
        g.fillStyle = '#e8eef8';
        if (m.phase === 'quiz') {
          g.fillText(QUIZ.q, ox + 10, oy + 119);
          QUIZ.options.forEach((o, i) => {
            g.fillStyle = i === m.pick ? '#ffe066' : '#8fa6c8';
            g.fillText((i === m.pick ? '▸ ' : '  ') + o, ox + 10 + i * 88, oy + 132);
          });
        } else if (m.heard) {
          const LINE = 27;
          g.fillText(m.heard.slice(0, LINE), ox + 10, oy + 119);
          if (m.heard.length > LINE) g.fillText(m.heard.slice(LINE), ox + 10, oy + 132);
        } else {
          g.fillStyle = '#6f84a6';
          g.fillText('파형에서 튀어나온 소리를 찾아 F로 들어 보자.', ox + 10, oy + 125);
        }
      },
    };
  })(),
};

const Experiment = (() => {
  const el = document.getElementById('experiment');
  const claimEl = el.querySelector('.ex-claim');
  const actionsEl = el.querySelector('.ex-actions');
  const textEl = el.querySelector('.ex-text');
  const help = el.querySelector('.ex-help');
  const actionItems = EX_ACTIONS.map(label => {
    const li = document.createElement('li');
    li.textContent = label;
    actionsEl.appendChild(li);
    return li;
  });

  // 모눈종이 배경은 한 번만 그려 둔다
  const backdrop = makeCanvas(320, 240);
  {
    const b = backdrop.getContext('2d');
    rect(b, 0, 0, 320, 240, EX_COLORS.bg);
    for (let x = 0; x < 320; x += 8) rect(b, x, 0, 1, 240, EX_COLORS.grid);
    for (let y = 0; y < 240; y += 8) rect(b, 0, y, 320, 1, EX_COLORS.grid);
  }

  let st = null, resolve = null, portrait = null;

  const touchRows = document.createElement('div');
  touchRows.className = 'ex-rebut-list';
  el.append(touchRows);
  function drawTouchRows(container, list, selected, top, used) {
    container.replaceChildren();
    for (let i = top; i < Math.min(top + 4, list.length); i++) {
      const row = document.createElement('div');
      row.textContent = (i === selected ? '▸ ' : '') + (st?.suggest === list[i].name ? '★ ' : '') + list[i].name;
      row.dataset.clue = i;
      row.classList.toggle('sel', i === selected);
      if (used?.has(list[i].name)) row.classList.add('used');
      container.append(row);
    }
  }
  const roundLabel = el.querySelector('.ex-round');
  const confirmButton = el.querySelector('.ex-pad [data-duel="interact"]');
  // 일반 수첩과 달리 대결에서는 선택과 제출을 분리한다.
  el.addEventListener('pointerdown', e => {
    if (!st || DevMenu.isOpen) return;
    const button = e.target.closest('[data-duel]');
    if (button) {
      e.preventDefault();
      tapped.add(button.dataset.duel === 'menu' ? 'duelBack' : button.dataset.duel);
      return;
    }
    if (st.mode === 'text' && Controls.mode === 'touch') {
      e.preventDefault();
      tapped.add('interact');
      return;
    }
    const action = e.target.closest('.ex-actions li');
    if (action && st.mode === 'menu') {
      st.menu = actionItems.indexOf(action);
      if (Controls.mode !== 'touch' && e.pointerType !== 'touch') tapped.add('interact');
    } else if (st.mode === 'clues' && e.target.dataset.clue !== undefined) {
      st.clueIndex = Number(e.target.dataset.clue);
    } else if (st.mode === 'mini' && st.data.mini === 'rebut') {
      if (Controls.mode === 'touch') {
        if (e.target.dataset.clue !== undefined) st.mini.pick = Number(e.target.dataset.clue);
        return;
      }
      // 캔버스의 단서 7줄. 그리기와 같은 스크롤 기준을 쓴다.
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) * 320 / r.width;
      const y = (e.clientY - r.top) * 240 / r.height;
      const row = Math.floor((y - EX.mini.y - 3 - 38) / 12);
      const len = foundClues().length;
      if (x >= 25 && x < 225 && row >= 0 && row < Math.min(7, len)) {
        st.mini.pick = rebutTop(st.mini.pick, len) + row;
      }
    }
  });

  function fresh(data) {
    return {
      data, cred: 100, credShown: 100, mind: MAX_MIND,
      mode: 'text', menu: 0, clueIndex: 0, observed: 0, wrongs: 0,
      knowsTarget: false, solved: false, used: new Set(), once: new Set(),
      pages: [], page: 0, shown: 0, after: null,
      shake: 0, flash: 0, hurt: 0, mini: null, miniSaved: null,
      missStep: null, missRun: 0, suggest: null,   // 같은 곳에서 연달아 틀린 횟수 → 2번째부터 답을 알려 준다
    };
  }

  function start(data) {
    st = fresh(data);
    duelSuggest = null;
    document.fonts.load(WORD_FONT, '일치율 0123456789%');   // 캔버스 글자용 픽셀 폰트를 미리 불러온다
    portrait = makePersonFrames(PEOPLE[data.portrait].pal, PEOPLE[data.portrait]).down[0];
    el.classList.add('open');
    stage.classList.add('duel');
    fit();
    hint.classList.add('hide');
    banner.classList.remove('show');
    claimEl.innerHTML = '';
    claimEl.append(Object.assign(document.createElement('span'), { textContent: data.claim }),
      Object.assign(document.createElement('small'), { textContent: data.source }));
    say(data.intro, toMenu);
    return new Promise(r => { resolve = r; });
  }

  function finish(won) {
    st = null;
    el.classList.remove('open', 'mini');
    delete el.dataset.mode;
    stage.classList.remove('duel');
    fit();
    const r = resolve;
    resolve = null;
    if (r) r(won);
  }

  // ── 흐름 ──
  function say(pages, after) {
    st.mode = 'text';
    st.pages = pages;
    st.page = 0;
    st.shown = 0;
    st.after = after;
  }
  const toMenu = () => { st.mode = 'menu'; };

  // 주장의 한마디 (틀렸을 때 비웃거나, 흔들릴 때 버티는 말)
  function retort() {
    const d = st.data, lines = st.cred <= 40 ? d.tauntsWeak : d.taunts;
    return { who: d.speaker, text: lines[st.wrongs++ % lines.length] };
  }

  // 신뢰도를 깎는다 → 대사 → 0이면 반박 안내
  function hit(dmg, pages) {
    if (dmg > 0) {
      st.shake = 0.4;
      st.flash = 0.4;
      Sound.sfx('hit');
    }
    st.cred = Math.max(0, Math.min(100, st.cred - dmg));
    say(pages, () => (st.cred <= 0 ? say(st.data.broken, toMenu) : toMenu()));
  }

  // 틀리면 바로 무엇을 고르면 되는지 알려 준다 (2026-12-21: 첫 실수부터)
  // 첫 실수는 정신력이 깎이고, 같은 곳에서 거듭 틀리면 힌트로 갈음해 깎지 않는다
  function nudge(step, answer, pages) {
    st.missRun = st.missStep === step ? st.missRun + 1 : 1;
    st.missStep = step;
    if (!answer) return pages;
    if (st.missRun >= 2) st.hinted = true;   // 이번 실수는 힌트로 갈음: 정신력을 깎지 않는다 (miss)
    if (answer.clue) st.suggest = duelSuggest = answer.clue;
    return [...[].concat(pages), '힌트 — ' + answer.text];
  }
  // [답 보기]: 지금 무엇을 하면 되는지 바로 알려 준다 (정신력은 그대로). 단서면 ★ 표시하고 커서를 옮긴다
  function showAnswer() {
    Sound.sfx('select');
    const back = st.mode;
    if (back === 'mini') {
      const G = MINIGAMES[st.data.mini], ans = G.answer(st.mini);
      if (ans.clue) {
        st.suggest = duelSuggest = ans.clue;
        const star = foundClues().findIndex(c => c.name === ans.clue);
        if (star >= 0 && 'pick' in st.mini) st.mini.pick = star;
      }
      return say(['답 — ' + ans.text], () => { st.mode = 'mini'; });
    }
    const ans = clueAnswer();
    let text = ans.text;
    if (st.knowsTarget && !st.solved && st.cred > 0) text = '[추리]를 고르자. 추리 화면에서도 [답 보기]를 누르면 답이 나온다.';
    if (ans.clue) {
      st.suggest = duelSuggest = ans.clue;
      st.clueIndex = Math.max(0, foundClues().findIndex(c => c.name === ans.clue));
    }
    const target = st.cred <= 0 ? 3 : ans.clue ? 1 : st.knowsTarget && !st.solved ? 2 : 0;
    say(['답 — ' + text], () => {
      if (back === 'clues' && ans.clue) st.mode = 'clues';
      else { st.mode = 'menu'; st.menu = target; }
    });
  }
  const progressed = () => { st.missStep = null; st.missRun = 0; st.suggest = duelSuggest = null; };

  // 지금 단서 제시 단계에서 무엇을 하면 되는지 (2번째 실수부터 알려 준다)
  function clueAnswer() {
    const d = st.data, found = new Set(foundClues().map(c => c.name));
    const usable = name => found.has(name) && !st.used.has(name);
    const entries = Object.entries(d.clues);
    if (st.cred <= 0) return { text: '주장은 이미 무너졌다. [반박]을 고르자.' };
    if (!st.knowsTarget) {
      const k = entries.find(([n, r]) => r.unlock && usable(n));
      if (k) return { clue: k[0], text: `「${k[0]}」${josa(k[0], '을', '를')} 제시해 보자. 그러면 [추리]가 열린다.` };
    }
    if (st.knowsTarget && !st.solved) return { text: '[추리]를 골라 직접 풀어 보자.' };
    const k = entries.find(([n, r]) => r.dmg > 0 && !r.hint && usable(n));
    if (k) return { clue: k[0], text: `「${k[0]}」${josa(k[0], '을', '를')} 제시해 보자.` };
    return { text: '[관찰]로 주장을 다시 살펴보자.' };
  }

  // 틀렸다: 정신력이 깎인다 → 0이면 처음부터 다시
  function miss(pages) {
    if (st.hinted) {   // 같은 곳에서 거듭 틀려 힌트를 받았다: 정신력은 그대로
      st.hinted = false;
      Sound.sfx('bad');
      return say([...pages, retort()], toMenu);
    }
    st.mind = Math.max(0, st.mind - 1);
    st.hurt = 0.5;
    Sound.sfx('hurt');
    if (st.mind > 0) return say([...pages, retort()], toMenu);
    // 게임 오버 화면에 마지막 실수의 이유를 한 줄 남긴다 (다시 도전할 때 무엇을 볼지 알게)
    const why = [].concat(pages).map(p => typeof p === 'string' ? p : p && p.text).filter(Boolean);
    st.why = why.length ? why[why.length - 1] : '';
    st.mode = 'over';
    st.menu = 0;
    st.mini = null;
  }

  function gameOverInput() {
    if (tapped.has('up') || tapped.has('down')) st.menu = 1 - st.menu;
    const confirm = tapped.has('interact');
    if (tapped.has('continue') || (confirm && st.menu === 0)) {
      // 기존 스토리 Promise를 유지하고 대결 상태만 초기화한다.
      st = fresh(st.data);
      duelSuggest = null;
      toMenu();
    } else if (tapped.has('returnTitle') || (confirm && st.menu === 1)) {
      finish(false);
      stopStory();
      resetFlags();
      for (const c of CLUES) c.found = false;
      startStory(true);
      return;
    }
    render();
  }

  function pick(i) {
    const d = st.data;
    Sound.sfx('select');
    if (i === 0) {                                     // 관찰 (정신력이 들지 않는다)
      say(d.observe[Math.min(st.observed++, d.observe.length - 1)], toMenu);
    } else if (i === 1) {                              // 단서 제시
      if (!foundClues().length) return say(['수첩이 비어 있다.'], toMenu);
      st.mode = 'clues';
      const star = foundClues().findIndex(c => c.name === st.suggest);   // 힌트로 짚은 ★ 단서가 있으면 거기서 연다
      st.clueIndex = star >= 0 ? star : Math.min(st.clueIndex, foundClues().length - 1);
    } else if (i === 2) {                              // 실험
      if (st.solved) say(d.expDone, toMenu);
      else if (!st.knowsTarget) say(d.noTarget, toMenu);
      else {
        st.mode = 'mini';
        st.mini = st.miniSaved ? { ...st.miniSaved, t: 0 } : MINIGAMES[d.mini].init();   // 틀려도 진행을 이어 가는 미니게임은 상태를 맡겨 둔다
        st.miniSaved = null;
        st.mini.tableTried = st.once.has('table');
        if (d.mini === 'rebut' && duelSuggest) {   // 최종 반박도 ★ 단서에 커서를 둔다
          const star = foundClues().findIndex(c => c.name === duelSuggest);
          if (star >= 0) st.mini.pick = star;
        }
      }
    } else if (st.cred > 0) {                          // 반박 — 아직 이르다
      miss(nudge('clue', clueAnswer(), d.notYet));
    } else {
      say(d.win, () => finish(true));
    }
  }

  const foundClues = () => CLUES.filter(c => c.found);

  function presentClue(c) {
    const d = st.data, r = d.clues[c.name];
    if (st.used.has(c.name)) return say(['이미 제시한 단서다.'], toMenu);
    st.used.add(c.name);
    if (!r) return miss(nudge('clue', clueAnswer(), d.wrongClue(c.name)));
    if (r.hint) return say(r.text, toMenu);
    if (r.unlock) st.knowsTarget = true;
    if (r.dmg > 0 || r.unlock) progressed();
    // [추리]까지 풀었으면 맞는 단서 하나로 주장이 무너진다 (단서를 덜 모았어도 이길 수 있게)
    if (r.dmg > 0) return hit(st.solved ? Math.max(r.dmg, st.cred) : r.dmg, r.text);
    // 상관없거나 오히려 주장을 거드는 단서
    st.cred = Math.min(100, st.cred - r.dmg);
    miss(nudge('clue', clueAnswer(), r.text));
  }

  // ── 업데이트 ──
  function update(dt) {
    if (st.mode === 'over') return gameOverInput();
    st.shake = Math.max(0, st.shake - dt);
    st.flash = Math.max(0, st.flash - dt);
    st.hurt = Math.max(0, st.hurt - dt);
    st.credShown += (st.cred - st.credShown) * (1 - Math.exp(-dt * 5));

    if (tapped.has('answer') && ['menu', 'clues', 'mini'].includes(st.mode)) {
      showAnswer();
      return render();
    }
    if (st.mode === 'text') {
      const text = pageText(st.pages[st.page]);
      if (tapped.has('interact')) {
        if (st.shown < text.length) st.shown = text.length;
        else if (st.page < st.pages.length - 1) {
          st.page++;
          st.shown = 0;
        } else {
          st.after();
          if (st) render();
          return;
        }
      }
      const before = Math.floor(st.shown);
      st.shown = Math.min(text.length, st.shown + dt * TYPE_SPEED * (dev.fastText ? 6 : 1));
      const after = Math.floor(st.shown);
      if (after > before && text[after - 1].trim()) Sound.blip();
    } else if (st.mode === 'menu') {
      const d = (tapped.has('down') ? 1 : 0) - (tapped.has('up') ? 1 : 0);
      if (d) {
        st.menu = (st.menu + d + EX_ACTIONS.length) % EX_ACTIONS.length;
        Sound.sfx('move');
      }
      if (tapped.has('interact')) pick(st.menu);
    } else if (st.mode === 'clues') {
      const list = foundClues();
      const d = (tapped.has('down') ? 1 : 0) - (tapped.has('up') ? 1 : 0);
      if (d) {
        st.clueIndex = (st.clueIndex + d + list.length) % list.length;
        Sound.sfx('move');
      }
      if (tapped.has('duelBack')) toMenu();
      else if (tapped.has('interact')) {
        Sound.sfx('select');
        presentClue(list[st.clueIndex]);
      }
    } else if (st.mode === 'mini') {
      if (tapped.has('duelBack')) {
        st.miniSaved = st.mini;
        st.mini = null;
        toMenu();
        return render();
      }
      if (tapped.has('retry')) {
        st.mini = MINIGAMES[st.data.mini].init();
        return render();
      }
      const G = MINIGAMES[st.data.mini], before = G.step(st.mini);
      const res = G.update(st.mini, dt);
      if (!res && G.step(st.mini) !== before) progressed();   // 미니게임 한 단계를 넘겼다
      if (res) {
        const cur = st.mini;
        if (res.once) {
          if (st.once.has(res.once)) res.dmg = 0;
          st.once.add(res.once);
        }
        if (res.solved) {
          st.solved = true;
          progressed();
          // 더 내밀 맞는 단서가 없으면 [추리] 성공만으로 무너진다
          const found = new Set(foundClues().map(c => c.name));
          const left = Object.entries(st.data.clues).some(([n, r]) => r.dmg > 0 && !r.hint && found.has(n) && !st.used.has(n));
          if (!left) res.dmg = Math.max(res.dmg, st.cred);
          else if (st.cred > res.dmg) res.pages.push(st.data.mini === 'acrostic'
            ? '해독은 끝났다. [단서 제시]에서 전학을 확인해 줄 동창들의 답장이나 지워진 이름을 찾아보자.'
            : '이제 맞는 단서를 하나만 더 [단서 제시]하면 무너뜨릴 수 있다!');
        }
        if (res.keep) st.miniSaved = res.keep;
        st.mini = null;
        if (res.miss) miss(nudge('mini:' + G.step(cur), G.answer(cur), res.pages));
        else hit(res.dmg, res.pages);
      }
    }
    render();
  }

  // ── 글자 (HTML) ──
  function setText(node, s) { if (node.textContent !== s) node.textContent = s; }

  function render() {
    // 선택이 같으면 단서 DOM을 그대로 두어 터치 도중 행이 사라지지 않게 한다.
    const key = [st.mode, st.menu, st.clueIndex, st.page, Math.floor(st.shown),
      st.mini?.round, st.mini?.pick, st.cred, st.mind, st.suggest, Controls.mode].join(':');
    if (st.renderKey === key && st.renderPages === st.pages) return;
    st.renderKey = key;
    st.renderPages = st.pages;
    el.classList.toggle('mini', st.mode === 'mini');
    actionItems.forEach((li, i) => {
      li.classList.toggle('sel', st.menu === i);
      li.classList.toggle('active', st.mode === 'menu');
      li.classList.toggle('ready', i === 3 && st.cred <= 0);
    });

    const touch = Controls.mode === 'touch';
    const rebut = st.mode === 'mini' && st.data.mini === 'rebut';
    touchRows.replaceChildren();
    if (touch && rebut) {
      const list = foundClues();
      drawTouchRows(touchRows, list, st.mini.pick, rebutTop(st.mini.pick, list.length));
    }
    if (st.mode === 'text') {
      const p = st.pages[st.page];
      const who = typeof p === 'string' ? '' : p.who;
      textEl.innerHTML = '';
      if (who) textEl.append(Object.assign(document.createElement('b'), { textContent: who }));
      textEl.append(pageText(p).slice(0, Math.floor(st.shown)));
    } else if (st.mode === 'clues') {
      const list = foundClues();
      if (touch) {
        const top = Math.max(0, Math.min(st.clueIndex - 1, list.length - 4));
        drawTouchRows(textEl, list, st.clueIndex, top, st.used);
      } else {
        const top = Math.max(0, Math.min(st.clueIndex - 2, list.length - 6));
        textEl.innerHTML = '';
        textEl.append(Object.assign(document.createElement('b'), { textContent: '어떤 단서를 제시할까?' }));
        list.slice(top, top + 6).forEach((c, i) => {
          const sel = top + i === st.clueIndex;
          const line = Object.assign(document.createElement('div'), { textContent: (sel ? '▸ ' : '  ') + (st.suggest === c.name ? '★ ' : '') + c.name });
          line.dataset.clue = top + i;
          if (sel) line.className = 'sel';
          if (st.used.has(c.name)) line.classList.add('used');
          textEl.append(line);
        });
      }
    } else if (st.mode === 'menu') {
      setText(textEl, ['주장을 자세히 살펴본다.', '수첩의 단서를 들이민다.', '단서를 맞춰 직접 풀어 본다.', '주장을 정면으로 무너뜨린다.'][st.menu]);
    } else {
      setText(textEl, '');
    }

    el.dataset.mode = st.mode;
    if (st.mode === 'over') {
      el.querySelectorAll('.ex-over button').forEach((b,i) => b.classList.toggle('selected', i === st.menu));
      setText(el.querySelector('.ex-over-why'), st.why ? '마지막 실수 — ' + st.why : '');
      return;
    }
    el.dataset.game = st.data.mini;
    setText(el.querySelector('[data-duel="retry"]'), touch ? '다시 도전' : '다시 도전 R');
    el.querySelectorAll('[data-duel="answer"]').forEach(b => setText(b, touch ? '답 보기' : '답 보기 H'));
    setText(el.querySelector('.ex-tools [data-duel="menu"]'), touch ? '나가기' : '나가기 ⌫');
    setText(roundLabel, st.mode === 'mini' && st.data.mini === 'rebut' ? '반박 ' + (st.mini.round + 1) + '/4' : '');
    setText(confirmButton, { text: '다음', menu: '선택', clues: '제시', mini: '확인' }[st.mode]);

    const miniHelp = touch
      ? ({ rebut: '단서 선택 후 확인', handwriting: '←→ 견본·답 선택 후 확인',
          timetable: '방향키로 선택 후 확인', acrostic: '←→ 읽는 법 · ↑↓ 순서' })[st.data.mini]
      : st.data.miniHelp;
    if (touch && (rebut || st.mode === 'clues')) {
      const clues = foundClues(), index = rebut ? st.mini.pick : st.clueIndex;
      setText(help, `${index+1}/${clues.length} · ${clues[index]?.name || ''} · ${rebut ? '확인' : '제시'}`);
      return;
    }
    setText(help, {
      text: touch ? '다음으로 넘기기' : 'F : 넘기기',
      menu: touch ? '행동을 고른 뒤 선택 버튼을 누르세요' : 'W/S : 고르기  ·  F : 선택',
      clues: touch ? '단서를 누른 뒤 제시' : 'W/S : 고르기  ·  F : 제시  ·  ⌫ : 뒤로',
      mini: `${st.data.title} — ${miniHelp}`,
    }[st.mode]);
  }

  // ── 그림 (캔버스) ──
  // 얇은 테두리 패널 (모서리 1px 깎기)
  function panel(g, r, fill = EX_COLORS.panel) {
    rect(g, r.x + 1, r.y, r.w - 2, r.h, EX_COLORS.line);
    rect(g, r.x, r.y + 1, r.w, r.h - 2, EX_COLORS.line);
    rect(g, r.x + 1, r.y + 1, r.w - 2, r.h - 2, fill);
  }

  function draw(g, t) {
    g.drawImage(backdrop, 0, 0);

    if (st.mode === 'mini' && st.mini) {
      const M = EX.mini;
      panel(g, M, '#000');
      MINIGAMES[st.data.mini].draw(g, st.mini, M.x + 3, M.y + 3, t);
    } else {
      drawClaim(g, t);
      panel(g, EX.actions);
      if (st.mode === 'menu') {
        // 고른 행동: 밝은 띠 + 왼쪽 강조선
        const y = EX.actions.y + 6 + st.menu * 29;
        rect(g, EX.actions.x + 3, y, EX.actions.w - 6, 24, EX_COLORS.select);
        rect(g, EX.actions.x + 3, y, 2, 24, EX_COLORS.accent);
      }
      panel(g, EX.panel);
    }
    drawMind(g, t);
  }

  // 위쪽: 주장하는 사람의 초상 + 증언 카드 + 신뢰도
  function drawClaim(g, t) {
    const P = EX.portrait, C = EX.card, R = EX.cred;
    const sx = st.shake > 0 ? Math.round(Math.sin(t * 80) * 2) : 0;
    panel(g, P, '#1a2438');
    g.drawImage(portrait, P.x + 8 + sx, P.y + 6, 32, 48);
    const d = st.data;
    if (d.prop === 'paper') {
      // 학보를 펼쳐 든 손
      rect(g, P.x + 26 + sx, P.y + 32, 14, 10, '#e8e0c8');
      rect(g, P.x + 28 + sx, P.y + 34, 10, 1, '#5a5040');
      rect(g, P.x + 28 + sx, P.y + 37, 7, 1, '#9a9078');
    } else if (d.prop === 'lamp') {
      rect(g, P.x + 30 + sx, P.y + 30, 8, 8, '#bfe3ef');
      rect(g, P.x + 33 + sx, P.y + 25 - (Math.floor(t * 8) % 2), 2, 5, '#ff8a2a');
    } else if (d.prop === 'tape') {
      const x = P.x + 25 + sx, y = P.y + 31;
      rect(g,x,y,15,10,'#393745');
      rect(g,x+1,y+1,13,7,'#e8e2cc');
      rect(g,x+1,y+2,13,1,'#b8323f');
      for (const dx of [3,9]) rect(g,x+dx,y+4,3,3,'#292534');
    }
    if (st.cred <= 40) rect(g, P.x + 38, P.y + 12 + (Math.floor(t * 3) % 2) * 2, 2, 3, '#6fc3ff');   // 식은땀
    if (st.flash > 0 && Math.floor(t * 20) % 2 === 0) {
      g.fillStyle = 'rgba(255,255,255,0.5)';
      g.fillRect(P.x + 1, P.y + 1, P.w - 2, P.h - 2);
    }

    // 증언 카드 (종이 + 핀)
    rect(g, C.x + sx + 1, C.y + 1, C.w, C.h, 'rgba(0,0,0,0.35)');
    rect(g, C.x + sx, C.y, C.w, C.h, EX_COLORS.paper);
    rect(g, C.x + sx, C.y + C.h - 1, C.w, 1, EX_COLORS.paperEdge);
    rect(g, C.x + sx + (C.w >> 1) - 2, C.y - 2, 4, 4, '#d04a4a');

    // 신뢰도: 10칸
    const seg = R.w / 10, on = Math.ceil(st.credShown / 10 - 0.001);
    for (let i = 0; i < 10; i++) {
      rect(g, Math.round(R.x + i * seg), R.y, Math.round(seg) - 2, R.h, i < on ? (st.cred <= 0 ? EX_COLORS.warn : EX_COLORS.credOn) : EX_COLORS.credOff);
    }
  }

  // 아래쪽: 비찬의 정신력 (작은 플라스크 MAX_MIND 개)
  function drawMind(g, t) {
    const y = EX.mindY, sx = st.hurt > 0 ? Math.round(Math.sin(t * 70) * 2) : 0;
    for (let i = 0; i < MAX_MIND; i++) {
      // 둥근 플라스크: 입구 → 목 → 둥근 몸통
      const x = 50 + i * 10 + sx, c = i < st.mind ? EX_COLORS.mind : EX_COLORS.mindOff;
      rect(g, x + 2, y, 5, 1, c);
      rect(g, x + 3, y + 1, 3, 2, c);
      rect(g, x + 1, y + 3, 7, 1, c);
      rect(g, x, y + 4, 9, 4, c);
      rect(g, x + 1, y + 8, 7, 1, c);
      if (i < st.mind) rect(g, x + 2, y + 5, 2, 1, '#ffe2b8');
    }
  }

  return {
    start,
    update,
    draw,
    abort() { if (st) finish(false); },
    get isOpen() { return st !== null; },
  };
})();
