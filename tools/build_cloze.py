# 관용구·복합동사 빈칸 문제 데이터(cloze.txt) → cloze.js. words.js에 있는 단어인지, 보기 4개가 서로 다른지 검사.
import json, re, sys
# 앱(app.js chunksOf)과 같은 규칙: 조사·구두점 뒤에서 끊고, 구두점은 앞 덩어리에 붙임
CHUNK = re.compile(r'.+?(?:から|まで|ので|のに|ても|では|には|とは|より|て|で|は|が|を|に|と|も|へ|の|、|。)[、。]*|.+$')
def chunks_all(x):
    out = []
    for c in CHUNK.findall(x):
        if not c: continue
        m = re.match(r'^([をがにではもへの])(.+)$', c)
        if out and m: out[-1] += m.group(1); out.append(m.group(2)); continue
        if out and ((out[-1].endswith('と') and re.match(r'^[しすせさ]', c)) or len(re.sub(r'[、。]+$', '', c)) <= 1):
            out[-1] += c; continue
        out.append(c)
    return out
def spots(sent):
    pre, post = sent.split('（　）')
    post = re.sub(r'^[をがにではもへの]*[、。]*', '', post)
    def chunks(x):
        out = []
        for c in CHUNK.findall(x):
            if not c: continue
            m = re.match(r'^([をがにではもへの])(.+)$', c)
            if out and m: out[-1] += m.group(1); out.append(m.group(2))
            else: out.append(c)
        return out
    parts = chunks_all(pre) + chunks_all(post)
    return [x for x in parts if len(re.sub(r'[、。]+$', '', x)) >= 2]

words_js, src, out = sys.argv[1], sys.argv[2], sys.argv[3]
p6_src = sys.argv[4] if len(sys.argv) > 4 else None
txt = open(words_js, encoding='utf-8').read()
words = {w['word'] for w in json.loads(txt[txt.index('= ')+2:txt.rindex(';')])}
table, errs = {}, []
for line in open(src, encoding='utf-8'):
    line = line.strip()
    if not line or line.startswith('#'): continue
    p = line.split('|')
    if len(p) != 6: errs.append(('필드 수', line)); continue
    w, s, a, *d = p
    if w not in words: errs.append(('단어 없음', w))
    if s.count('（　）') != 1: errs.append(('빈칸 수', w))
    if len({a, *d}) != 4: errs.append(('보기 중복', w))
    if w in table: errs.append(('중복', w))
    if s.count('（　）') == 1 and len(spots(s)) < 3: errs.append(('파트6 밑줄 자리 부족(3곳 이상 필요)', w, spots(s)))
    table[w] = {'s': s, 'a': a, 'd': d}
# 파트6 문장 오류(조사·접속 표현·부사·문말 등): 정답을 채운 예문 안의 '바른 부분'을 '틀린 부분'으로 바꿔 출제
if p6_src:
    for line in open(p6_src, encoding='utf-8'):
        line = line.strip()
        if not line or line.startswith('#'): continue
        w, right, wrong, kind = line.split('|')
        if w not in table: errs.append(('파트6: 예문 없음', w)); continue
        full = table[w]['s'].replace('（　）', table[w]['a'])
        if full.count(right) != 1: errs.append(('파트6: 바른 부분이 예문에 한 번만 있어야 함', w, right, full.count(right))); continue
        if right == wrong: errs.append(('파트6: 바른=틀린', w))
        i = full.index(right)
        pre, post = full[:i], re.sub(r'^[をがにではもへの]*[、。]*', '', full[i+len(right):])
        others = [x for x in chunks_all(pre) + chunks_all(post) if len(re.sub(r'[、。]+$', '', x)) >= 2]
        if len(others) < 3: errs.append(('파트6: 밑줄 자리 부족', w, right, others))
        table[w].setdefault('e', []).append([right, wrong, kind])
if errs: print(errs); sys.exit(1)
open(out, 'w', encoding='utf-8').write('// 관용구·복합동사 빈칸 문제 (파트7 공란메우기형). 예문·오답은 직접 작성\nwindow.CLOZE = ' + json.dumps(table, ensure_ascii=False, separators=(',', ':')).replace('},"', '},\n"') + ';\n')
print('ok', len(table))
