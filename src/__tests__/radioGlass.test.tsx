import React from 'react';
jest.mock('expo-blur',()=>{const {View}=require('react-native');return {BlurView:({children,...p}:any)=><View {...p}>{children}</View>}});
jest.mock('expo-linear-gradient',()=>{const {View}=require('react-native');return {LinearGradient:({children,...p}:any)=><View {...p}>{children}</View>}});
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:new Proxy({},{get:()=>'#123456'}),isDark:true})}));
jest.mock('../features/routine/ui',()=>({Icon:({name}:any)=>{const {Text}=require('react-native');return <Text>{name}</Text>}}));
import {Text} from 'react-native';
import {GlassButton} from '../features/routine/radio/GlassButton';
import {ProgressPill} from '../features/routine/radio/ProgressPill';
import {ArtBackdrop} from '../features/routine/radio/ArtBackdrop';
const renderer=require('react-test-renderer');
const mount=async(el:React.ReactElement)=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;let t:any;await renderer.act(async()=>{t=renderer.create(el)});return t};
const texts=(t:any)=>t.root.findAllByType(Text).map((n:any)=>n.props.children).flat().join('|');
const press=(t:any)=>t.root.findAll((n:any)=>n.props.accessibilityRole==='button'&&n.props.onPress)[0];

test('GlassButton: accessible button, label, press, min 44',async()=>{
 const onPress=jest.fn();
 const t=await mount(<GlassButton icon="ellipsis-horizontal" label="더보기" onPress={onPress}/>);
 const btn=press(t);
 expect(btn.props.accessibilityLabel).toBe('더보기');
 await renderer.act(async()=>{btn.props.onPress()});
 expect(onPress).toHaveBeenCalledTimes(1);
 const st=typeof btn.props.style==='function'?btn.props.style({pressed:false}):btn.props.style;
 const flat=Object.assign({},...[st].flat(5).filter(Boolean));
 expect(flat.minWidth??flat.width).toBeGreaterThanOrEqual(44);
 expect(flat.minHeight??flat.height).toBeGreaterThanOrEqual(44);
});
test('GlassButton pill variant shows its text',async()=>{
 const t=await mount(<GlassButton pill text="지금 문장으로" label="지금 문장으로" onPress={()=>{}}/>);
 expect(texts(t)).toContain('지금 문장으로');
});
test('ProgressPill: new shows play + label; listening shows bar; done shows label',async()=>{
 const onPress=jest.fn();
 let t=await mount(<ProgressPill size="small" state="new" label="3분" onPress={onPress}/>);
 expect(texts(t)).toContain('play');expect(texts(t)).toContain('3분');
 await renderer.act(async()=>{press(t).props.onPress()});
 expect(onPress).toHaveBeenCalled();
 t=await mount(<ProgressPill size="large" state="listening" playing progress={.4} label="2분 남음" onPress={()=>{}}/>);
 expect(texts(t)).toContain('pause');
 expect(t.root.findAll((n:any)=>n.props.testID==='pill-progress').length).toBeGreaterThan(0);
 t=await mount(<ProgressPill size="small" state="done" label="다 들음" onPress={()=>{}}/>);
 expect(texts(t)).toContain('다 들음');
 expect(t.root.findAll((n:any)=>n.props.testID==='pill-progress')).toHaveLength(0);
});
test('ArtBackdrop renders children over gradient',async()=>{
 const t=await mount(<ArtBackdrop tint="#DCEBF7"><Text>안</Text></ArtBackdrop>);
 expect(texts(t)).toContain('안');
});
