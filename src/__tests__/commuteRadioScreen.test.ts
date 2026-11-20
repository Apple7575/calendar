// BL-77: radio screen, study home line, and the guard that stops the radio when a focus run starts.
import React from 'react';
import {Text,View} from 'react-native';
import {createEmptyCard,State} from 'ts-fsrs';
import {warmRender,WARM_TIMEOUT} from './warmRender';
import type {BookTimer} from '../lib/bookStudy';

jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Text,View}=require('react-native');
 const box=({children}:any)=>R.createElement(View,null,children);
 return {CardView:box,Page:({title,children,footer}:any)=>R.createElement(View,null,R.createElement(Text,null,title),children,footer),Copy:({children}:any)=>R.createElement(Text,null,children),Notice:({children}:any)=>R.createElement(Text,null,children),
  Action:({label,disabled,onPress}:any)=>R.createElement(Text,{testID:'action',disabled,onPress},label),Link:({label,onPress}:any)=>R.createElement(Text,{testID:'link',onPress},label),
  IconAction:({label,onPress}:any)=>R.createElement(Text,{testID:'icon-action',accessibilityRole:'button',accessibilityLabel:label,onPress},label),Icon:()=>null};
});
// 듣기 설정은 집중 타이머 ⋯ 메뉴와 같은 카드(FocusMenuCard), 안내는 ⓘ 말풍선(InfoTip). 카드는 열렸을 때만 내용을 그린다.
jest.mock('../features/routine/FocusParking',()=>({FocusMenuCard:({open,testID,children}:any)=>open?require('react').createElement(require('react-native').View,{testID},children):null}));
jest.mock('../features/routine/InfoTip',()=>({InfoTip:(p:any)=>require('react').createElement('InfoTip',p)}));
jest.mock('../features/routine/experience',()=>{const R=require('react'),{Text}=require('react-native');return {MenuRow:({title}:any)=>R.createElement(Text,null,title)};});
const mockRoutine:{data:any;dayKey:string}={data:{},dayKey:''};
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockRoutine}));
const mockPlayer={state:{status:'idle',index:0,total:0,step:null} as any,start:jest.fn(async(..._a:any[])=>{}),stop:jest.fn(async()=>{}),rate:jest.fn(async(_v:number)=>{}),seek:jest.fn(async(_v:number)=>{}),skip:jest.fn(async(_id:string)=>{})};
// 듣는 덱 고르기는 유리 팝오버. 열렸을 때만 내용을 그린다.
jest.mock('../features/routine/radio/GlassPopover',()=>({GlassPopover:({open,children}:any)=>open?children:null,usePopoverAnchor:()=>{const R=require('react'),[open,setOpen]=R.useState(false);return {ref:R.useRef(null),open,anchor:null,show:()=>setOpen(true),close:()=>setOpen(false)}}}));
jest.mock('../lib/commuteRadioPlayer',()=>({RADIO_RATES:[.8,1,1.2,1.5,1.75,2],setRadioRate:(v:number)=>mockPlayer.rate(v),seekRadio:(v:number)=>mockPlayer.seek(v),skipRadioNote:(id:string)=>mockPlayer.skip(id),radioState:()=>mockPlayer.state,subscribeRadio:()=>()=>{},startRadio:(...a:any[])=>mockPlayer.start(...a),stopRadio:()=>mockPlayer.stop(),pauseRadio:async()=>{},resumeRadio:async()=>{}}));

const {n3Deck}=require('../lib/n3Deck');
const {emptyData,encodeCard,mergePublishedDeck,routineDay}=require('../lib/routineModel');
const {setSwitchesForTest}=require('../lib/featureSwitches');
const {commuteRadioPrefs,resetCommuteRadioPrefsForTest}=require('../lib/commuteRadioStore');
const {CommuteRadioGuard,CommuteRadioHomeLine,CommuteRadioScreen}=require('../features/routine/CommuteRadioScreen');
const renderer=require('react-test-renderer');

