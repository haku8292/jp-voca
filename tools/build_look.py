# '주의해야 할 한자' 단어마다 헷갈리는 한자 후보(look)를 붙인다.
# 순서: 같은 묶음의 모양 비슷한 한자 → 같은 음독을 가진 상용한자(자주 쓰는 순). 최대 5개.
import json, sys
words_js, joyo_json = sys.argv[1], sys.argv[2]
UNV = str.maketrans('がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ', 'かきくけこさしすせそたちつてとはひふへほはひふへほ')
txt = open(words_js, encoding='utf-8').read()
head = txt[:txt.index('window.WORDS')]
words = json.loads(txt[txt.index('= ')+2:txt.rindex(';')])
joyo = json.load(open(joyo_json, encoding='utf-8'))
def norm(r):  # 연탁·촉음 무시하고 비교 (ぼう→ほう, じっ→じつ)
    r = r.translate(UNV)
    return r[:-1] + 'つ' if r.endswith('っ') else r
n = 0
for w in words:
    f = w.get('focus')
    if not f: continue
    seg = next((s for s in w['ruby'] if s[0] == f and len(s) > 1), None)
    r = norm(seg[1]) if seg else ''
    look = [k for k in w.get('group', '') if k != f]
    homo = sorted((k for k, v in joyo.items() if k != f and k not in look and k not in w['word']
                   and any(norm(o) == r for o in v['on'])), key=lambda k: joyo[k]['freq'])
    w['look'] = (look + homo)[:5]
    n += 1
    if len(w['look']) < 3: print('후보 부족:', w['word'], w['look'])
open(words_js, 'w', encoding='utf-8').write(head + "window.WORDS = " + json.dumps(words, ensure_ascii=False, separators=(',', ':')).replace('},{', '},\n{') + ";\n")
print('look 붙인 단어', n)
