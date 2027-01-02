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
  const K_WRONG = 'jpvoca.wrong.v2';   // { p5|p6|p7: { key: { count, last, q(틀린 문제 그대로) } } }

  const words = (window.WORDS || []).map(w => ({ ...w }));
  const byKey = new Map(words.map(w => [keyOf(w), w]));
  const checked = new Set(store.get(K_CHECK, []));
  let wrong = store.get(K_WRONG, null);
  if (!wrong) {
    // v1 오답노트(단어만 저장) → 파트별로 옮김: 관용구·복합동사는 파트7, 나머지는 파트5
    wrong = { p5: {}, p6: {}, p7: {} };
    const old = store.get('jpvoca.wrong.v1', {});
    for (const [k, r] of Object.entries(old)) {
      const w = byKey.get(k);
      if (!w) continue;
      const part = ['숙어, 관용구', '복합동사'].includes(w.category) ? 'p7' : 'p5';
      wrong[part][k] = { count: r.count || 1, last: r.last || 0 };
    }
    store.set(K_WRONG, wrong);
  }
  try { localStorage.removeItem('jpvoca.fav.v1'); } catch (e) {}   // 예전(단어만 저장하던) 즐겨찾기 정리
  // 즐겨찾기: { '파트|단어키': { part, key, q(문제 그대로), t } }
  const K_FAV = 'jpvoca.fav.v2';
  const fav = store.get(K_FAV, {});
  const saveFav = () => store.set(K_FAV, fav);

  const saveWrong = () => store.set(K_WRONG, wrong);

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
      for (const c of [w.category || '기타', ...(w.also || [])]) {   // also: 다른 카테고리에도 같이 보이기
        if (!groups.has(c)) groups.set(c, []);
        groups.get(c).push(w);
      }
    });
    if (groups.has('문형')) {                                          // 교재(시험에 자주 출제되는 문형 30) 순서대로
      const ORDER = ['いかんによらず','かたがた','ずにはすまない','であれ','ではあるまいし','てやまない','と相まって','とあって','といえども','といえば','ときたら','としても','とみえて','ないではおかない','ないものでもない','にあたらない','にかたくない','にこたえて','にたえない','にひきかえ','はおろか','もさることながら','ようにも','を皮切りに','を禁じえない','をはじめとして','をもとにして','をものともせず','を余儀なくされる','んがために'];
      groups.get('문형').sort((a, b) => ORDER.indexOf(a.word) - ORDER.indexOf(b.word));
    }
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
      const ws = words.filter(w => (w.category || '기타') === head.dataset.cat || (w.also || []).includes(head.dataset.cat));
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
     파트5(정답찾기: 읽기·표기) / 파트6(오문정정) / 파트7(공란메우기).
     20문제를 세로로 출제. 보기를 누르면 바로 정답·오답과 해설이 그 문제 아래에 나옴.
     틀린 문제는 그 자리에서 오답노트(파트별)에 들어감. */
  const SET_SIZE = 20;
  const CLOZE_CATS = new Set(['숙어, 관용구', '복합동사']);
  const CLOZE = window.CLOZE || {};
  const SAME = window.SAME || {};
  const P5 = window.P5 || {};
  const USAGE = window.USAGE || {};    // 파트5 용법 문제: { 표현: { 용법: [예문{밑줄}] } }
  const USAGE_NEAR = window.USAGE_NEAR || {};
  const ulHtml = x => esc(x).replace(/\{([^}]*)\}/, '<u>$1</u>');
  // 밑줄 친 말과 같은 용법으로 쓰인 문장 고르기 (JPT 파트5 116~119번 유형)
  function makeUsage(w) {
    const m = USAGE[w.word], labs = Object.keys(m);
    const lab = labs[Math.floor(Math.random() * labs.length)];
    const [target, right] = shuffle(m[lab].slice());
    const near = new Set((USAGE_NEAR[w.word] || []).filter(g => g.includes(lab)).flat());
    const others = shuffle(labs.filter(l => l !== lab && !near.has(l)));
    const wrongs = [], labels = { [right]: lab };
    // 다른 용법에서 한 문장씩 (용법이 3개가 안 되면 같은 용법에서 다른 문장으로 채움)
    for (let i = 0; wrongs.length < 3 && i < 12; i++) {
      const l = others[i % others.length];
      const cand = m[l].filter(x => !wrongs.includes(x));
      if (!cand.length) continue;
      const x = cand[Math.floor(Math.random() * cand.length)];
      wrongs.push(x); labels[x] = l;
    }
    return { type: 'usage', sentence: target, targetLabel: lab, answer: right, choices: shuffle([right, ...wrongs]), labels };
  }
  const P6Q = window.P6Q || {};        // 파트6 직접 작성 문제(JPT형)
  const P7 = window.P7 || {};          // 파트7 직접 작성 문제(JPT형)          // 파트5 예문(밑줄) + 표기 오답      // 파트5 같은 의미 찾기
  const PART_OF = { read: 'p5', error: 'p6', cloze: 'p7' };
  // 한자 읽기를 묻는 문제라서, 히라가나로만 된 단어는 출제에서 뺌
  const hasKanjiReading = w => segsOf(w).some(s => s.length > 1 && s[1] && /[\u4e00-\u9fff々]/.test(s[0]));

  /* ── 파트6(오문정정) ──
     예문 한 군데를 틀리게 만들고, 그곳과 다른 세 덩어리에 (A)~(D) 밑줄. 틀리게 만드는 방법 3가지:
       어휘: 빈칸 자리에 다른 동사(cloze 오답)   腕を振るう → 腕を焼いた
       조사: 관용구 속 조사를 바꿈               軌道に乗る → 軌道を乗った
       활용: 빈칸 동사의 て형·た형을 틀리게      見込んで → 見込みて / 立て替えた → 立て替えった  */
  const LABELS = ['A', 'B', 'C', 'D'];
  // 문장을 조사·구두점 뒤에서 끊어 밑줄 칠 덩어리로 나눔 (구두점은 앞 덩어리에 붙임)
  function chunksOf(str) {
    const re = /.+?(?:から|まで|ので|のに|ても|では|には|とは|より|て|で|は|が|を|に|と|も|へ|の|、|。)[、。]*|.+$/g;
    const out = [];
    for (const c of (str.match(re) || []).filter(Boolean)) {
      // 덩어리가 조사로 시작하면(こと｜を… 처럼 잘못 끊긴 경우) 그 조사는 앞 덩어리 끝으로 옮김
      const m = out.length && c.match(/^([をがにではもへの])(.+)$/);
      if (m) { out[out.length - 1] += m[1]; out.push(m[2]); continue; }
      const prev = out[out.length - 1];
      // 동사 중간에서 잘린 경우 붙임: 見落と｜して → 見落として, 立て｜る → 立てる (한 글자짜리 덩어리도 앞에 붙임)
      if (prev && ((/と$/.test(prev) && /^[しすせさ]/.test(c)) || c.replace(/[、。]+$/, '').length <= 1)) { out[out.length - 1] += c; continue; }
      out.push(c);
    }
    return out;
  }
  const trimPunct = t => t.replace(/[、。]+$/, '');
  const PARTICLE_SWAP = { が: 'を', を: 'に', に: 'を', で: 'に' };

  // 관용구 안의 「명사+조사」를 찾아 조사만 바꾼 틀린 형태 (気が済む → 気を済む)
  function particleError(w, pre, answer) {
    if (/^(した|する|して)$/.test(answer)) return null;          // 雨宿りをする → 雨宿りにする는 말이 돼서 제외
    const m = w.word.match(/^(.+?)([がをにで])/);
    if (!m) return null;
    const noun = m[1], p = m[2];
    const idx = pre.lastIndexOf(noun + p);
    if (idx < 0) return null;
    const next = pre.charAt(idx + noun.length + 1);
    if (/[はもの]/.test(next)) return null;                       // その手には → 手をは 같은 건 제외
    return { idx, len: noun.length + 1, wrong: noun + PARTICLE_SWAP[p], right: noun + p };
  }

  // 빈칸 정답(동사)의 て형·た형을 일본어 학습자가 자주 틀리는 형태로 (見込んで → 見込みて)
  function conjError(w, a) {
    if (/(かった|くて|して|した)$/.test(a)) return null;          // 형용사·する·す동사는 제외
    const last = w.reading.slice(-1);
    let m;
    if ((m = a.match(/ん([でだ])$/)) && 'むぶぬ'.includes(last))
      return a.slice(0, -2) + { む: 'み', ぶ: 'び', ぬ: 'に' }[last] + (m[1] === 'で' ? 'て' : 'た');
    if ((m = a.match(/っ([てた])$/)) && 'うつる'.includes(last))
      return a.slice(0, -2) + { う: 'い', つ: 'ち', る: 'り' }[last] + m[1];
    if ((m = a.match(/い([てた])$/)) && last === 'く') return a.slice(0, -2) + 'き' + m[1];
    if ((m = a.match(/い([でだ])$/)) && last === 'ぐ') return a.slice(0, -2) + 'ぎ' + (m[1] === 'で' ? 'て' : 'た');
    // 1단 동사(…える·…いる): 見て → 見って, 立て替えた → 立て替えった
    if ((m = a.match(/([えけげせぜてでねへべぺめれいきぎじちにびみりら])([てた])$/)) && last === 'る')
      return a.slice(0, -1) + 'っ' + m[2];
    return null;
  }

  function makeError(w) {
    const c = CLOZE[w.word];
    let [pre, post] = c.s.split('（　）');
    const lead = (post.match(/^[をがにではもへの]*[、。]*/) || [''])[0];   // 빈칸 바로 뒤 조사·구두점은 빈칸 덩어리에 붙임
    post = post.slice(lead.length);
    // 문장 다른 곳의 오류(cloze.js e: [바른, 틀린, 종류]) — 정답 위치가 관용구 자리로 쏠리지 않게 3분의 2는 이쪽
    if (Array.isArray(c.e) && c.e.length && Math.random() < 2 / 3) return sentenceError(c, c.e[Math.floor(Math.random() * c.e.length)]);
    const kinds = [{ kind: 'vocab' }];
    const pe = particleError(w, pre, c.a);
    if (pe) kinds.push({ kind: 'particle', pe });
    const ce = conjError(w, c.a);
    if (ce && ce !== c.a) kinds.push({ kind: 'conj', ce });
    const k = kinds[Math.floor(Math.random() * kinds.length)];

    const parts = [];
    let wi, fixFrom, fixTo;
    if (k.kind === 'particle') {
      chunksOf(pre.slice(0, k.pe.idx)).forEach(t => parts.push({ t }));
      wi = parts.push({ t: k.pe.wrong, wrong: true }) - 1;
      chunksOf(pre.slice(k.pe.idx + k.pe.len)).forEach(t => parts.push({ t }));
      parts.push({ t: c.a + lead });
      fixFrom = k.pe.wrong; fixTo = k.pe.right;
    } else {
      const bad = k.kind === 'conj' ? k.ce : c.d[Math.floor(Math.random() * c.d.length)];
      chunksOf(pre).forEach(t => parts.push({ t }));
      wi = parts.push({ t: bad + lead, wrong: true }) - 1;
      fixFrom = bad; fixTo = c.a;
    }
    chunksOf(post).forEach(t => parts.push({ t }));
    const cand = parts.map((p, i) => i).filter(i => i !== wi && trimPunct(parts[i].t).length >= 2);
    const pick = shuffle(cand).slice(0, 3).concat(wi).sort((a, b) => a - b);
    let answer = null;
    pick.forEach((i, n) => { parts[i].label = LABELS[n]; if (i === wi) answer = LABELS[n]; });
    return { type: 'error', kind: k.kind, answer, choices: LABELS.slice(), parts, fixFrom, fixTo,
             right: c.s.replace('（　）', c.a) };
  }

  function sentenceError(c, [right, bad, label]) {
    const full = c.s.replace('（　）', c.a);
    const i = full.indexOf(right);
    const pre = full.slice(0, i);
    let post = full.slice(i + right.length);
    const lead = (post.match(/^[をがにではもへの]*[、。]*/) || [''])[0];
    post = post.slice(lead.length);
    const parts = [];
    chunksOf(pre).forEach(t => parts.push({ t }));
    const wi = parts.push({ t: bad + lead, wrong: true }) - 1;
    chunksOf(post).forEach(t => parts.push({ t }));
    const cand = parts.map((p, i) => i).filter(i => i !== wi && trimPunct(parts[i].t).length >= 2);
    const pick = shuffle(cand).slice(0, 3).concat(wi).sort((a, b) => a - b);
    let answer = null;
    pick.forEach((i, n) => { parts[i].label = LABELS[n]; if (i === wi) answer = LABELS[n]; });
    return { type: 'error', kind: 'sentence', kindLabel: label, answer, choices: LABELS.slice(), parts,
             fixFrom: bad, fixTo: right, right: full };
  }

  // 파트5 한자 표기: 히라가나(+뜻)를 보고 맞는 한자 고르기. 같은 묶음 한자 먼저, 남는 자리는 같은 음의 한자
  const canWrite = w => w.focus && Array.isArray(w.look) && w.look.length >= 3 && w.word.includes(w.focus);
  function makeWrite(w) {
    const grp = w.look.filter(k => (w.group || '').includes(k));
    const rest = shuffle(w.look.filter(k => !grp.includes(k)));
    const wrongs = shuffle(grp).concat(rest).slice(0, 3).map(k => w.word.replace(w.focus, k));
    return { type: 'write', answer: w.word, choices: shuffle([w.word, ...wrongs]) };
  }

  const MODES = {
    read: {
      label: '파트5', sub: '정답찾기 · 읽기·표기·같은 의미',
      guide: '읽기는 한자의 요미가나, 표기는 히라가나에 맞는 한자를 골라.',
      words: words.filter(w => SAME[w.word] || USAGE[w.word] || (P5[w.word] && !CLOZE_CATS.has(w.category) && hasKanjiReading(w))),
      deckKey: 'jpvoca.deck.v1', seenKey: 'jpvoca.seen.v1',
      make(w) {
        if (USAGE[w.word]) return makeUsage(w);
        const sm = SAME[w.word];                                 // 같은 의미 표현: 밑줄 친 부분과 뜻이 같은 것 고르기
        if (sm) return { type: 'same', answer: sm.a, choices: shuffle([sm.a, ...sm.d]), sentence: sm.s };                                                  // 읽기 문제만 (표기 문제는 뜻을 보면 한국 한자로 풀려서 뺌)
        // JPT처럼 예문 속 밑줄: 한자 → 읽기 고르기, 또는 히라가나 → 한자 고르기(뜻은 안 보여 줌)
        const p = P5[w.word];
        if (p && p.w && Math.random() < 0.5)
          return { type: 'write', answer: w.word, choices: shuffle([w.word, ...p.w]), sentence: p.s };
        return { type: 'read', answer: w.reading, choices: makeChoices(w), sentence: p ? p.s : undefined };
      }
    },
    error: {
      label: '파트6', sub: '오문정정',
      guide: '(A)~(D) 중에서 틀린 부분을 골라. 조사·접속 표현·부사·문말·활용·어휘가 섞여 나와.',
      words: words.filter(w => P6Q[w.word] || (CLOZE_CATS.has(w.category) && CLOZE[w.word])),
      deckKey: 'jpvoca.deck.p6.v1', seenKey: 'jpvoca.seen.p6.v1',
      make(w) {                                                  // 직접 작성한 JPT형 문제에서 하나
        const list = P6Q[w.word];
        if (!list) return makeError(w);
        const q = list[Math.floor(Math.random() * list.length)];
        return { type: 'error', answer: q.answer, choices: LABELS.slice(), parts: q.parts.map(p => ({ ...p })),
                 fixFrom: q.fixFrom, fixTo: q.fixTo, kindLabel: q.kindLabel, right: q.right };
      }
    },
    cloze: {
      label: '파트7', sub: '공란메우기',
      guide: '（　）에 들어갈 가장 알맞은 말을 골라.',
      words: words.filter(w => P7[w.word] || (CLOZE_CATS.has(w.category) && CLOZE[w.word])),
      deckKey: 'jpvoca.deck.cloze.v1', seenKey: 'jpvoca.seen.cloze.v1',
      make(w) {                                                  // 관용구 자리 빈칸 + 문법·부사·경어 등 빈칸(JPT형) 중 하나
        const pool = [...(P7[w.word] || [])];
        if (CLOZE[w.word]) pool.push({ ...CLOZE[w.word], k: '어휘' });
        const c = pool[Math.floor(Math.random() * pool.length)];
        return { type: 'cloze', answer: c.a, choices: shuffle([c.a, ...c.d]), sentence: c.s, kindLabel: c.k };
      }
    }
  };
  for (const m of Object.values(MODES)) m.keys = new Set(m.words.map(keyOf));
  let mode = 'read';
  const quizzes = { read: null, error: null, cloze: null };     // 모드마다 풀던 세트를 따로 기억

  // 출제 순서 덱: 섞어 두고 앞에서부터 20개씩. 한 바퀴 돌기 전에는 중복 없음, 새 단어는 남은 순서에 섞어 넣음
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
    return { items: keys.map(k => ({ key: k, ...M.make(byKey.get(k)), picked: null })) };
  }
  function startQuiz() {
    quizzes[mode] = newQuiz(mode);
    renderQuiz();
    window.scrollTo(0, 0);
  }

  /* ── 문제·해설 그리기 (문제 카드와 오답노트가 같이 씀) ── */
  function blankSentence(s, fill) {
    const [pre, post] = s.split('（　）');
    return esc(pre) + (fill != null ? `<u class="fill">${esc(fill)}</u>` : '<span class="blank">（　　）</span>') + esc(post);
  }
  function errorSentence(it, done) {
    return it.parts.map(p => {
      if (!p.label) return esc(p.t);
      const body = trimPunct(p.t), tail = p.t.slice(body.length);
      return `<span class="ul${done && p.wrong ? ' bad' : ''}"><small>(${p.label})</small><u>${esc(body)}</u></span>${esc(tail)}`;
    }).join('');
  }
  // 문제 본문
  function questionHtml(it, w, done) {
    if (it.type === 'error') return `<div class="qsent">${errorSentence(it, done)}</div>`;
    if (it.type === 'cloze') return `<div class="qsent">${blankSentence(it.sentence, done ? it.answer : null)}</div>`;
    if (it.type === 'usage') return `<div class="qtag">용법</div><div class="qsent">${ulHtml(it.sentence)}</div>`;
    if (it.type === 'same') return `<div class="qtag">같은 의미</div><div class="qsent">${esc(it.sentence).replace(/\{([^}]*)\}/, '<u>$1</u>')}</div>`;
    if (it.sentence && (it.type === 'read' || it.type === 'write')) {
      const shown = it.type === 'write' ? w.reading : w.word;
      return `<div class="qtag">${it.type === 'write' ? '표기' : '읽기'}</div><div class="qsent">${esc(it.sentence).replace(/\{[^}]*\}/, `<u>${esc(shown)}</u>`)}</div>`;
    }
    if (it.type === 'write') return `<div class="qtag">표기</div><div class="qword kana">${esc(w.reading)}</div><div class="qhint">${esc(w.meaning)}</div>`;
    return `<div class="qtag">읽기</div><div class="qword">${esc(w.word)}</div>`;
  }
  const KIND_LABEL = { vocab: '어휘 오류', particle: '조사 오류', conj: '활용 오류' };
  // 해설
  function explainHtml(it, w) {
    const ok = it.picked === it.answer;
    let body = '';
    if (it.type === 'error') {
      body += `<div class="ex-line"><span class="ex-tag">${esc(it.kindLabel || KIND_LABEL[it.kind] || '')}</span> (${it.answer}) <s>${esc(it.fixFrom)}</s> → <b>${esc(it.fixTo)}</b></div>`;
      body += `<div class="ex-sent">${esc(it.right)}</div>`;
    } else if (it.type === 'usage') {
      body += `<div class="ex-line"><span class="ex-tag">밑줄</span> ${esc(it.targetLabel)}</div>`;
      body += it.choices.map(c => `<div class="ex-line${c === it.answer ? ' ex-right' : ''}">${c === it.answer ? '○' : '・'} ${ulHtml(c)} <small>— ${esc(it.labels[c] || '')}</small></div>`).join('');
      return `<div class="explain ${ok ? 'ok' : 'ng'}"><div class="verdict">${ok ? '정답!' : '오답'}</div>${body}</div>`;
    } else if (it.type === 'same') {
      if (!ok && it.picked) body += `<div class="ex-line">고른 답 <s>${esc(it.picked)}</s> → 정답 <b>${esc(it.answer)}</b></div>`;
      body += `<div class="ex-sent">${esc(it.sentence.replace(/\{[^}]*\}/, it.answer))}</div>`;
    } else if (it.type === 'cloze') {
      if (it.kindLabel) body += `<div class="ex-line"><span class="ex-tag">${esc(it.kindLabel)}</span> ${esc(it.sentence.replace('（　）', it.answer))}</div>`;
      if (!ok && it.picked) body += `<div class="ex-line">고른 답 <s>${esc(it.picked)}</s> → 정답 <b>${esc(it.answer)}</b></div>`;
    } else {
      if (!ok && it.picked) body += `<div class="ex-line">고른 답 <s>${esc(it.picked)}</s> → 정답 <b>${esc(it.answer)}</b></div>`;
      if (w.focus && w.group) {
        const g = [...w.group].map(k => `${esc(k)} <small>${esc((window.KANJI[k] || [''])[0])}</small>`).join(' · ');
        body += `<div class="ex-line ex-group">헷갈리는 한자: ${g}</div>`;
      }
    }
    body += `<div class="ans"><span class="word">${rubyHtml(w)}</span><span class="meaning">${esc(w.meaning)}${w.note ? `<span class="note">${esc(w.note)}</span>` : ''}</span></div>`;
    return `<div class="explain ${ok ? 'ok' : 'ng'}"><div class="verdict">${ok ? '정답!' : '오답'}</div>${body}</div>`;
  }
  function choicesHtml(it, done) {
    return `<div class="choices${it.type === 'cloze' || it.type === 'same' ? ' long' : ''}${it.type === 'usage' ? ' long rows' : ''}${it.type === 'error' ? ' abcd' : ''}">
      ${it.choices.map((c, i) => {
        let cls = '';
        if (done && c === it.answer) cls = 'ok';
        else if (done && c === it.picked) cls = 'ng';
        return `<button data-n="${i}" class="${cls}" ${done ? 'disabled' : ''}>${it.type === 'usage' ? ulHtml(c) : esc(c)}</button>`;
      }).join('')}
    </div>`;
  }

  function qCard(it, n) {
    const w = byKey.get(it.key);
    const done = it.picked !== null;
    const isOk = it.picked === it.answer;
    return `<div class="qcard${done ? (isOk ? ' is-ok' : ' is-ng') : ''}" data-q="${n}">
      <div class="qtop"><span class="qnum">${n + 1}${done ? `<b class="${isOk ? 'okc' : 'ngc'}">${isOk ? ' ○' : ' ×'}</b>` : ''}</span>${starHtml(PART_OF[mode], it.key)}</div>
      ${questionHtml(it, w, done)}
      ${choicesHtml(it, done)}
      ${done ? explainHtml(it, w) : ''}
    </div>`;
  }

  function footHtml() {
    const quiz = quizzes[mode];
    const total = quiz.items.length;
    const answered = quiz.items.filter(it => it.picked !== null).length;
    const ok = quiz.items.filter(it => it.picked === it.answer).length;
    const size = Math.min(SET_SIZE, MODES[mode].words.length);
    const summary = answered === total
      ? `<div class="score">${ok} / ${total}</div><p class="score-sub">${ok < total ? `틀린 ${total - ok}문제는 오답노트 「${MODES[mode].label}」에 들어갔어.` : '전부 맞혔어!'}</p>`
      : `<p class="prog-line">${answered} / ${total} 풀었어 · 맞은 수 ${ok}</p>`;
    return `<div id="quizFoot">${summary}<button class="btn primary next" id="startBtn">새 ${size}문제</button></div>`;
  }

  function renderQuiz() {
    const el = $('view-quiz');
    const M = MODES[mode];
    const switcher = `<div class="seg-ctl">${Object.entries(MODES).map(([k, v]) =>
      `<button data-qmode="${k}" class="${k === mode ? 'on' : ''}">${v.label}</button>`).join('')}</div>`;
    if (!M.words.length) { el.innerHTML = switcher + '<div class="empty">출제할 단어가 없어.</div>'; return; }
    if (!quizzes[mode]) quizzes[mode] = newQuiz(mode);        // 탭에 들어오면 시작 화면 없이 바로 출제
    el.innerHTML = switcher + quizzes[mode].items.map(qCard).join('') + footHtml();
  }

  function answer(n, choice) {
    const quiz = quizzes[mode];
    const it = quiz.items[n];
    if (it.picked !== null) return;
    it.picked = choice;
    if (it.picked !== it.answer) addWrong(PART_OF[mode], it);
    // 그 문제 카드와 아래 진행 상황만 다시 그림 (스크롤 위치 유지)
    const card = $('view-quiz').querySelector(`.qcard[data-q="${n}"]`);
    if (card) card.outerHTML = qCard(it, n);
    const foot = $('quizFoot');
    if (foot) foot.outerHTML = footHtml();
  }

  $('view-quiz').addEventListener('click', e => {
    const mb = e.target.closest('[data-qmode]');
    if (mb) {
      if (mb.dataset.qmode !== mode) { mode = mb.dataset.qmode; renderQuiz(); window.scrollTo(0, 0); }
      return;
    }
    if (e.target.closest('#startBtn')) { startQuiz(); return; }
    const st = e.target.closest('.star');
    if (st) {
      const it = quizzes[mode].items[+st.closest('.qcard').dataset.q];
      toggleFav(PART_OF[mode], it.key, it);
      st.outerHTML = starHtml(PART_OF[mode], it.key);
      return;
    }
    const b = e.target.closest('.choices button');
    if (b && !b.disabled) {
      const n = +b.closest('.qcard').dataset.q;
      answer(n, quizzes[mode].items[n].choices[+b.dataset.n]);
    }
  });

  /* ───────── 오답노트 ─────────
     탭: 파트5·6·7(틀린 문제) + 즐겨찾기. 문제를 그대로 보관해서 문제 탭과 똑같이 다시 풀 수 있음.
     같은 문제를 또 틀리면 횟수만 늘고 문제는 최신 것으로. 행을 왼쪽으로 밀면 확인 팝업 → OK로 삭제. */
  let noteMode = 'p5';
  const NOTE_TABS = { p5: '파트5', p6: '파트6', p7: '파트7', fav: '즐겨찾기' };

  const snapshot = it => { const q = { ...it }; delete q.key; delete q.picked; return q; };
  function addWrong(part, it) {
    const box = wrong[part] || (wrong[part] = {});
    const prev = box[it.key] || { count: 0 };
    box[it.key] = { count: prev.count + 1, last: Date.now(), q: snapshot(it) };
    saveWrong();
  }

  // 즐겨찾기 별 (문제 카드 오른쪽 위)
  const favId = (part, key) => part + '|' + key;
  function starHtml(part, key) {
    const on = !!fav[favId(part, key)];
    return `<button class="star${on ? ' on' : ''}" data-part="${part}" aria-pressed="${on}" aria-label="즐겨찾기">${on ? '★' : '☆'}</button>`;
  }
  function toggleFav(part, key, it) {
    const id = favId(part, key);
    if (fav[id]) delete fav[id];
    else fav[id] = { part, key, q: snapshot(it), t: Date.now() };
    saveFav();
  }

  // 오답노트에서 다시 푼 답 (앱을 켜 있는 동안만 기억 — 다시 열면 또 풀 수 있게 초기화)
  const retry = {};
  // 목록 한 줄: tab=지금 탭, part=문제가 나온 파트, rec={q, count?}
  function noteItemHtml(tab, part, key, rec) {
    const w = byKey.get(key);
    const rid = tab + '|' + part + '|' + key;
    let body;
    if (rec.q) {
      const it = { ...rec.q, key, picked: retry[rid] ?? null };
      const done = it.picked !== null;
      body = `${questionHtml(it, w, done)}${choicesHtml(it, done)}${done ? explainHtml(it, w) : ''}`;
    } else {
      // 예전 버전에서 옮겨 온 기록(문제 모양이 없음): 단어와 뜻만
      body = `<div class="ans"><span class="word">${rubyHtml(w)}</span><span class="meaning">${esc(w.meaning)}</span></div>`;
    }
    const left = tab === 'fav' ? `<span class="part-tag">${NOTE_TABS[part]}</span>` : (rec.count ? `<span class="badge">× ${rec.count}</span>` : '<span></span>');
    return `<li class="swipe" data-key="${esc(key)}" data-part="${part}">
      <div class="swipe-bg">삭제</div>
      <div class="swipe-row note-card">
        <div class="note-top">${left}${rec.q ? starHtml(part, key) : ''}</div>
        ${body}
      </div>
    </li>`;
  }

  function noteEntries(tab) {
    if (tab === 'fav') return Object.values(fav).filter(f => byKey.has(f.key)).sort((a, b) => b.t - a.t)
      .map(f => ({ part: f.part, key: f.key, rec: f }));
    return Object.entries(wrong[tab] || {}).filter(([key]) => byKey.has(key))
      .sort((a, b) => b[1].last - a[1].last).map(([key, rec]) => ({ part: tab, key, rec }));
  }

  function renderNote() {
    const el = $('view-note');
    const cur = noteEntries(noteMode);
    el.innerHTML = `
      <div class="seg-ctl">${Object.entries(NOTE_TABS).map(([k, v]) =>
        `<button data-mode="${k}" class="${k === noteMode ? 'on' : ''}">${v}</button>`).join('')}</div>
      ${cur.length
        ? `<ul class="note-list">${cur.map(x => noteItemHtml(noteMode, x.part, x.key, x.rec)).join('')}</ul>`
        : `<div class="empty">${noteMode === 'fav' ? '즐겨찾기한 문제가 없어.' : '틀린 문제가 없어.'}</div>`}`;
  }

  const recOf = (tab, part, key) => tab === 'fav' ? fav[favId(part, key)] : (wrong[tab] || {})[key];

  $('view-note').addEventListener('click', e => {
    const m = e.target.closest('[data-mode]');
    if (m) { noteMode = m.dataset.mode; renderNote(); return; }
    const li = e.target.closest('li.swipe');
    if (!li) return;
    const key = li.dataset.key, part = li.dataset.part;
    // 별: 즐겨찾기 켜고 끄기 (즐겨찾기 탭에서 끄면 목록에서 빠짐)
    const st = e.target.closest('.star');
    if (st) {
      const rec = recOf(noteMode, part, key);
      if (rec && rec.q) toggleFav(part, key, { ...rec.q, key });
      if (noteMode === 'fav') renderNote(); else st.outerHTML = starHtml(part, key);
      return;
    }
    // 다시 풀기: 문제 탭과 똑같이 누르면 바로 정답·해설. 틀리면 그 파트 오답노트에 기록(횟수 +1)
    const b = e.target.closest('.choices button');
    if (b && !b.disabled) {
      const rec = recOf(noteMode, part, key);
      if (!rec || !rec.q) return;
      const picked = rec.q.choices[+b.dataset.n];
      retry[noteMode + '|' + part + '|' + key] = picked;
      if (picked !== rec.q.answer) addWrong(part, { ...rec.q, key });
      li.outerHTML = noteItemHtml(noteMode, part, key, recOf(noteMode, part, key) || rec);
    }
  });

  // 왼쪽 스와이프 (Pointer Events: 아이폰 사파리·안드로이드·PC 공통)
  const SWIPE_OPEN = 80;
  let sw = null;
  const view = $('view-note');
  view.addEventListener('pointerdown', e => {
    const li = e.target.closest('li.swipe');
    if (!li || (e.pointerType === 'mouse' && e.button !== 0) || e.target.closest('.choices button, .star')) return;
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
    const k = li.dataset.key, part = li.dataset.part, w = byKey.get(k);
    confirmBox(`「${w ? w.word : ''}」 문제를 ${NOTE_TABS[noteMode]}에서 삭제할까?`, ok => {
      if (ok) {
        if (noteMode === 'fav') { delete fav[favId(part, k)]; saveFav(); }
        else { if (wrong[noteMode]) delete wrong[noteMode][k]; saveWrong(); }
        renderNote();
      } else {
        li.querySelector('.swipe-row').style.transform = '';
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
  /* ───────── 검색 ─────────
     로마자(요미가나)·히라가나·가타카나·한자로 입력 → 후보(내 단어장 먼저, 그다음 JMdict) → 누르면 설명 + 네이버 사전 링크 */
  const ROMA = {
    a:'あ',i:'い',u:'う',e:'え',o:'お',ka:'か',ki:'き',ku:'く',ke:'け',ko:'こ',ga:'が',gi:'ぎ',gu:'ぐ',ge:'げ',go:'ご',
    sa:'さ',si:'し',shi:'し',su:'す',se:'せ',so:'そ',za:'ざ',zi:'じ',ji:'じ',zu:'ず',ze:'ぜ',zo:'ぞ',
    ta:'た',ti:'ち',chi:'ち',tu:'つ',tsu:'つ',te:'て',to:'と',da:'だ',di:'ぢ',du:'づ',de:'で',do:'ど',
    na:'な',ni:'に',nu:'ぬ',ne:'ね',no:'の',ha:'は',hi:'ひ',hu:'ふ',fu:'ふ',he:'へ',ho:'ほ',
    ba:'ば',bi:'び',bu:'ぶ',be:'べ',bo:'ぼ',pa:'ぱ',pi:'ぴ',pu:'ぷ',pe:'ぺ',po:'ぽ',
    ma:'ま',mi:'み',mu:'む',me:'め',mo:'も',ya:'や',yu:'ゆ',yo:'よ',ra:'ら',ri:'り',ru:'る',re:'れ',ro:'ろ',
    la:'ら',li:'り',lu:'る',le:'れ',lo:'ろ',wa:'わ',wo:'を',"n'":'ん',
    kya:'きゃ',kyu:'きゅ',kyo:'きょ',gya:'ぎゃ',gyu:'ぎゅ',gyo:'ぎょ',sha:'しゃ',shu:'しゅ',sho:'しょ',she:'しぇ',
    sya:'しゃ',syu:'しゅ',syo:'しょ',ja:'じゃ',ju:'じゅ',jo:'じょ',je:'じぇ',jya:'じゃ',jyu:'じゅ',jyo:'じょ',zya:'じゃ',zyu:'じゅ',zyo:'じょ',
    cha:'ちゃ',chu:'ちゅ',cho:'ちょ',che:'ちぇ',tya:'ちゃ',tyu:'ちゅ',tyo:'ちょ',nya:'にゃ',nyu:'にゅ',nyo:'にょ',
    hya:'ひゃ',hyu:'ひゅ',hyo:'ひょ',bya:'びゃ',byu:'びゅ',byo:'びょ',pya:'ぴゃ',pyu:'ぴゅ',pyo:'ぴょ',
    mya:'みゃ',myu:'みゅ',myo:'みょ',rya:'りゃ',ryu:'りゅ',ryo:'りょ',fa:'ふぁ',fi:'ふぃ',fe:'ふぇ',fo:'ふぉ',
    thi:'てぃ',dhi:'でぃ',xtu:'っ',ltu:'っ',xya:'ゃ',xyu:'ゅ',xyo:'ょ','-':'ー'
  };
  // 로마자 → 히라가나. 끝에 남은 자음(입력 중)은 rest로 돌려줌
  function toKana(src) {
    const s = src.toLowerCase();
    let out = '', i = 0;
    while (i < s.length) {
      const c = s[i];
      if (c === 'n' && s[i + 1] === 'n') { out += 'ん'; i += 'aiueoy'.includes(s[i + 2] || 'x') ? 1 : 2; continue; }   // onna→おんな, konn→こん
      if (c === 'n' && (i + 1 === s.length ? false : !'aiueoy\''.includes(s[i + 1]))) { out += 'ん'; i++; continue; }
      if (c === s[i + 1] && /[bcdfghjkmpqrstvwxyz]/.test(c)) { out += 'っ'; i++; continue; }
      let hit = false;
      for (let L = 3; L >= 1; L--) {
        const k = s.slice(i, i + L);
        if (ROMA[k]) { out += ROMA[k]; i += L; hit = true; break; }
      }
      if (hit) continue;
      if (c === 'n' && i + 1 === s.length) { out += 'ん'; i++; continue; }   // 끝의 n은 ん으로
      if (/[a-z]/.test(c)) return { kana: out, rest: s.slice(i) };   // 아직 입력 중인 자음
      out += c; i++;
    }
    return { kana: out, rest: '' };
  }
  const hira = x => x.replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));

  let dictReady = null;
  function loadDict() {
    if (!dictReady) dictReady = new Promise(res => {
      const sc = document.createElement('script');
      sc.src = 'dict.js?v=27'; sc.onload = () => res(window.DICT || []); sc.onerror = () => res([]);
      document.head.appendChild(sc);
    });
    return dictReady;
  }
  let dictRows = [], dictIdx = null;
  function search(raw) {
    const q = raw.trim();
    if (!q) return [];
    const { kana } = /[a-z]/i.test(q) ? toKana(q) : { kana: q };
    const key = hira(kana), text = q;
    const out = [], seen = new Set();
    const score = (r, w) => (hira(r) === key || w === text ? 0 : 1) * 100 + r.length;
    // 내 단어장
    for (const w of words) {
      const r = hira(w.reading);
      if ((key && r.startsWith(key)) || w.word.startsWith(text)) {
        out.push({ mine: true, w, word: w.word, reading: w.reading, mean: w.meaning, s: score(w.reading, w.word) - 1000 });
        seen.add(w.word + '|' + w.reading);
      }
    }
    // JMdict
    for (const [kj, r, m] of dictRows) {
      const forms = kj ? kj.split(',') : [r];
      const hr = hira(r);
      if ((key && hr.startsWith(key)) || forms.some(f => f.startsWith(text))) {
        const word = forms[0];
        if (seen.has(word + '|' + r)) continue;
        out.push({ mine: false, word, forms, reading: r, mean: m, s: score(r, word) });
        if (out.length > 400) break;
      }
    }
    return out.sort((a, b) => a.s - b.s).slice(0, 40);
  }
  let cands = [];
  function renderCands() {
    const q = $('q').value;
    const t = /[a-z]/i.test(q) ? toKana(q) : null;
    $('qkana').textContent = t ? t.kana + (t.rest || '') : '';
    cands = search(q);
    $('cands').innerHTML = cands.map((c, i) => `<li data-i="${i}"><span class="w">${esc(c.word)}</span><span class="r">${c.word !== c.reading ? esc(c.reading) : ''}</span>${c.mine ? '<span class="mine">단어장</span>' : ''}<span class="m">${esc(c.mean.split(' / ')[0])}</span></li>`).join('')
      || (q.trim() ? '<li class="none">찾는 단어가 없어.</li>' : '');
    $('detail').innerHTML = '';
  }
  function showDetail(c) {
    const naver = 'https://ja.dict.naver.com/#/search?query=' + encodeURIComponent(c.word);
    let body;
    if (c.mine) {
      const w = c.w;
      body = `<div class="dw">${rubyHtml(w)}</div>
        <div class="dm">${esc(w.meaning)}</div>
        ${w.note ? `<div class="dsub">${esc(w.note)}</div>` : ''}
        <div class="dsub">단어장 · ${esc(w.category)}${w.page ? ` · ${w.page}쪽` : ''}</div>`;
    } else {
      const senses = c.mean.split(' / ');
      body = `<div class="dw">${esc(c.word)}</div><div class="dr">${esc(c.reading)}${c.forms && c.forms.length > 1 ? ` · ${esc(c.forms.slice(1).join(', '))}` : ''}</div>
        <div class="dm">${senses.length > 1 ? `<ol>${senses.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : esc(senses[0])}</div>
        <div class="src">JMdict 영어 뜻 (CC BY-SA)</div>`;
    }
    $('cands').innerHTML = '';
    $('detail').innerHTML = `<div class="dcard">${body}<a class="naver" href="${naver}" target="_blank" rel="noopener">네이버 사전에서 보기</a></div>`;
  }
  $('q').addEventListener('input', renderCands);
  $('cands').addEventListener('click', e => {
    const li = e.target.closest('li[data-i]');
    if (li) { $('q').blur(); showDetail(cands[+li.dataset.i]); }
  });
  document.querySelector('.tabs').addEventListener('click', e => {
    if (!e.target.closest('button[data-tab="search"]')) return;
    loadDict().then(rows => { dictRows = rows; if ($('q').value) renderCands(); });
    setTimeout(() => $('q').focus(), 50);
  });

  renderList();
  // 문제는 문제 탭에 처음 들어올 때 만듦 (앱만 열어도 덱이 줄지 않게)

  // 테스트용
  window.__jpvoca = { toKana, search, makeChoices, words, MODES };
})();
