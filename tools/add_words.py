# 교재 단어 목록(카테고리|한자[읽기]|뜻|메모|쪽)을 words.js 끝에 추가. 같은 단어+읽기는 건너뜀.
import json, re, sys
src, batch = sys.argv[1], sys.argv[2]
txt = open(src, encoding='utf-8').read()
head = txt[:txt.index('window.WORDS')]
words = json.loads(txt[txt.index('= ')+2:txt.rindex(';')])
have = {(w['word'], w['reading']) for w in words}
added, skipped = [], []
for line in open(batch, encoding='utf-8'):
    line = line.rstrip('\n')
    if not line or line.startswith('#'): continue
    cat, rb, meaning, note, page, focus, group = (line.split('|') + [''] * 7)[:7]
    segs = []
    # 한자 칸은 한자만 (사이에 낀 히라가나 を·れ 등은 따로 칸), 끝의 히라가나도 따로
    for m in re.finditer(r'([^\[\]ぁ-んー]+)\[([^\]]+)\]|([ぁ-んー]+)', rb):
        segs.append([m.group(3)] if m.group(3) else [m.group(1), m.group(2)])
    word = ''.join(s[0] for s in segs)
    reading = ''.join(s[1] if len(s) > 1 else s[0] for s in segs)
    assert word == re.sub(r'\[[^\]]*\]', '', rb), (rb, word)
    if (word, reading) in have:
        # 이미 있는 단어라도 '주의해야 할 한자' 정보(대상 한자·비슷한 한자 묶음)는 붙여 둠
        if focus:
            for w in words:
                if (w['word'], w['reading']) == (word, reading): w['focus'] = focus; w['group'] = group
        skipped.append(word); continue
    w = {'word': word, 'reading': reading, 'meaning': meaning, 'category': cat}
    if note: w['note'] = note
    if page: w['page'] = int(page)
    if focus: w['focus'] = focus; w['group'] = group
    w['ruby'] = segs
    words.append(w); have.add((word, reading)); added.append(word)
out = head + "window.WORDS = " + json.dumps(words, ensure_ascii=False, separators=(',', ':')).replace('},{', '},\n{') + ";\n"
open(src, 'w', encoding='utf-8').write(out)
print('added', len(added), 'skipped(dup)', skipped, 'total', len(words))
