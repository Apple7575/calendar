// 11/16 일본어 요미가나 RubyText: 단계(끄기·어려운 한자만·모든 한자), 눌러서 뜻 말풍선, 틀린 조각이면 그냥 글, 노래방 칠하기.
import React from 'react';
import {RubyText,rubyUnits,rubyVisible} from '../features/routine/speaking/RubyText';
import type {RubySeg} from '../../supabase/functions/_shared/speakingRuby';
const renderer=require('react-test-renderer');

jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../theme/ThemeContext',()=>({ThemeOverride:({children}:any)=>children,useTheme:()=>require('../theme/themes').getTheme('dark')}));
jest.mock('expo-blur',()=>{const {View}=require('react-native');return {BlurView:()=><View/>}});
jest.mock('../features/routine/ExperienceModal',()=>{const {View}=require('react-native');return {ExperienceModal:({children,visible}:any)=>visible===false?null:<View>{children}</View>}});

const TEXT='休みの日は近所を散歩します。';
const SEGS:RubySeg[]=[{t:'休',r:'やす',lv:'e'},{t:'みの'},{t:'日',r:'ひ',lv:'e'},{t:'は'},{t:'近所',r:'きんじょ',lv:'h',m:'근처'},{t:'を'},{t:'散歩',r:'さんぽ',lv:'h',m:'산책'},{t:'します。'}];
const style={fontSize:20,lineHeight:30,color:'#fff'};

beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
let root:any;
afterEach(async()=>{if(root)await renderer.act(async()=>root.unmount());root=undefined});
async function mount(el:any){await renderer.act(async()=>{root=renderer.create(el)});}
const texts=()=>root.root.findAll((n:any)=>n.type==='Text').map((n:any)=>typeof n.props.children==='string'?n.props.children:'').filter(Boolean);
const shownReadings=()=>texts().filter((t:string)=>/^[ぁ-ゖ]+$/.test(t)&&['やす','ひ','きんじょ','さんぽ'].includes(t));
const has=(id:string)=>root.root.findAll((n:any)=>n.props.testID===id||n.props.accessibilityLabel===id).length>0;

describe('RubyText',()=>{
 it('어려운 한자만(기본): N3 이상 한자 위에만 읽기, 쉬운 한자는 비운다',async()=>{
  await mount(<RubyText segs={SEGS} text={TEXT} level="hard" style={style} testID="r"/>);
  expect(shownReadings().sort()).toEqual(['きんじょ','さんぽ']);
  expect(root.root.findAll((n:any)=>typeof n.type==='string'&&n.props.testID==='r')[0].props.accessibilityLabel).toBe(TEXT);
 });
 it('모든 한자: 쉬운 한자 위에도 읽기',async()=>{
  await mount(<RubyText segs={SEGS} text={TEXT} level="all" style={style}/>);
  expect(shownReadings().sort()).toEqual(['きんじょ','さんぽ','ひ','やす']);
 });
 it('끄기: 읽기 없이 보통 글줄(줄 간격 그대로), 단어는 여전히 눌러서 뜻을 본다',async()=>{
  await mount(<RubyText segs={SEGS} text={TEXT} level="off" style={style} testID="r"/>);
  expect(shownReadings()).toEqual([]);
  const top=root.root.findAll((n:any)=>typeof n.type==='string'&&n.props.testID==='r')[0];
  expect(top.props.style.lineHeight).toBe(30);
  const word=root.root.findAll((n:any)=>n.props.accessibilityLabel==='散歩 さんぽ 산책'&&n.props.onPress)[0];
  await renderer.act(async()=>{word.props.onPress({nativeEvent:{pageX:100,pageY:200}})});
  expect(has('ruby-bubble')).toBe(true);
 });
 it('단어를 누르면 말풍선(단어·읽기·뜻), 바깥을 누르면 닫힌다',async()=>{
  await mount(<RubyText segs={SEGS} text={TEXT} level="hard" style={style}/>);
  expect(has('ruby-bubble')).toBe(false);
  const word=root.root.findAll((n:any)=>n.props.testID==='ruby-word:近所'&&n.props.onPress)[0];
  await renderer.act(async()=>{word.props.onPress({nativeEvent:{pageX:50,pageY:80}})});
  const bubble=JSON.stringify(root.root.findAll((n:any)=>n.props.testID==='ruby-bubble')[0].props.children.map((c:any)=>c?.props?.children));
  expect(bubble).toContain('近所');expect(bubble).toContain('きんじょ');expect(bubble).toContain('근처');
  const dim=root.root.findAll((n:any)=>n.props.accessibilityLabel==='단어 뜻 닫기'&&n.props.onPress)[0];
  await renderer.act(async()=>{dim.props.onPress()});
  expect(has('ruby-bubble')).toBe(false);
 });
 it('조각이 글과 한 글자라도 다르거나 없으면 요미가나 없이 그냥 글',async()=>{
  await mount(<RubyText segs={SEGS} text={TEXT+'!'} level="all" style={style} testID="r"/>);
  expect(shownReadings()).toEqual([]);
  expect(root.root.findAll((n:any)=>typeof n.type==='string'&&n.props.testID==='r')[0].props.children).toBe(TEXT+'!');
  await renderer.act(async()=>root.update(<RubyText segs={[{t:'散歩',r:'sanpo',lv:'h'}]} text="散歩" level="all" style={style} testID="r"/>));
  expect(root.root.findAll((n:any)=>typeof n.type==='string'&&n.props.testID==='r')[0].props.children).toBe('散歩');
  await renderer.act(async()=>root.update(<RubyText text="그냥 글" level="all" style={style} testID="r"/>));
  expect(root.root.findAll((n:any)=>typeof n.type==='string'&&n.props.testID==='r')[0].props.children).toBe('그냥 글');
 });
 it('노래방: 읽은 자리까지 칠한다(판정은 원문 글 기준)',async()=>{
  await mount(<RubyText segs={SEGS} text={TEXT} level="hard" style={style} progress={{upTo:4,color:'#FFFFFF'}}/>);
  const painted=root.root.findAll((n:any)=>n.type==='Text'&&Array.isArray(n.props.style)&&n.props.style.some((x:any)=>x&&x.color==='#FFFFFF')).map((n:any)=>n.props.children);
  expect(painted.join('')).toBe('休みの日');
 });
 it('줄바꿈 단위: 한자 단어는 한 덩어리, 구두점은 앞에 붙고, 줄바꿈은 따로',()=>{
  const u=rubyUnits([{t:'散歩',r:'さんぽ',lv:'h'},{t:'します。\nそれから'}]);
  expect(u.map(x=>x.br?'⏎':x.t)).toEqual(['散歩','し','ま','す。','⏎','そ','れ','か','ら']);
  expect(rubyUnits([{t:'I like coffee.'}]).map(x=>x.t)).toEqual(['I ','like ','coffee.']);
  expect(rubyVisible(SEGS,'off')).toBe(false);expect(rubyVisible(SEGS,'hard')).toBe(true);
 });
});
