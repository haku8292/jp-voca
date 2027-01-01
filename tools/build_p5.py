# 파트5 JPT형 데이터: 예문(p5.txt) + 표기 오답(같은 음독 상용한자 / 모양 비슷한 한자로 한 글자 바꾸기) → p5.js
# 바꾼 표기가 사전(jamdict)에 실제 있는 단어면 정답이 될 수 있으니 뺀다.
import json, re, sys
from jamdict import Jamdict
words_js, src, joyo_js, out = sys.argv[1:5]
t = open(words_js, encoding='utf-8').read()
W = {w['word']: w for w in json.loads(t[t.index('= ') + 2:t.rindex(';')])}
joyo = json.load(open(joyo_js, encoding='utf-8'))
by_on = {}
for k, v in joyo.items():
    for r in v['on']: by_on.setdefault(r, []).append(k)
for r in by_on: by_on[r].sort(key=lambda k: joyo[k]['freq'])
jam = Jamdict()
def real(form):
    return bool(jam.lookup(form, strict_lookup=True).entries)
KAN = re.compile(r'[一-龯々]')
def on_forms(r):  # 촉음·탁음으로 바뀐 읽기도 원래 음으로 맞춰 봄
    fs = {r}
    if r.endswith('っ'): fs |= {r[:-1] + x for x in 'つくちき'}
    return fs
data, nowrite, bad = {}, [], []
for line in open(src, encoding='utf-8'):
    line = line.rstrip('\n')
    if not line or line.startswith('#'): continue
    word, s = line.split('|')
    assert word in W, ('words.js에 없음', word)
    m = re.findall(r'\{([^}]*)\}', s)
    if m != [word] or s.count(word) != 1: bad.append(word); continue
    w = W[word]
    segs, pos = [], 0
    cands = []   # (순위, 바꾼 표기)
    for seg in w['ruby']:
        txt = seg[0]
        if len(seg) == 2 and len(txt) == 1 and KAN.match(txt):
            pool = []
            if w.get('focus') == txt: pool += [k for k in w.get('look', []) if k != txt]
            for r in on_forms(seg[1]):
                if r in joyo.get(txt, {}).get('on', []):
                    # 바꿀 한자는 그 음이 대표 음독(첫 번째)인 것만 — 三(ぞう)처럼 드문 읽기는 빼려고
                    pool += [k for k in by_on.get(r, []) if k != txt and joyo[k]['on'][0] == r]
            seen = []
            for k in pool:
                if k not in seen: seen.append(k)
            for i, k in enumerate(seen[:12]):
                cands.append((i, pos, word[:pos] + k + word[pos + 1:]))
        pos += len(txt)
    picked, used_pos = [], {}
    for i, p, f in sorted(cands):
        if len(picked) == 3: break
        if f in picked or real(f): continue
        picked.append(f)
    item = {'s': s}
    if len(picked) == 3: item['w'] = picked
    else: nowrite.append(word)
    data[word] = item
assert not bad, ('예문에 단어가 그대로 한 번 {}로 있어야 함', bad)
open(out, 'w', encoding='utf-8').write('// 파트5 JPT형: 예문(s, {}가 밑줄) + 표기 오답(w). tools/build_p5.py로 만듦\nwindow.P5 = '
    + json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('},"', '},\n"') + ';\n')
print('ok', len(data), '표기 가능', len(data) - len(nowrite), '표기 불가', len(nowrite))
print(' '.join(nowrite))
