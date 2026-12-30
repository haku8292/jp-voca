# JP Voca 작업 규칙

- **버전**: 앱을 수정해서 올릴 때마다 `index.html`의 `.ver` 표시를 0.1씩 올린다 (v0.2 → v0.3 …, 0.9 다음은 v1.0).
  같이 `index.html`의 `?v=` 캐시 번호도 바꾼다.
- 버전 표시는 초견 앱(haku8292/sight-reading)과 같은 위치·스타일(오른쪽 아래, 10px 고정폭, 투명도 .42).
- 단어 데이터: `words.js` (`ruby`는 [한자, 읽기] 또는 [가나] 조각 — 교재 표기 기준 한자별 요미가나).
- 보기 생성용 한자 읽기표: `kanji.js` — `python3 tools/build_kanji.py words.js kanji.js`로 다시 만든다 (pip: jamdict jamdict-data).
- 문제 보기 규칙: 4지선다, ① 요미가나 탁음 유무 바꾸기 ② 한자의 다른 읽기(음독·훈독)로 바꾸기. 한 세트 20문제.
- 오답노트: 틀린 단어 / 즐겨찾기 두 분류. 상태는 localStorage(jpvoca.*)에 저장.
- 요미가나는 `<ruby>` 대신 한자별 칸(.seg)으로 직접 그린다 (아이폰 사파리에서 ruby 배치가 깨졌음).
