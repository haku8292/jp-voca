# 파트6(p6q.txt)·파트7(p7.txt) JPT형 직접 작성 문제 → p67.js
# p6q: 단어|문장 — 밑줄 [..] 4곳, 틀린 곳 [틀린→바른:종류] 1곳. p7: 단어|문장（　）|정답|오답×3|종류
import json, re, sys
words_js, p6_src, p7_src, out = sys.argv[1:5]
t = open(words_js, encoding='utf-8').read()
have = {w['word'] for w in json.loads(t[t.index('= ') + 2:t.rindex(';')])}
P6, P7 = {}, {}
def lines(p):
    for l in open(p, encoding='utf-8'):
        l = l.rstrip('\n')
        if l and not l.startswith('#'): yield l
for l in lines(p6_src):
    w, s = l.split('|', 1); assert w in have, w
    parts, pos, n, item = [], 0, 0, {}
    for m in re.finditer(r'\[([^\]]+)\]', s):
        if m.start() > pos: parts.append({'t': s[pos:m.start()]})
        lab = 'ABCD'[n]; n += 1
        x = m.group(1)
        if '→' in x:
            bad, rest = x.split('→'); right, kind = rest.split(':')
            parts.append({'t': bad, 'label': lab, 'wrong': True})
            item.update(answer=lab, fixFrom=bad, fixTo=right, kindLabel=kind + ' 오류')
        else: parts.append({'t': x, 'label': lab})
        pos = m.end()
    if pos < len(s): parts.append({'t': s[pos:]})
    assert n == 4 and 'answer' in item, l
    item['parts'] = parts
    item['right'] = re.sub(r'\[([^\]]+)\]', lambda m: m.group(1).split('→')[1].split(':')[0] if '→' in m.group(1) else m.group(1), s)
    P6.setdefault(w, []).append(item)
for l in lines(p7_src):
    w, s, a, d1, d2, d3, kind = l.split('|'); assert w in have, w
    assert s.count('（　）') == 1 and len({a, d1, d2, d3}) == 4, l
    P7.setdefault(w, []).append({'s': s, 'a': a, 'd': [d1, d2, d3], 'k': kind})
open(out, 'w', encoding='utf-8').write('// 파트6·7 JPT형 직접 작성 문제. tools/build_p67.py로 만듦\nwindow.P6Q = '
    + json.dumps(P6, ensure_ascii=False, separators=(',', ':')) + ';\nwindow.P7 = '
    + json.dumps(P7, ensure_ascii=False, separators=(',', ':')) + ';\n')
print('p6', sum(map(len, P6.values())), 'p7', sum(map(len, P7.values())))
