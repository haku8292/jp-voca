# 파트5 같은 의미 찾기 데이터(same.txt) → same.js. words.js에 있는 표현인지, 밑줄 한 곳, 보기 4개가 서로 다른지 검사.
import json, re, sys
words_js, src, out = sys.argv[1], sys.argv[2], sys.argv[3]
t = open(words_js, encoding='utf-8').read()
have = {w['word'] for w in json.loads(t[t.index('= ') + 2:t.rindex(';')])}
data = {}
for line in open(src, encoding='utf-8'):
    line = line.rstrip('\n')
    if not line or line.startswith('#'): continue
    word, s, a, *d = line.split('|')
    assert word in have, ('words.js에 없음', word)
    assert len(re.findall(r'\{[^}]+\}', s)) == 1, ('밑줄은 한 곳', word)
    assert len(d) == 3 and len({a, *d}) == 4, ('보기 4개가 서로 달라야 함', word)
    data[word] = {'s': s, 'a': a, 'd': d}
open(out, 'w', encoding='utf-8').write('// 파트5 같은 의미 찾기 (밑줄 친 표현과 뜻이 같은 것). tools/data/same.txt에서 만듦\nwindow.SAME = '
    + json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('},"', '},\n"') + ';\n')
print('ok', len(data))
