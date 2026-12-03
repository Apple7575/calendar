# Today 큰 카드 · 오른쪽 책갈피 첫 시안

[구현 우선 사양](SPEC-MOBILE.md) · [현재 코드 연결 경계](IMPLEMENTATION-MAP.md) · [색기준 갱신](COLOR-UPDATE.md)

[다크390](01-home-dark.png) · [라이트390](02-home-light.png) · [큰글자 다크](03-home-large-dark.png) · [책갈피 기능선택](04-picker-dark.png)

참고PNG를 직접 보고 큰카드+옆책갈피라는배치구조만참고했어요. 외부캐릭터/문구/그림파일을복제하지않았어요. 우리검은고양이PNG는원본바이트그대로별도파일에복사하고비율유지한레이아웃에배치했어요(`asset-provenance.json`). 실제앱에서는우리승인AnimalMascot/동행친구/기존fit을사용해요.

시안의‘단어 학습/오늘 단어부터 넘겨요/단어 학습’은현재homeNowCard.ts words분기의기존문구샘플이에요. 사용자실제추천을새로계산하거나실제진도를읽은것이아니에요. 현재상단지표/하단nav는보존대상이고,PNG의지표이름/단순탭표시는자리참고이며기존숫자/아이콘을교체하라는뜻이아니에요. 듣기등선택기능은활성route가있는것만목록에넣어요.

추천고정·기능전환은내용만·기존주버튼만실행·편집은기능선택·draft/적용/취소·0선택추천만·오류/큰글자/접근성은SPEC에있어요. 소유자는mobile_performance_audit,신규독립tree/HomeBookmarkCard/Picker+PriorityHome leaf만이에요.

PNG는정적첫시안이고앱실행/웹렌더/실기검증이아니에요. 큰글자이미지는긴스크롤전체길이참고이며한화면에축소해다넣는규칙이아니에요. 구현후390/320·다크·큰글자·설정목록/닫기/주버튼을June1차→Diana최종확인해요. 대표님추가재승인질문없이진행해요.