const now=new Date('2026-11-09T08:00:00+09:00'),key=routineDay(now);
const reviewCard=(iso:string)=>encodeCard({...createEmptyCard(new Date('2026-11-01T00:00:00Z')),state:State.Review,reps:3,due:new Date(iso)});
function due(n:number){
 const d=mergePublishedDeck(emptyData(),n3Deck,now),ids=d.words.filter((w:any)=>w.kind!=='sentence').slice(0,n).map((w:any)=>w.id);
 return {...d,words:d.words.map((w:any)=>ids.includes(w.id)?{...w,card:reviewCard(new Date(now.getTime()-60000).toISOString())}:w)};
}
const focus=(over:Partial<BookTimer>={}):BookTimer=>({id:'t',subject:'수학',startedAt:now.toISOString(),phase:'focus',endsAt:0,remaining:60,running:true,...over});
const nav={goBack:jest.fn()};

async function texts(el:React.ReactElement){
 let tree:any;await renderer.act(async()=>{tree=renderer.create(el)});
 const all=tree.root.findAllByType(Text).map((t:any)=>({text:[t.props.children].flat().join(''),props:t.props}));
 await renderer.act(async()=>tree.unmount());return all as {text:string;props:any}[];
}
/** 큰 재생 버튼(C안). 아이콘만 보이므로 접근성 이름으로 상태를 읽는다. */
const play=(tree:any)=>tree.root.findAll((n:any)=>n.props.testID==='radio-play'&&n.props.accessibilityRole==='button'&&typeof n.props.onPress==='function')[0];
const press=(tree:any,label:string)=>tree.root.findAll((n:any)=>n.props.accessibilityLabel===label&&typeof n.props.onPress==='function')[0];
const allText=(tree:any)=>tree.root.findAllByType(Text).map((n:any)=>[n.props.children].flat().join('')).join(' ');
beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
beforeEach(()=>{setSwitchesForTest({});resetCommuteRadioPrefsForTest();mockPlayer.skip.mockClear();mockPlayer.rate.mockClear();mockPlayer.state={status:'idle',index:0,total:0,step:null};mockPlayer.start.mockClear();mockPlayer.stop.mockClear();mockPlayer.seek.mockClear();mockRoutine.data=due(2);mockRoutine.dayKey=key;});

test('screen: today\'s review count and a start button that hands the queue and notes to the player',async()=>{
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(CommuteRadioScreen,{navigation:nav,route:{}}))});
 const start=play(tree);
 expect(start.props.accessibilityLabel).toBe('듣기 시작 · 2장');
 expect(start.props.disabled).toBe(false);
 await renderer.act(async()=>{start.props.onPress()});
 const [steps,notes]=mockPlayer.start.mock.calls[0];
 expect(steps.map((s:any)=>s.kind)).toEqual(['word','sentence','word','sentence']);
 expect(notes.size).toBe(2);
 await renderer.act(async()=>tree.unmount());
});

test('screen: during a focus run it explains why, and start is off',async()=>{
 mockRoutine.data={...due(2),bookTimer:focus()};
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(CommuteRadioScreen,{navigation:nav,route:{}}))});
 expect(allText(tree)).toContain('집중이 끝나면 들을 수 있어요');
 expect(play(tree).props.disabled).toBe(true);
 await renderer.act(async()=>tree.unmount());
});

test('screen: while playing it shows the word and pause / stop',async()=>{
 mockPlayer.state={status:'playing',index:1,total:4,card:1,cards:2,step:{wordId:'w',noteId:'n',kind:'sentence',front:'会社'}};
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(CommuteRadioScreen,{navigation:nav,route:{}}))});
 const t=tree.root.findAllByType(Text).map((n:any)=>[n.props.children].flat().join(''));
 expect(t).toEqual(expect.arrayContaining(['1 / 2장','会社','그만 듣기']));
 // #L67NF: 녹음 준비 중·듣는 중 표시는 없앴다.
 expect(t).not.toContain('듣는 중');expect(t).not.toContain('녹음 준비 중');
 expect(play(tree).props.accessibilityLabel).toBe('일시정지');
 await renderer.act(async()=>tree.unmount());
});

test('switch off: the screen rests and the player is never started',async()=>{
 setSwitchesForTest({device:{commuteRadio:false}});
 const t=(await texts(React.createElement(CommuteRadioScreen,{navigation:nav,route:{}}))).map(x=>x.text).join(' ');
 expect(t).toContain('통근 라디오를 잠시 쉬어요');
 expect(mockPlayer.start).not.toHaveBeenCalled();
});

test('study home line: "듣기 · 오늘 복습 N장", hidden with no review cards',async()=>{
 expect((await texts(React.createElement(CommuteRadioHomeLine,{onOpen:()=>{}}))).map(x=>x.text)).toEqual(['듣기 · 오늘 복습 2장']);
 mockRoutine.data=due(0);
 expect(await texts(React.createElement(CommuteRadioHomeLine,{onOpen:()=>{}}))).toEqual([]);
});

