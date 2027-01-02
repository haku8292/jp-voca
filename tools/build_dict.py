# 검색 탭용 사전: JMdict(jamdict-data)에서 우선도 태그(news1·ichi1·spec1·gai1 등)가 붙은 흔한 단어만 → dict.js
# 한 항목 = [한자 표기(쉼표), 읽기, 영어 뜻(의미별 ' / ', 같은 의미 안은 '; ')]
import sqlite3, json, sys, os, jamdict_data
out = sys.argv[1]
db = os.path.join(os.path.dirname(jamdict_data.__file__), 'jamdict.db')
c = sqlite3.connect(f'file:{db}?mode=ro', uri=True)
pri = set(r[0] for r in c.execute("select k.idseq from Kanji k join KJP p on p.kid=k.ID union select n.idseq from Kana n join KNP p on p.kid=n.ID"))
kanji, kana, gl = {}, {}, {}
for idseq, text in c.execute("select idseq,text from Kanji order by ID"):
    if idseq in pri: kanji.setdefault(idseq, []).append(text)
for idseq, text in c.execute("select idseq,text from Kana order by ID"):
    if idseq in pri: kana.setdefault(idseq, []).append(text)
senses = {}
for sid, idseq in c.execute("select ID,idseq from Sense order by ID"):
    if idseq in pri: senses.setdefault(idseq, []).append(sid)
gloss = {}
for sid, text in c.execute("select sid,text from SenseGloss where lang='eng' or lang is null"):
    gloss.setdefault(sid, []).append(text)
rows = []
for idseq in sorted(pri):
    if idseq not in kana: continue
    mean = ' / '.join('; '.join(gloss[s][:3]) for s in senses.get(idseq, [])[:3] if s in gloss)
    if not mean: continue
    rows.append([','.join(kanji.get(idseq, [])[:2]), kana[idseq][0], mean])
open(out, 'w', encoding='utf-8').write('// 검색용 사전: JMdict (EDRDG, CC BY-SA 4.0) 흔한 단어. tools/build_dict.py로 만듦\nwindow.DICT = '
    + json.dumps(rows, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(len(rows), os.path.getsize(out) // 1024, 'KB')
