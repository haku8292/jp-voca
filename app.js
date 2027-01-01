(() => {
  'use strict';

  /* ───────── 공통 ───────── */
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const keyOf = w => w.word + '|' + w.reading;
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.style.display = 'block';
    clearTimeout(toast.t);
    toast.t = setTimeout(() => { t.style.display = 'none'; }, 2200);
  }

  // 브라우저 저장 (실패해도 앱은 계속 동작)
  const store = {
    get(k, def) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? def; } catch (e) { return def; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { toast('저장에 실패했어.'); } }
  };
  const K_CHECK = 'jpvoca.checked.v1';
  const K_WRONG = 'jpvoca.wrong.v1';   // { key: { count, last } }
  const K_FAV = 'jpvoca.fav.v1';       // [key]

  const words = (window.WORDS || []).map(w => ({ ...w }));
  const byKey = new Map(words.map(w => [keyOf(w), w]));
  const checked = new Set(store.get(K_CHECK, []));
  let wrong = store.get(K_WRONG, {});
  const fav = new Set(store.get(K_FAV, []));

  const saveWrong = () => store.set(K_WRONG, wrong);
  const saveFav = () => store.set(K_FAV, [...fav]);

  function segsOf(w) {
    return Array.isArray(w.ruby) && w.ruby.length ? w.ruby : [[w.word, w.reading]];
  }

  // 한자마다 그 위 가운데에 요미가나 (한 칸 = 위: 요미가나, 아래: 한자)
  function rubyHtml(w) {
    return segsOf(w).map(s => {
      const rt = s.length > 1 && s[1] ? esc(s[1]) : '';
      return `<span class="seg${rt ? '' : ' okuri'}"><span class="rt">${rt || '&nbsp;'}</span><span class="rb">${esc(s[0])}</span></span>`;
    }).join('');
  }

  /* ───────── 탭 ───────── */
  let tab = 'list';
  document.querySelector('.tabs').addEventListener('click', e => {
    const b = e.target.closest('button[data-tab]');
    if (!b) return;
    tab = b.dataset.tab;
    document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b));
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'view-' + tab));
    renderCount();
    if (tab === 'note') renderNote();
    if (tab === 'quiz') renderQuiz();
    window.scrollTo(0, 0);
  });

  function renderCount() {
    const done = words.filter(w => checked.has(keyOf(w))).length;
    $('count').textContent = tab === 'list' && words.length ? `${done} / ${words.length}` : '';
  }

  /* ───────── 단어장 ───────── */
  const openCats = new Set();   // 펼친 카테고리 (앱을 열면 항상 전부 접힌 상태)
  function renderList() {
    const el = $('view-list');
    if (!words.length) { el.innerHTML = '<div class="empty">단어 데이터를 불러오지 못했어.</div>'; return; }
    const groups = new Map();
    words.forEach(w => {
      const c = w.category || '기타';
      if (!groups.has(c)) groups.set(c, []);
      groups.get(c).push(w);
    });
    let html = '';
    for (const [cat, ws] of groups) {
      const open = openCats.has(cat);
      const done = ws.filter(w => checked.has(keyOf(w))).length;
      html += `<button class="cat${open ? ' open' : ''}" data-cat="${esc(cat)}" aria-expanded="${open}">
        <i class="arrow">▶</i>${esc(cat)}<span>${done ? done + ' / ' : ''}${ws.length}</span></button><ul class="grp"${open ? '' : ' hidden'}>`;
      for (const w of ws) {
        const k = keyOf(w), on = checked.has(k);
        html += `<li class="row${on ? ' done' : ''}">
          <input type="checkbox" data-k="${esc(k)}" ${on ? 'checked' : ''} aria-label="외움 표시">
          <span class="word">${rubyHtml(w)}</span>
          <div class="meaning">${esc(w.meaning)}${w.note ? `<span class="note">${esc(w.note)}</span>` : ''}</div>
        </li>`;
      }
      html += '</ul>';
    }
    el.innerHTML = html;
    renderCount();
  }
  $('view-list').addEventListener('click', e => {
    const b = e.target.closest('button.cat');
    if (!b) return;
    const cat = b.dataset.cat;
    const open = !openCats.has(cat);
    if (open) openCats.add(cat); else openCats.delete(cat);
    b.classList.toggle('open', open);
    b.setAttribute('aria-expanded', open);
    b.nextElementSibling.hidden = !open;
  });
  $('view-list').addEventListener('change', e => {
    const k = e.target.dataset.k;
    if (!k) return;
    if (e.target.checked) checked.add(k); else checked.delete(k);
    store.set(K_CHECK, [...checked]);
    e.target.closest('li').classList.toggle('done', e.target.checked);
    // 카테고리 머리의 외운 개수 갱신
    const ul = e.target.closest('ul.grp'), head = ul && ul.previousElementSibling;
    if (head) {
      const ws = words.filter(w => (w.category || '기타') === head.dataset.cat);
      const done = ws.filter(w => checked.has(keyOf(w))).length;
      head.querySelector('span').textContent = (done ? done + ' / ' : '') + ws.length;
    }
    renderCount();
  });

  /* ───────── 보기 생성 ─────────
     규칙 2: 요미가나 탁음 유무를 바꾼 보기 (せいげつ ↔ せいけつ, ひじ ↔ ひし)
     규칙 3: 한자의 다른 읽기(음독·훈독)로 바꾼 보기 (かたみ → かたけん / かたげん)  */
  const VOICED = { か:'が',き:'ぎ',く:'ぐ',け:'げ',こ:'ご',さ:'ざ',し:'じ',す:'ず',せ:'ぜ',そ:'ぞ',
                   た:'だ',ち:'じ',つ:'ず',て:'で',と:'ど',は:'ば',ひ:'び',ふ:'ぶ',へ:'べ',ほ:'ぼ' };
  const HANDAKU = { は:'ぱ',ひ:'ぴ',ふ:'ぷ',へ:'ぺ',ほ:'ぽ' };
  const UNVOICED = {};
  for (const [u, v] of Object.entries(VOICED)) if (!UNVOICED[v]) UNVOICED[v] = u;
  Object.assign(UNVOICED, { ぢ:'ち', づ:'つ' });
  for (const [u, p] of Object.entries(HANDAKU)) UNVOICED[p] = u;

  // 한 글자의 탁음/반탁음 짝
  function voicePairs(c) {
    const base = UNVOICED[c] || c;
    const set = new Set([base]);
    if (VOICED[base]) set.add(VOICED[base]);
    if (HANDAKU[base]) set.add(HANDAKU[base]);
    if (!set.has(c) || set.size < 2) return [];
    set.delete(c);
    return [...set];
  }
  // 문자열의 각 글자를 하나씩 탁음 바꿈
  function voiceVariants(s) {
    const out = [];
    [...s].forEach((c, i) => {
      for (const v of voicePairs(c)) out.push(s.slice(0, i) + v + s.slice(i + 1));
    });
    return out;
  }
  // 첫 글자만 탁음 바꿈 (연탁 위치)
  function firstVoiceVariants(s) {
    return s ? voicePairs(s[0]).map(v => v + s.slice(1)) : [];
  }

  // 한자(또는 숙자훈 묶음)의 다른 읽기
  function altReadings(base, current) {
    const chars = [...base].filter(c => window.KANJI && window.KANJI[c]);
    if (!chars.length) return [];
    let combos = [''];
    for (const c of [...base]) {
      const rs = (window.KANJI[c] || []).slice(0, 4);
      if (!rs.length) return [];
      const next = [];
      for (const p of combos) for (const r of rs) if (next.length < 24) next.push(p + r);
      combos = next;
    }
    const maxLen = current.length + 2;
    return [...new Set(combos)].filter(r => r !== current && r.length <= maxLen);
  }

  function makeChoices(w) {
    const segs = segsOf(w);
    const correct = w.reading;
    const join = (i, r) => segs.map((s, j) => j === i ? r : (s[1] || s[0])).join('');
    const voice = new Set(), alt = new Set();

    segs.forEach((s, i) => {
      if (!(s.length > 1 && s[1])) return;              // 오쿠리가나는 그대로
      for (const v of voiceVariants(s[1])) voice.add(join(i, v));
      for (const a of altReadings(s[0], s[1])) {
        alt.add(join(i, a));
        if (i > 0) for (const v of firstVoiceVariants(a)) alt.add(join(i, v));   // かたけん → かたげん
      }
    });
    voice.delete(correct); alt.delete(correct);

    // 주의해야 할 한자: 대상 한자 자리에 모양 비슷한 한자의 읽기를 넣은 보기 (原因 → げんしゅう, げんこん)
    const lookRead = [];
    if (w.focus && Array.isArray(w.look)) {
      const fi = segs.findIndex(s => s[0] === w.focus && s.length > 1);
      if (fi >= 0) for (const k of w.look.slice(0, 3)) {
        const r = (window.KANJI[k] || [])[0];
        if (r) lookRead.push(join(fi, r));
      }
    }

    // 규칙 4: 작은 ょ로 끝나는 한자 읽기는 바로 뒤에 う를 붙인 보기 (ばしょ → ばしょう, きょねん → きょうねん)
    const longYo = [];
    segs.forEach((s, i) => {
      if (s.length > 1 && s[1] && s[1].endsWith('ょ')) longYo.push(join(i, s[1] + 'う'));
    });

    // 장음 보기를 먼저 넣고, 나머지는 탁음 보기와 다른 읽기 보기를 번갈아 골라 3개
    const picks = shuffle([...new Set(longYo)].filter(x => x !== correct)).slice(0, 2);
    for (const x of shuffle([...new Set(lookRead)])) if (picks.length < 2 && x !== correct && !picks.includes(x)) picks.push(x);
    const vs = shuffle([...voice].filter(x => !picks.includes(x)));
    const as = shuffle([...alt].filter(x => !voice.has(x) && !picks.includes(x)));
    let turn = Math.random() < 0.5;
    while (picks.length < 3 && (vs.length || as.length)) {
      const src = (turn && vs.length) || !as.length ? vs : as;
      const c = src.shift();
      if (!picks.includes(c)) picks.push(c);
      turn = !turn;
    }

    // 부족할 때: 장음 넣고 빼기 → 다른 단어의 읽기 순으로 채움
    if (picks.length < 3) {
      const extra = [];
      segs.forEach((s, i) => {
        if (!(s.length > 1 && s[1])) return;
        const r = s[1];
        if (r.endsWith('う')) extra.push(join(i, r.slice(0, -1)));
        else if (/[おこそとのほもよろごぞどぼぽょ]$/.test(r)) extra.push(join(i, r + 'う'));
        if (r.length > 1 && /^[かきくけこさしすせそたちつてとぱぴぷぺぽ]/.test(r.slice(1))) extra.push(join(i, r[0] + 'っ' + r.slice(1)));
      });
      for (const c of shuffle(extra)) if (picks.length < 3 && c !== correct && !picks.includes(c)) picks.push(c);
    }
    if (picks.length < 3) {
      for (const o of shuffle(words)) {
        if (picks.length >= 3) break;
        if (o.reading !== correct && !picks.includes(o.reading)) picks.push(o.reading);
      }
    }
    return shuffle([correct, ...picks.slice(0, 3)]);
  }

  /* ───────── 문제 ─────────
     두 가지 모드:
       read  : 한자 읽기 (파트5형) — 한자를 보고 요미가나 고르기. 관용구·복합동사는 제외
       cloze : 관용구·복합동사 (파트7 공란메우기형) — 예문 빈칸에 들어갈 말 고르기 (cloze.js)
     20문제를 한 화면에 세로로 출제. 보기를 누르면 선택(활성) 표시, 다시 누르면 바꿀 수 있음.
     맨 아래 "채점하기"로 한꺼번에 채점. */
  const SET_SIZE = 20;
  const CLOZE_CATS = new Set(['숙어, 관용구', '복합동사']);
  const CLOZE = window.CLOZE || {};
  // 한자 읽기를 묻는 문제라서, 히라가나로만 된 단어는 출제에서 뺌
  const hasKanjiReading = w => segsOf(w).some(s => s.length > 1 && s[1] && /[\u4e00-\u9fff々]/.test(s[0]));

  // 파트6(오문정정): 예문 빈칸에 틀린 말을 넣고, 그 말과 다른 세 군데에 (A)~(D) 밑줄
  const LABELS = ['A', 'B', 'C', 'D'];
  // 문장을 조사·구두점 뒤에서 끊어 밑줄 칠 덩어리로 나눔 (「成功を」「聞いて、」처럼)
  function chunksOf(str) {
    // 구두점(、。)은 앞 덩어리에 붙임 — 「、私の」처럼 구두점으로 시작하는 밑줄이 안 생기게
    const re = /.+?(?:から|まで|ので|のに|ても|では|には|とは|より|て|で|は|が|を|に|と|も|へ|の|、|。)[、。]*|.+$/g;
    return (str.match(re) || []).filter(Boolean);
  }
  const trimPunct = t => t.replace(/[、。]+$/, '');
  function makeError(c) {
    let [pre, post] = c.s.split('（　）');
    const wrongWord = c.d[Math.floor(Math.random() * c.d.length)];
    // 빈칸 바로 뒤의 구두점은 틀린 말 덩어리 끝에 붙임 (뒤 덩어리가 「、」로 시작하지 않게)
    const lead = (post.match(/^[、。]+/) || [''])[0];
    post = post.slice(lead.length);
    // 빈칸 앞뒤를 덩어리로: 밑줄 후보는 구두점을 뺀 길이 2 이상인 덩어리
    const parts = [];
    chunksOf(pre).forEach(t => parts.push({ t }));
    const wi = parts.push({ t: wrongWord + lead, wrong: true }) - 1;
    chunksOf(post).forEach(t => parts.push({ t }));
    const cand = parts.map((p, i) => i).filter(i => i !== wi && trimPunct(parts[i].t).length >= 2);
    const pick = shuffle(cand).slice(0, 3).concat(wi).sort((a, b) => a - b);
    let answer = null;
    pick.forEach((i, n) => {
      parts[i].label = LABELS[n];
      if (i === wi) answer = LABELS[n];
    });
    // 보기는 시험 답안지처럼 A·B·C·D만 (밑줄 내용은 문장 안에 표시)
    return { answer, choices: LABELS.slice(), parts, wrongWord, right: c.a };
  }

  // 파트5 한자 표기: 히라가나(+뜻)를 보고 맞는 한자 고르기. 오답은 대상 한자를 모양 비슷한/같은 음의 한자로 바꾼 것
  const canWrite = w => w.focus && Array.isArray(w.look) && w.look.length >= 3 && w.word.includes(w.focus);
  function makeWrite(w) {
    // 같은 묶음(모양 비슷한 한자)을 먼저, 남는 자리는 같은 음의 한자로
    const grp = w.look.filter(k => (w.group || '').includes(k));
    const rest = shuffle(w.look.filter(k => !grp.includes(k)));
    const wrongs = shuffle(grp).concat(rest).slice(0, 3).map(k => w.word.replace(w.focus, k));
    return { type: 'write', answer: w.word, choices: shuffle([w.word, ...wrongs]) };
  }

  const MODES = {
    read: {
      label: '파트5',
      sub: '정답찾기 · 한자 읽기·표기',
      words: words.filter(w => !CLOZE_CATS.has(w.category) && hasKanjiReading(w)),
      deckKey: 'jpvoca.deck.v1', seenKey: 'jpvoca.seen.v1',
      // 주의해야 할 한자는 절반은 표기 문제로
      make(w) {
        if (canWrite(w) && Math.random() < 0.5) return makeWrite(w);
        return { type: 'read', answer: w.reading, choices: makeChoices(w) };
      }
    },
    error: {
      label: '파트6',
      sub: '오문정정 · 관용구·복합동사',
      words: words.filter(w => CLOZE_CATS.has(w.category) && CLOZE[w.word]),
      deckKey: 'jpvoca.deck.p6.v1', seenKey: 'jpvoca.seen.p6.v1',
      make(w) { const e = makeError(CLOZE[w.word]); return { ...e, choices: e.choices, answerText: e.choices[LABELS.indexOf(e.answer)] }; }
    },
    cloze: {
      label: '파트7',
      sub: '공란메우기 · 관용구·복합동사',
      words: words.filter(w => CLOZE_CATS.has(w.category) && CLOZE[w.word]),
      deckKey: 'jpvoca.deck.cloze.v1', seenKey: 'jpvoca.seen.cloze.v1',
      make(w) { const c = CLOZE[w.word]; return { answer: c.a, choices: shuffle([c.a, ...c.d]), sentence: c.s }; }
    }
  };
  for (const m of Object.values(MODES)) m.keys = new Set(m.words.map(keyOf));
  let mode = 'read';
  const quizzes = { read: null, error: null, cloze: null };   // 모드마다 풀던 세트를 따로 기억

  // 출제 순서 덱: 단어를 섞어 두고 앞에서부터 20개씩 꺼냄. 한 바퀴 돌기 전에는 중복 없음.
  // 이번 바퀴에서 나온 단어는 seen에 기록, 새로 추가된 단어는 남은 순서에 섞어 넣음. 앱을 닫아도 이어짐.
  function takeFromDeck(m, n) {
    const M = MODES[m];
    let deck = store.get(M.deckKey, []).filter(k => M.keys.has(k));
    let seen = new Set(store.get(M.seenKey, []).filter(k => M.keys.has(k)));
    if (deck.length || seen.size) {
      const known = new Set([...deck, ...seen]);
      const fresh = M.words.map(keyOf).filter(k => !known.has(k));
      if (fresh.length) deck = shuffle(deck.concat(fresh));
    }
    const out = [];
    while (out.length < n) {
      if (!deck.length) {
        seen = new Set(out);
        deck = shuffle(M.words.map(keyOf).filter(k => !out.includes(k)));
        if (!deck.length) break;
      }
      const k = deck.shift();
      out.push(k); seen.add(k);
    }
    store.set(M.deckKey, deck);
    store.set(M.seenKey, [...seen]);
    return out;
  }
  function newQuiz(m) {
    const M = MODES[m];
    const keys = takeFromDeck(m, Math.min(SET_SIZE, M.words.length));
    return { items: keys.map(k => ({ key: k, ...M.make(byKey.get(k)), picked: null })), graded: false };
  }
  function startQuiz() {
    quizzes[mode] = newQuiz(mode);
    renderQuiz();
    window.scrollTo(0, 0);
  }

  // 빈칸 문장: 채점 전엔 （　）, 채점 후엔 정답을 넣어서 표시
  function sentenceHtml(it, filled) {
    const [pre, post] = it.sentence.split('（　）');
    return esc(pre) + (filled ? `<u class="fill">${esc(it.answer)}</u>` : '<span class="blank">（　　）</span>') + esc(post);
  }

  // 파트6 문장: 밑줄 덩어리 앞에 (A)~(D) 표시. 채점 후엔 틀린 곳을 빨간색으로
  function errorSentenceHtml(it, graded) {
    return it.parts.map(p => {
      if (!p.label) return esc(p.t);
      const body = trimPunct(p.t), tail = p.t.slice(body.length);
      const cls = graded && p.wrong ? ' bad' : '';
      return `<span class="ul${cls}"><small>(${p.label})</small><u>${esc(body)}</u></span>${esc(tail)}`;
    }).join('');
  }

  function qCard(it, n) {
    const quiz = quizzes[mode];
    const w = byKey.get(it.key);
    const g = quiz.graded;
    const isOk = it.picked === (it.answerText || it.answer);
    const body = it.parts
      ? `<div class="qsent">${errorSentenceHtml(it, g)}</div>`
      : it.sentence
      ? `<div class="qsent">${sentenceHtml(it, g)}</div>`
      : it.type === 'write'
      ? `<div class="qtag">표기</div><div class="qword kana">${esc(w.reading)}</div><div class="qhint">${esc(w.meaning)}</div>`
      : `<div class="qtag">읽기</div><div class="qword">${esc(w.word)}</div>`;
    return `<div class="qcard${g ? (isOk ? ' is-ok' : ' is-ng') : ''}" data-q="${n}">
      <div class="qtop">
        <span class="qnum">${n + 1}${g ? `<b class="${isOk ? 'okc' : 'ngc'}">${isOk ? ' ○' : ' ×'}</b>` : ''}</span>
        <label class="fav"><input type="checkbox" data-fav="${esc(it.key)}" ${fav.has(it.key) ? 'checked' : ''}>즐겨찾기</label>
      </div>
      ${body}
      <div class="choices${it.sentence ? ' long' : ''}${it.parts ? ' abcd' : ''}">
        ${it.choices.map((c, i) => {
          let cls = '';
          if (g && c === (it.answerText || it.answer)) cls = 'ok';
          else if (g && c === it.picked) cls = 'ng';
          else if (!g && c === it.picked) cls = 'sel';
          return `<button data-n="${i}" class="${cls}" ${g ? 'disabled' : ''}>${esc(c)}</button>`;
        }).join('')}
      </div>
      ${g && it.parts ? `<div class="fix">(${it.answer}) <s>${esc(it.wrongWord)}</s> → <b>${esc(it.right)}</b></div>` : ''}
      ${g ? `<div class="ans"><span class="word">${rubyHtml(w)}</span><span class="meaning">${esc(w.meaning)}</span></div>` : ''}
    </div>`;
  }

  function renderQuiz() {
    const el = $('view-quiz');
    const M = MODES[mode];
    const switcher = `<div class="seg-ctl">${Object.entries(MODES).map(([k, v]) =>
      `<button data-qmode="${k}" class="${k === mode ? 'on' : ''}">${v.label}</button>`).join('')}</div>`;
    if (!M.words.length) { el.innerHTML = switcher + '<div class="empty">출제할 단어가 없어.</div>'; return; }
    // 문제 탭에 들어오면 시작 화면 없이 바로 출제
    if (!quizzes[mode]) quizzes[mode] = newQuiz(mode);
    const quiz = quizzes[mode];
    const size = Math.min(SET_SIZE, M.words.length);
    const total = quiz.items.length;
    const answered = quiz.items.filter(it => it.picked !== null).length;
    let head = '', foot = '';
    if (quiz.graded) {
      const ok = quiz.items.filter(it => it.picked === (it.answerText || it.answer)).length;
      head = `<div class="score">${ok} / ${total}</div><p class="score-sub">${ok < total ? `틀린 ${total - ok}개는 오답노트에 들어갔어.` : '전부 맞혔어!'}</p>`;
      foot = `<button class="btn primary next" id="startBtn">새 ${size}문제</button>`;
    } else {
      foot = `<button class="btn primary next" id="gradeBtn">채점하기 <span class="prog">(${answered} / ${total})</span></button>
        <button class="btn next2" id="startBtn">새 ${size}문제</button>`;
    }
    const guides = { read: '읽기는 한자의 요미가나, 표기는 히라가나에 맞는 한자를 골라.', error: '(A)~(D) 중에서 틀린 부분을 골라.', cloze: '（　）에 들어갈 가장 알맞은 말을 골라.' };
    const guide = !quiz.graded ? `<p class="hint">${M.sub} — ${guides[mode]}</p>` : '';
    el.innerHTML = switcher + guide + head + quiz.items.map(qCard).join('') + foot;
  }

  function updateGradeBtn() {
    const btn = $('gradeBtn');
    if (!btn) return;
    const quiz = quizzes[mode];
    const answered = quiz.items.filter(it => it.picked !== null).length;
    btn.querySelector('.prog').textContent = `(${answered} / ${quiz.items.length})`;
    delete btn.dataset.armed;
  }

  function grade() {
    const quiz = quizzes[mode];
    quiz.graded = true;
    $('toast').style.display = 'none';
    const now = Date.now();
    for (const it of quiz.items) {
      if (it.picked !== (it.answerText || it.answer)) {
        const prev = wrong[it.key] || { count: 0 };
        wrong[it.key] = { count: prev.count + 1, last: now };
      }
    }
    saveWrong();
    renderQuiz();
    window.scrollTo(0, 0);
  }

  $('view-quiz').addEventListener('click', e => {
    const mb = e.target.closest('[data-qmode]');
    if (mb) {
      if (mb.dataset.qmode !== mode) { mode = mb.dataset.qmode; $('toast').style.display = 'none'; renderQuiz(); window.scrollTo(0, 0); }
      return;
    }
    const quiz = quizzes[mode];
    const sb = e.target.closest('#startBtn');
    if (sb) {
      const picked = quiz && !quiz.graded && quiz.items.some(it => it.picked !== null);
      if (picked && !sb.dataset.armed) {
        sb.dataset.armed = '1';
        toast('지금 고른 답이 사라져. 한 번 더 누르면 새 문제로 바꿀게.');
        setTimeout(() => { delete sb.dataset.armed; }, 3000);
        return;
      }
      $('toast').style.display = 'none';
      startQuiz();
      return;
    }
    const gb = e.target.closest('#gradeBtn');
    if (gb) {
      const left = quiz.items.filter(it => it.picked === null).length;
      if (left && !gb.dataset.armed) {
        gb.dataset.armed = '1';
        toast(`아직 ${left}문제 안 골랐어. 한 번 더 누르면 채점할게.`);
        return;
      }
      grade();
      return;
    }
    const b = e.target.closest('.choices button');
    if (b && quiz && !quiz.graded) {
      const n = +b.closest('.qcard').dataset.q;
      const it = quiz.items[n];
      it.picked = it.choices[+b.dataset.n];
      b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b));
      updateGradeBtn();
    }
  });
  $('view-quiz').addEventListener('change', e => {
    const k = e.target.dataset.fav;
    if (!k) return;
    if (e.target.checked) fav.add(k); else fav.delete(k);
    saveFav();
  });

  /* ───────── 오답노트 ───────── */
  let noteMode = 'wrong';

  // 오른쪽 버튼 없이, 왼쪽으로 밀면 뒤에 '삭제'가 드러나고 확인 팝업 → OK로 삭제
  function noteRow(w) {
    const k = keyOf(w);
    const cnt = wrong[k] ? wrong[k].count : 0;
    return `<li class="swipe" data-key="${esc(k)}">
      <div class="swipe-bg">삭제</div>
      <div class="swipe-row">
        <span class="word">${rubyHtml(w)}</span>
        <div class="meaning">${esc(w.meaning)}</div>
        ${cnt ? `<span class="badge">× ${cnt}</span>` : ''}
      </div>
    </li>`;
  }

  function renderNote() {
    const el = $('view-note');
    const wrongList = Object.entries(wrong)
      .filter(([k]) => byKey.has(k))
      .sort((a, b) => b[1].count - a[1].count || b[1].last - a[1].last)
      .map(([k]) => byKey.get(k));
    const favList = words.filter(w => fav.has(keyOf(w)));
    const list = noteMode === 'wrong' ? wrongList : favList;
    el.innerHTML = `
      <div class="seg-ctl">
        <button data-mode="wrong" class="${noteMode === 'wrong' ? 'on' : ''}">틀린 단어 ${wrongList.length}</button>
        <button data-mode="fav" class="${noteMode === 'fav' ? 'on' : ''}">즐겨찾기 ${favList.length}</button>
      </div>
      ${list.length ? `<p class="hint">왼쪽으로 밀면 ${noteMode === 'wrong' ? '오답노트' : '즐겨찾기'}에서 뺄 수 있어.</p><ul>${list.map(w => noteRow(w)).join('')}</ul>`
        : `<div class="empty">${noteMode === 'wrong' ? '아직 틀린 단어가 없어.' : '즐겨찾기한 단어가 없어.<br>문제 화면에서 ☆ 즐겨찾기에 체크하면 여기 모여.'}</div>`}`;
  }

  function toggleFav(k, btn) {
    if (fav.has(k)) fav.delete(k); else fav.add(k);
    saveFav();
    if (btn) btn.textContent = fav.has(k) ? '★' : '☆';
  }

  $('view-note').addEventListener('click', e => {
    const m = e.target.closest('[data-mode]');
    if (m) { noteMode = m.dataset.mode; renderNote(); }
  });

  // 왼쪽 스와이프 (Pointer Events: 아이폰 사파리·안드로이드·PC 공통)
  const SWIPE_OPEN = 80;    // 이만큼 밀면 삭제 확인
  let sw = null;            // { li, row, x0, y0, dx, dir }
  const view = $('view-note');
  view.addEventListener('pointerdown', e => {
    const li = e.target.closest('li.swipe');
    if (!li || (e.pointerType === 'mouse' && e.button !== 0)) return;
    sw = { li, row: li.querySelector('.swipe-row'), x0: e.clientX, y0: e.clientY, dx: 0, dir: null, id: e.pointerId };
    sw.row.style.transition = 'none';
  });
  view.addEventListener('pointermove', e => {
    if (!sw || e.pointerId !== sw.id) return;
    const dx = e.clientX - sw.x0, dy = e.clientY - sw.y0;
    if (!sw.dir) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      sw.dir = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
      if (sw.dir === 'h') { try { sw.li.setPointerCapture(e.pointerId); } catch (_) {} }
    }
    if (sw.dir !== 'h') return;
    sw.dx = Math.max(-140, Math.min(0, dx));
    sw.row.style.transform = `translateX(${sw.dx}px)`;
    sw.li.classList.toggle('armed', sw.dx <= -SWIPE_OPEN);
  });
  function endSwipe(e) {
    if (!sw || (e && e.pointerId !== sw.id)) return;
    const cur = sw; sw = null;
    cur.row.style.transition = '';
    if (cur.dir === 'h' && cur.dx <= -SWIPE_OPEN) {
      cur.row.style.transform = `translateX(-${SWIPE_OPEN}px)`;
      askDelete(cur.li);
    } else {
      cur.row.style.transform = '';
      cur.li.classList.remove('armed');
    }
  }
  view.addEventListener('pointerup', endSwipe);
  view.addEventListener('pointercancel', endSwipe);

  function askDelete(li) {
    const w = byKey.get(li.dataset.key);
    const where = noteMode === 'wrong' ? '오답노트' : '즐겨찾기';
    confirmBox(`「${w ? w.word : ''}」를 ${where}에서 삭제할까?`, ok => {
      if (ok) {
        const k = li.dataset.key;
        if (noteMode === 'wrong') { delete wrong[k]; saveWrong(); }
        else { fav.delete(k); saveFav(); }
        renderNote();
      } else {
        const row = li.querySelector('.swipe-row');
        row.style.transform = '';
        li.classList.remove('armed');
      }
    });
  }

  // 확인 팝업 (브라우저 기본 confirm 대신 앱 안에서 띄움)
  function confirmBox(msg, cb) {
    const back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = `<div class="modal" role="dialog" aria-modal="true">
      <p>${esc(msg)}</p>
      <div class="modal-btns"><button class="btn" data-a="0">취소</button><button class="btn danger" data-a="1">OK</button></div>
    </div>`;
    document.body.appendChild(back);
    back.addEventListener('click', e => {
      const b = e.target.closest('[data-a]');
      if (!b && e.target !== back) return;
      back.remove();
      cb(!!b && b.dataset.a === '1');
    });
  }

  /* ───────── 시작 ───────── */
  renderList();
  // 문제는 문제 탭에 처음 들어올 때 만듦 (앱만 열어도 덱이 줄지 않게)

  // 테스트용
  window.__jpvoca = { makeChoices, words, MODES };
})();
