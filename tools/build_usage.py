# 파트5 용법 문제 데이터(usage.txt: 표현|용법|예문{밑줄}) → usage.js. 용법마다 예문 2개 이상, 밑줄 한 곳 검사.
import json, re, sys
words_js, src, out = sys.argv[1:4]
t = open(words_js, encoding='utf-8').read()
have = {w['word'] for w in json.loads(t[t.index('= ') + 2:t.rindex(';')])}
U = {}
for l in open(src, encoding='utf-8'):
    l = l.rstrip('\n')
    if not l or l.startswith('#'): continue
    w, lab, s = l.split('|')
    assert w in have, w
    assert len(re.findall(r'\{[^}]+\}', s)) == 1, s
    U.setdefault(w, {}).setdefault(lab, []).append(s)
for w, m in U.items():
    assert len(m) >= 2, w
    for lab, ss in m.items(): assert len(ss) >= 2 and len(set(ss)) == len(ss), (w, lab)
# 뜻이 가까워서 정답이 둘로 보일 수 있는 용법 쌍 (서로 오답으로 쓰지 않음)
NEAR = {'もの': [['② ~인 것이다(내용 강조)', '④ (당연히) ~하는 법이다']]}
open(out, 'w', encoding='utf-8').write('// 파트5 용법 문제 (밑줄 친 말과 같은 용법 고르기). tools/build_usage.py로 만듦\nwindow.USAGE = '
    + json.dumps(U, ensure_ascii=False, separators=(',', ':')) + ';\nwindow.USAGE_NEAR = '
    + json.dumps(NEAR, ensure_ascii=False) + ';\n')
print('ok', len(U), sum(len(s) for m in U.values() for s in m.values()))
