// BL-52 (Diana weekly check 2 W2-8): on the speaking tab, the first notice card's '확인했어요' button sat half under the tab bar.
// The card keeps a space under it as tall as the tab bar, read from the tab bar's own height (no fixed number).
const read=(f:string)=>require('fs').readFileSync(require('path').join(__dirname,'..',f),'utf8') as string;

test('the speaking notice card leaves the tab bar height under it',()=>{
 const src=read('features/routine/SpeakingHome.tsx');
 expect(src).toMatch(/import \{BottomTabBarHeightContext\} from '@react-navigation\/bottom-tabs'/);
 expect(src).toContain('tabBarHeight=React.useContext(BottomTabBarHeightContext)??0');
 // BL-61: the notice now sits above the reward card, so the space moves to the last thing on the page (the reward card).
 expect(src).toContain('<View style={!agreed?{marginBottom:tabBarHeight}:undefined}>');
});
test('on the first day the notice comes before the reward card, so 확인했어요 is on the first screen (BL-61, Diana: consent first)',()=>{
 const src=read('features/routine/SpeakingHome.tsx');
 const notice=src.indexOf('시작 전에 알려 드려요'),reward=src.indexOf('배운 것을 말로 설명해요');
 expect(notice).toBeGreaterThan(0);expect(reward).toBeGreaterThan(0);
 expect(notice).toBeLessThan(reward);
 expect(src).not.toContain('{!agreed?<CardView style={{marginBottom:tabBarHeight}}>');
});
test('the custom tab bar reports its real height, so that value is not the library guess',()=>{
 const src=read('navigation/PriorityTabs.tsx');
 expect(src).toContain('BottomTabBarHeightCallbackContext');
 expect(src).toMatch(/onLayout=\{e=>onHeight\?\.\(e\.nativeEvent\.layout\.height\)\}/);
});
test('the notice says the voice stays on this phone and only the text goes to OpenAI',()=>{
 const src=read('features/routine/SpeakingHome.tsx');
 expect(src).toContain('음성은 서버나 OpenAI로 보내지 않고 이 폰에 저장해요(아이폰 백업에는 포함될 수 있어요). 글자로 바뀐 내용만 서버를 거쳐 OpenAI로 보내 답변을 받아요.');
 expect(src).not.toContain('음성 파일은 앱에 저장하지 않아요');
});
