// BL-52/BL-61: the first-day notice and its '확인했어요' must be on the first screen, never under the tab bar.
// 11/15 redesign: speaking opened from the study tab into its own full page (no tab bar there), and the reward card went away,
// so the notice now sits right under the big title, before anything else on the page.
const read=(f:string)=>require('fs').readFileSync(require('path').join(__dirname,'..',f),'utf8') as string;

test('the study tab keeps only the one-line speaking row; the full page holds the notice',()=>{
 const tab=read('features/routine/SpeakingHome.tsx');
 expect(tab).not.toContain('시작 전에 알려 드려요');
 expect(tab).toContain("nav.navigate('SpeakingHome')");
 expect(read('navigation/RootNavigator.tsx')).toContain('name="SpeakingHome" component={SpeakingHomeScreen}');
});
test('on the first day the notice comes before the topics and the continue card (BL-61, Diana: consent first)',()=>{
 const src=read('features/routine/SpeakingHomeScreen.tsx');
 const notice=src.indexOf('시작 전에 알려 드려요'),title=src.indexOf('>말하기</Text>'),topics=src.indexOf('title="주제"'),cont=src.indexOf('마치지 않은 말하기');
 expect(notice).toBeGreaterThan(title);expect(notice).toBeLessThan(topics);expect(notice).toBeLessThan(cont);
});
test('the custom tab bar reports its real height, so that value is not the library guess',()=>{
 const src=read('navigation/PriorityTabs.tsx');
 expect(src).toContain('BottomTabBarHeightCallbackContext');
 expect(src).toMatch(/onLayout=\{e=>onHeight\?\.\(e\.nativeEvent\.layout\.height\)\}/);
});
test('the notice says the voice stays on this phone and only the text goes to OpenAI',()=>{
 const src=read('features/routine/SpeakingHomeScreen.tsx');
 expect(src).toContain('음성은 서버나 OpenAI로 보내지 않고 이 폰에 저장해요(아이폰 백업에는 포함될 수 있어요). 글자로 바뀐 내용만 서버를 거쳐 OpenAI로 보내 답변을 받아요.');
 expect(src).not.toContain('음성 파일은 앱에 저장하지 않아요');
});