test('content/rate controls have selected states and sentence-only is passed to the player',async()=>{
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(CommuteRadioScreen,{navigation:nav,route:{}}))});
 const control=(label:string)=>press(tree,label);
 expect(control('예문만')).toBeUndefined(); // 설정은 보조 버튼 뒤에 있다
 await renderer.act(async()=>control('듣기 설정 열기').props.onPress());
 await renderer.act(async()=>control('예문만').props.onPress());
 expect(control('예문만').props.accessibilityState.checked).toBe(true);
 await renderer.act(async()=>control('1.2배속').props.onPress());expect(mockPlayer.rate).toHaveBeenCalledWith(1.2);
 await renderer.act(async()=>play(tree).props.onPress());
 expect(mockPlayer.start.mock.calls[0][0].map((s:any)=>s.kind)).toEqual(['sentence','sentence']);
 await renderer.act(async()=>tree.unmount());
});

test('registered Korean can be hidden and unavailable translations are honest',async()=>{
 mockPlayer.state={status:'playing',index:1,total:2,card:1,cards:1,step:{front:'会社',kind:'sentence',wordMeaning:'회사',sentence:'会社へ行きます。',sentenceMeaning:''}};
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(CommuteRadioScreen,{navigation:nav,route:{}}))});
 const text=()=>tree.root.findAllByType(Text).map((n:any)=>[n.props.children].flat().join('')).join(' ');
 const list=()=>tree.root.findAllByType(Text).map((n:any)=>[n.props.children].flat().join(''));
 // #KFFQU: 뜻·해석은 라벨과 가운뎃점 없이 그 글만 한 줄로 나온다.
 expect(list()).toEqual(expect.arrayContaining(['会社','회사','会社へ行きます。','등록된 한국어 해석이 없어요.']));expect(text()).not.toContain('단어 뜻');expect(text()).not.toContain('예문 해석');
 const toggle=()=>tree.root.findAll((n:any)=>n.props.accessibilityRole==='switch'&&typeof n.props.onPress==='function')[0];
 await renderer.act(async()=>toggle().props.onPress());expect(toggle().props.accessibilityState.checked).toBe(false);expect(list()).not.toContain('회사');expect(list()).not.toContain('등록된 한국어 해석이 없어요.');
 await renderer.act(async()=>tree.unmount());
});

test('guard: a focus run starting stops the radio; a break does not',async()=>{
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(CommuteRadioGuard))});
 expect(mockPlayer.stop).not.toHaveBeenCalled();
 mockRoutine.data={...due(2),bookTimer:focus({phase:'break'})};
 await renderer.act(async()=>{tree.update(React.createElement(CommuteRadioGuard))});
 expect(mockPlayer.stop).not.toHaveBeenCalled();
 mockRoutine.data={...due(2),bookTimer:focus()};
 await renderer.act(async()=>{tree.update(React.createElement(CommuteRadioGuard))});
 expect(mockPlayer.stop).toHaveBeenCalledTimes(1);
 await renderer.act(async()=>tree.unmount());
});

test('guard: turning the switch off stops the radio',async()=>{
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(CommuteRadioGuard))});
 await renderer.act(async()=>{setSwitchesForTest({device:{commuteRadio:false}})});
 expect(mockPlayer.stop).toHaveBeenCalledTimes(1);
 await renderer.act(async()=>tree.unmount());
});

