# 종이 루틴 · 2026-11-12

한 사람의 iPhone13Pro에서 밤에 인쇄한 종이와 다음 아침에 같은 종이에 쓴 메모를 같은 ID로 연결해요. 회사 기존 `design/paper-photo-habits-20261111/daily-paper.html`을 번들에 원문으로 포함하고 날짜/할일3칸/아침메모명/ID만 채워요. 원본HTML/PDF는 그대로예요.

## 접근과 상태
- 목표 → 밤1분돌아보기 → 내일쓸종이한장: 내일 날짜(기존 오전4시루틴 기준)를 확인하고 할일3개를 선택적으로 입력해 양식을 만들어요. 만든 뒤 ID/날짜는 고정해요.
- 밤양식보기에서 내용을 확인하고 A4수동인쇄 버튼으로 iOS `expo-print15.0.8.printAsync({html})`를 불러요. printerUrl선택/네트워크프린터직접접속/자동출력은 없어요. iOS 결과 started / incomplete·취소 / 오류를 구분하고 실제 종이 출력완료로 기록하지 않아요. HTML공유 fallback도 유지해요.
- 인쇄된ID와같다고명시확인한뒤밤사진을찍어요. 다음루틴날 집중공부시작 화면 하단에서 밤사진을보고 같은ID를확인후 아침사진을찍어요. 두사진은서로덮지않아요. 사진/OCR로동일종이나자필을자동검증했다는뜻이아니에요.
- 로딩/확인된빈값/읽기오류/준비/밤촬영/짝연결/카메라거부·취소/저장실패·재시도를구분해요. 사진이존재하면교체·삭제UI는제공하지않아요.

## 저장 계약
공용RoutineProvider/RoutineData/DB/보상/돈/스크린타임/기존백업포맷은변경하지않아요. `contracts/mason-paper-routine-20261112.md`의root/Ada검토후 feature전용store를구현했어요. 별도 `dailyLook`과서로읽지않아요.

owner는UTF16코드단위4자리hex의충돌없는segment로만들어요. `routine.paper-routine.v1.<scope>`와문서 `paper-routine/<scope>/<paperId>/<uuid>.jpg`를써요. 빈계정은저장하지않고guest대체키없어요. 생성UUID와엄격폴더참조를검증해요. 계정별큐는세대가바뀌어도유지하고최신committed값을다시읽어요. owner+generation·mounted가각await후/쓰기직전에일치해야해요. 이미발행된setItem은원래계정의큐에서완료되며취소했다고주장하지않아요.

최초읽기/파싱/버전/전체모델/명시잘못된optional사진/경로실패는원bytes보존·쓰기잠금이에요. 복사성공→참조검사→메타await→성공순서이며실패원본·미연결파일을보존해요. 큐reject복구는caller오류전달과분리해요. 중복탭은ref잠금,기존사진은교체거절이에요. 임시촬영본을finalURI로쓰지않아요.

메타/사진은앱JSON내보내기·복원에서모두제외돼요. 앱JSON복원으로이독립store를교체하지않아요. OS백업가능하지만복원보장없고자동삭제/병합/계정이전없어요. 사진은서버로전송하지않으며HTML공유시트는사용자가선택한대상으로전달해요. 실제개인사진/백업을열어검증하지않았어요.

## 검증과 외부 의존성
좁은테스트는순수전이/HTMLescape/파싱쓰기잠금/안전scope/ABA큐/늦은카메라/복사·메타실패/읽기복구/04시경계/권한거부·취소/인쇄결과/UI상태를가짜어댑터로확인해요. UI테스트는React Native test renderer이며실제브라우저/iOS검증과달라요.

`expo-print ~15.0.8`추가는root별도승인범위예요. package/lock은공개registry정확15.0.8의integrity/peerDependencies로만추가하고공유node_modules/설정파일/로그인에손대지않아요. root의fresh통합tree설치·native포함여부·실제AirPrint인쇄/취소는별도확인해야해요. 이전바이너리에미포함일수있어runtime호환검증전OTA가능을주장하지않아요. 설치/빌드/배포/merge/push는이구현으로실행하지않았어요.

공식SDK54참조: https://github.com/expo/expo/blob/sdk-54/packages/expo-print/src/Print.ts 와 ios/ExpoPrintWithPrinter.swift, docs/pages/versions/v54.0.0/sdk/{imagepicker,filesystem,sharing}.mdx예요.

표시/입력 원칙: 화면의핵심은“내일의종이와같은ID인가요?”이고다음행동은양식만들기→인쇄→ID확인→촬영이에요. 앱기존UI/색/큰글자/세로스크롤·권한설정복귀를재사용해요. Taste app-screens.md는설치패키지에서검색했지만없어현재앱컴포넌트를기준으로했어요. 인쇄용문서에는A4흑백/쓰기공간유지가우선이며랜딩페이지모션/대시보드규칙은적용하지않아요.
