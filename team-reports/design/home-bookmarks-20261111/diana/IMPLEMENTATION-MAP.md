# 기존동작 보존 연결표

현재 PriorityHomeScreen.tsx는 nowCard switch/FeatureBoundary 안에서 `HomeNowCard fallback={fallback}`를 사용해요. HomeNowCard.tsx는 `homeNowCard(data,dayKey,clock)` 결과를 받아 priority면 `PriorityMissionCard`, 나머지는 `PlainNowCard`와 기존go/target/onPress를 사용해요.

**추천 책갈피에서는 이 기존 content/action 경계를 그대로 합성**해요. 추천카드를 새로 계산하거나 Private go를복사해새controller로만들지않아요. PriorityMissionCard의시작/벌점확인과fallback도그대로예요. 기존컴포넌트가이미캐릭터를그리는경로는HomeBookmarkCard에서두번째캐릭터를추가하지않아요. 1마리원칙을위해중복단계를확인해요.

선택기능탭의진입버튼은현재PriorityHome의기존entries/onPress나기존해당route/controller를사용해요. 현재소스에서확인한것은단어=Main/Study,아침·저녁=GuidedRoutine slot,집중공부=BookStudy,기록=Main/Records기존경로예요. 듣기는실제활성route를구현오너가확인한뒤Picker에등록해요. 단순히설계예시에있다는이유로없는route를추가하지않아요.

하단탭은현재 PriorityTabs.tsx의 Today/Study/GoalTab/Records 그대로예요. 디자인PNG의‘오늘/학습/목표/기록’은그구조의자리표시이며기존탭아이콘·라벨·selected상태를실제앱에서교체하지않아요.

참고구조를읽은것은현재 calendar 소스예요. 구현자는자신의신규독립tree기준에서최신controller연결을확인하되수정범위는신규HomeBookmarkCard/Picker+PriorityHome leaf로한정해요. 파일경계밖변경이필요하면임의로확장하지말고소유자에게구체필요를알려요. 대표님디자인재승인대기는없어요.