test('C안 main screen: big play control, no next-up box (#KFFQU), settings and tips behind secondary controls',async()=>{
 const {radioQueue}=require('../lib/commuteRadio'),steps=radioQueue(mockRoutine.data,key);
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(CommuteRadioScreen,{navigation:nav,route:{}}))});
 // idle: the first recording is shown large and the second one peeks
 expect(play(tree)).toBeDefined();
 expect(tree.root.findAll((n:any)=>n.props.testID==='radio-now').length).toBeGreaterThan(0);
 // #KFFQU: "다음에 들을 내용" 칸은 없다. 지금 녹음 칸에는 가운뎃점이 한 글자도 없다.
 const nowTexts=()=>tree.root.findAll((n:any)=>n.props.testID==='radio-now')[0].findAllByType(Text).map((n:any)=>[n.props.children].flat().join(''));
 const noNext=()=>{expect(tree.root.findAll((n:any)=>n.props.testID==='radio-next').length).toBe(0);expect(allText(tree)).not.toContain('다음에 들을 내용');};
 noNext();
 expect(nowTexts()).toEqual(['단어 + 예문 2장',steps[0].front,steps[0].wordMeaning.trim()]);
 expect(nowTexts().join('')).not.toMatch(/[·•]/);
 // content/speed lists and the long explanation are not on the main screen until asked for
 expect(tree.root.findAll((n:any)=>n.props.accessibilityRole==='radio').length).toBe(0);
 expect(allText(tree)).not.toContain('기록·보상에 들어가지 않아요');
 const tip=tree.root.findAll((n:any)=>n.type==='InfoTip'&&n.props.label==='통근 라디오 안내 보기')[0];
 expect([tip.props.text].flat().join(' ')).toContain('기록·보상에 들어가지 않아요');
 await renderer.act(async()=>press(tree,'듣기 설정 열기').props.onPress());
 // #DZRN6: settings open as the timer-menu style card, not an inline section
 expect(tree.root.findAllByType(Text).filter((n:any)=>n.props.children==='듣기 설정').length).toBe(1);
 expect(tree.root.findAll((n:any)=>n.props.accessibilityRole==='radio'&&typeof n.props.onPress==='function').length).toBe(9); // 내용 3 + 속도 6(#SB23B 1.75·2 포함)
 expect(allText(tree)).toContain('한국어 표시');
 // previous/next are off before listening
 expect(press(tree,'이전 녹음').props.disabled).toBe(true);expect(press(tree,'다음 녹음').props.disabled).toBe(true);
 await renderer.act(async()=>tree.unmount());
 // playing the first recording: next peeks steps[1], previous is off, next seeks forward, speed chip steps to the next rate
 mockPlayer.state={status:'playing',index:0,total:steps.length,card:1,cards:2,step:steps[0],rate:1};
 await renderer.act(async()=>{tree=renderer.create(React.createElement(CommuteRadioScreen,{navigation:nav,route:{}}))});
 noNext();expect(nowTexts()).toEqual(['1 / 2장',steps[0].front,steps[0].wordMeaning.trim()]);
 expect(press(tree,'이전 녹음').props.disabled).toBe(true);
 await renderer.act(async()=>press(tree,'다음 녹음').props.onPress());expect(mockPlayer.seek).toHaveBeenCalledWith(1);
 await renderer.act(async()=>press(tree,'재생 속도 1배속').props.onPress());expect(mockPlayer.rate).toHaveBeenCalledWith(1.2);
 await renderer.act(async()=>tree.unmount());
 // last recording: the peek says so and next is off
 mockPlayer.state={...mockPlayer.state,index:steps.length-1,card:2,step:steps[steps.length-1]};
 await renderer.act(async()=>{tree=renderer.create(React.createElement(CommuteRadioScreen,{navigation:nav,route:{}}))});
 noNext();expect(allText(tree)).not.toContain('마지막 녹음이에요');expect(press(tree,'다음 녹음').props.disabled).toBe(true);
 // 예문 녹음: 단어 · 뜻 · (간격) · 예문 · 해석 순서, 라벨 없음
 const last=steps[steps.length-1];expect(nowTexts()).toEqual(['2 / 2장',last.front,last.wordMeaning.trim(),last.sentence,last.sentenceMeaning.trim()]);
 await renderer.act(async()=>tree.unmount());
});

test('#DZRN6 settings card: Korean switch drives the same state as the quick toggle, content is locked while listening',async()=>{
 mockPlayer.state={status:'playing',index:1,total:2,card:1,cards:1,step:{front:'会社',kind:'sentence',wordMeaning:'회사',sentence:'会社へ行きます。',sentenceMeaning:''}};
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(CommuteRadioScreen,{navigation:nav,route:{}}))});
 const card=()=>tree.root.findAllByType(Text).filter((n:any)=>n.props.children==='듣기 설정');
 expect(card().length).toBe(0);
 await renderer.act(async()=>press(tree,'듣기 설정 열기').props.onPress());
 expect(press(tree,'예문만').props.disabled).toBe(true);
 expect(allText(tree)).toContain('들을 내용을 바꾸려면 먼저 그만 듣기를 눌러 주세요.');
 const korean=tree.root.findAll((n:any)=>n.props.accessibilityLabel==='한국어 표시'&&typeof n.props.onValueChange==='function')[0];
 await renderer.act(async()=>korean.props.onValueChange(false));
 expect(tree.root.findAllByType(Text).map((n:any)=>[n.props.children].flat().join(''))).not.toContain('회사');
 const quick=tree.root.findAll((n:any)=>n.props.accessibilityRole==='switch'&&typeof n.props.onPress==='function')[0];
 expect(quick.props.accessibilityState.checked).toBe(false);
 await renderer.act(async()=>tree.unmount());
});

