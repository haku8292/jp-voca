# words.js에 나온 한자의 음독·훈독 목록을 kanji.js로 만든다 (보기 생성용)
import json, re, sys
from jamdict import Jamdict
src, out = sys.argv[1], sys.argv[2]
txt = open(src, encoding='utf-8').read()
words = json.loads(txt[txt.index('= ')+2:txt.rindex(';')])
kanji = sorted({c for w in words for c in w['word'] + ''.join(w.get('look', [])) if '\u4e00' <= c <= '\u9fff' or c in '々'})
j = Jamdict()
def kata2hira(s): return ''.join(chr(ord(c)-0x60) if 'ァ' <= c <= 'ヶ' else c for c in s)
table, missing = {}, []
for k in kanji:
    rs = []
    for c in j.lookup(k).chars:
        if c.literal != k: continue
        for g in c.rm_groups:
            for r in g.on_readings: rs.append(kata2hira(r.value))
            for r in g.kun_readings:
                # 훈독은 오쿠리가나 앞 어간만 사용(み.る → み, 形見의 み), 접사 표시(あま-)는 떼고 사용
                v = r.value.split('.')[0].replace('-', '')
                if v: rs.append(v)
    rs = [r for r in dict.fromkeys(rs) if re.fullmatch(r'[ぁ-ゖー]+', r)]
    if not rs: missing.append(k)
    table[k] = rs
open(out, 'w', encoding='utf-8').write('// 한자별 음독·훈독 (보기 생성용, 자동 생성)\nwindow.KANJI = ' + json.dumps(table, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(len(table), 'missing:', missing)
for k in ['仲','雨','具','中','見']:
    if k in table: print(k, table[k])
