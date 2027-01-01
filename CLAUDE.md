# JP Voca 작업 규칙

- **버전**: 앱을 수정해서 올릴 때마다 `index.html`의 `.ver` 표시를 0.1씩 올린다 (v0.2 → v0.3 …, 0.9 다음은 v1.0).
  같이 `index.html`의 `?v=` 캐시 번호도 바꾼다.
- 버전 표시는 초견 앱(haku8292/sight-reading)과 같은 위치·스타일(오른쪽 아래, 10px 고정폭, 투명도 .42).
- 단어 데이터: `words.js` (`ruby`는 [한자, 읽기] 또는 [가나] 조각 — 교재 표기 기준 한자별 요미가나).
- 보기 생성용 한자 읽기표: `kanji.js` — `python3 tools/build_kanji.py words.js kanji.js`로 다시 만든다 (pip: jamdict jamdict-data).
- 문제 보기 규칙: 4지선다, ① 요미가나 탁음 유무 바꾸기 ② 한자의 다른 읽기(음독·훈독)로 바꾸기 ③ 작은 ょ로 끝나는 한자 읽기 뒤에 う 붙이기(ばしょ→ばしょう, 우선 포함). 출제 순서는 섞은 덱(localStorage jpvoca.deck.v1)에서 20개씩 꺼내서, 전체를 한 바퀴 돌기 전에는 중복 없음. 한 세트 20문제를 한 화면에 세로로 출제(탭에 들어오면 시작 화면 없이 바로 출제, 보기 버튼 누르면 선택 표시, 20번 아래에 채점하기·새 20문제 버튼).
- 문제 탭 모드 2개: ① 한자 읽기(파트5형, 관용구·복합동사 제외) ② 관용구·복합동사(파트7 공란메우기형). ②의 예문·정답·오답 3개는 `tools/data/cloze.txt`에 직접 작성 → `python3 tools/build_cloze.py words.js tools/data/cloze.txt cloze.js`. 모드마다 출제 덱 따로(jpvoca.deck.cloze.v1).
- 단어장: 카테고리를 눌러 접고 펴기, 앱을 열면 항상 전부 접힌 상태.
- 오답노트: 틀린 단어 / 즐겨찾기 두 분류. 오른쪽 버튼 없음 — 행을 왼쪽으로 밀면(80px) 확인 팝업, OK로 삭제 (Pointer Events). 상태는 localStorage(jpvoca.*)에 저장.
- 요미가나는 `<ruby>` 대신 한자별 칸(.seg)으로 직접 그린다 (아이폰 사파리에서 ruby 배치가 깨졌음).
