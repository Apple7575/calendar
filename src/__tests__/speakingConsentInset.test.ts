// BL-52 (Diana weekly check 2 W2-8): on the speaking tab, the first notice card's '확인했어요' button sat half under the tab bar.
// The card keeps a space under it as tall as the tab bar, read from the tab bar's own height (no fixed number).
const read=(f:string)=>require('fs').readFileSync(require('path').join(__dirname,'..',f),'utf8') as string;

test('the speaking notice card leaves the tab bar height under it',()=>{
 const src=read('features/routine/SpeakingHome.tsx');
 expect(src).toMatch(/import \{BottomTabBarHeightContext\} from '@react-navigation\/bottom-tabs'/);
 expect(src).toContain('tabBarHeight=React.useContext(BottomTabBarHeightContext)??0');
 expect(src).toContain('{!agreed?<CardView style={{marginBottom:tabBarHeight}}>');
});
test('the custom tab bar reports its real height, so that value is not the library guess',()=>{
 const src=read('navigation/PriorityTabs.tsx');
 expect(src).toContain('BottomTabBarHeightCallbackContext');
 expect(src).toMatch(/onLayout=\{e=>onHeight\?\.\(e\.nativeEvent\.layout\.height\)\}/);
});