test('#JHKTB: "이 단어 음성이 이상해요" saves the playing word, skips it in the player, and the list can put it back',async()=>{
 const {radioQueue}=require('../lib/commuteRadio'),steps=radioQueue(mockRoutine.data,key);
 mockPlayer.state={status:'playing',index:0,total:steps.length,card:1,cards:2,step:steps[0],rate:1};
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(CommuteRadioScreen,{navigation:nav,route:{}}))});
 await renderer.act(async()=>press(tree,'듣기 설정 열기').props.onPress());
 expect(press(tree,'거른 단어 0개 보기')).toBeDefined();
 await renderer.act(async()=>{press(tree,'이 단어 음성이 이상해요').props.onPress();await new Promise(r=>setTimeout(r,0));});
 expect(mockPlayer.skip).toHaveBeenCalledWith(steps[0].noteId);
 const saved=commuteRadioPrefs().badAudio;
 expect(saved).toHaveLength(1);
 expect(saved[0]).toMatchObject({noteId:steps[0].noteId,wordId:steps[0].wordId,front:steps[0].front});
 expect(Number.isNaN(Date.parse(saved[0].at))).toBe(false);
 // the card closes and one quiet line says what happened
 expect(press(tree,'이 단어 음성이 이상해요')).toBeUndefined();
 expect(allText(tree)).toContain(`'${steps[0].front}' 단어를 뺐어요.`);
 // study data is untouched: listening filters never write to the routine store
 expect(mockRoutine.data.words.find((w:any)=>w.id===steps[0].wordId).issue).toBeUndefined();
 // the list shows the word and "다시 넣기" removes it
 await renderer.act(async()=>press(tree,'듣기 설정 열기').props.onPress());
 await renderer.act(async()=>press(tree,'거른 단어 1개 보기').props.onPress());
 expect(allText(tree)).toContain('거른 단어 1개');expect(allText(tree)).toContain('단어 공부에는 그대로 나와요');
 await renderer.act(async()=>{press(tree,steps[0].front+' 다시 넣기').props.onPress();await new Promise(r=>setTimeout(r,0));});
 expect(commuteRadioPrefs().badAudio).toEqual([]);expect(allText(tree)).toContain('거른 단어가 없어요.');
 await renderer.act(async()=>tree.unmount());
},WARM_TIMEOUT); // 목록의 ScrollView를 처음 불러올 때 느릴 수 있다

test('#JHKTB: a filtered word is left out before listening, and with nothing to show the row is off',async()=>{
 const {radioQueue}=require('../lib/commuteRadio'),steps=radioQueue(mockRoutine.data,key);
 resetCommuteRadioPrefsForTest({badAudio:[{noteId:steps[0].noteId,wordId:steps[0].wordId,front:steps[0].front,at:'2026-11-20T00:00:00.000Z'}]});
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(CommuteRadioScreen,{navigation:nav,route:{}}))});
 expect(play(tree).props.accessibilityLabel).toBe('듣기 시작 · 1장');
 await renderer.act(async()=>{play(tree).props.onPress()});
 expect(mockPlayer.start.mock.calls[0][0].every((s:any)=>s.noteId!==steps[0].noteId)).toBe(true);
 await renderer.act(async()=>tree.unmount());
 expect((await texts(React.createElement(CommuteRadioHomeLine,{onOpen:()=>{}}))).map(x=>x.text)).toEqual(['듣기 · 오늘 복습 1장']);
 mockRoutine.data=due(0);
 await renderer.act(async()=>{tree=renderer.create(React.createElement(CommuteRadioScreen,{navigation:nav,route:{}}))});
 await renderer.act(async()=>press(tree,'듣기 설정 열기').props.onPress());
 expect(press(tree,'이 단어 음성이 이상해요').props.disabled).toBe(true);
 await renderer.act(async()=>tree.unmount());
});

test('#HC56U deck picker: deck name on top, counts per deck, empty decks cannot be picked, the choice is remembered',async()=>{
 // two review cards due today; the second one was forgotten twice
 const base=due(2),second=base.words.filter((w:any)=>w.kind!=='sentence')[1];
 mockRoutine.data={...base,words:base.words.map((w:any)=>w.id===second.id?{...w,card:{...w.card,lapses:2}}:w)};
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(CommuteRadioScreen,{navigation:nav,route:{}}))});
 const chip=()=>tree.root.findAll((n:any)=>n.props.testID==='radio-deck'&&typeof n.props.onPress==='function')[0];
 const row=(id:string)=>tree.root.findAll((n:any)=>n.props.testID==='radio-deck-'+id&&typeof n.props.onPress==='function')[0];
 expect(chip().props.accessibilityLabel).toBe('듣는 덱 오늘 단어');
 expect(row('wrong')).toBeUndefined();
 await renderer.act(async()=>chip().props.onPress());
 expect(row('today').props.accessibilityLabel).toBe('오늘 단어 2개');expect(row('today').props.accessibilityState.checked).toBe(true);
 expect(row('wrong').props.accessibilityLabel).toBe('자주 틀린 단어 1개');
 expect(row('stale').props.accessibilityLabel).toBe('오래 안 본 단어 2개');
 expect(row('recent').props.accessibilityLabel).toBe('최근 배운 단어 0개');expect(row('recent').props.disabled).toBe(true);
 expect(row('favorite').props.disabled).toBe(true);
 await renderer.act(async()=>{row('wrong').props.onPress();await new Promise(r=>setTimeout(r,0));});
 expect(commuteRadioPrefs().deck).toBe('wrong');
 expect(row('wrong')).toBeUndefined(); // picking closes the popover
 expect(chip().props.accessibilityLabel).toBe('듣는 덱 자주 틀린 단어');
 expect(play(tree).props.accessibilityLabel).toBe('듣기 시작 · 1장');
 await renderer.act(async()=>{play(tree).props.onPress()});
 expect(new Set(mockPlayer.start.mock.calls[0][0].map((s:any)=>s.wordId))).toEqual(new Set([second.id]));
 await renderer.act(async()=>tree.unmount());
 // next time the screen opens the deck is still chosen
 await renderer.act(async()=>{tree=renderer.create(React.createElement(CommuteRadioScreen,{navigation:nav,route:{}}))});
 expect(chip().props.accessibilityLabel).toBe('듣는 덱 자주 틀린 단어');
 await renderer.act(async()=>tree.unmount());
});

test('#HC56U: picking another deck while listening stops the radio first; an empty remembered deck says so',async()=>{
 mockRoutine.data={...mockRoutine.data,words:mockRoutine.data.words.map((w:any,i:number)=>i===0?{...w,favorite:true}:w)};
 mockPlayer.state={status:'playing',index:0,total:4,card:1,cards:2,step:{wordId:'w',noteId:'n',kind:'word',front:'会社'}};
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(CommuteRadioScreen,{navigation:nav,route:{}}))});
 const chip=()=>tree.root.findAll((n:any)=>n.props.testID==='radio-deck'&&typeof n.props.onPress==='function')[0];
 await renderer.act(async()=>chip().props.onPress());
 expect(allText(tree)).toContain('다른 덱을 고르면 지금 듣던 것은 멈춰요.');
 const stale=tree.root.findAll((n:any)=>n.props.testID==='radio-deck-stale'&&typeof n.props.onPress==='function')[0];
 await renderer.act(async()=>{stale.props.onPress();await new Promise(r=>setTimeout(r,0));});
 expect(mockPlayer.stop).toHaveBeenCalledTimes(1);expect(commuteRadioPrefs().deck).toBe('stale');
 await renderer.act(async()=>tree.unmount());
 resetCommuteRadioPrefsForTest({deck:'recent'});mockPlayer.state={status:'idle',index:0,total:0,step:null};
 await renderer.act(async()=>{tree=renderer.create(React.createElement(CommuteRadioScreen,{navigation:nav,route:{}}))});
 expect(allText(tree)).toContain('이 덱에는 들을 단어가 없어요');expect(play(tree).props.disabled).toBe(true);
 await renderer.act(async()=>tree.unmount());
});
