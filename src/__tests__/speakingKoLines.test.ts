// BL-44: on the day's records, a Japanese answer shows a small grey Korean line under each feedback line; Korean ones do not.
import React from 'react';
import {Text} from 'react-native';
import {emptyData} from '../lib/routineModel';
import {attachSpeakingFeedback,saveSpeakingAnswer} from '../lib/speaking';

jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Pressable,Text:T,View}=require('react-native');
 return {
  CardView:({children}:{children:React.ReactNode})=>R.createElement(View,null,children),
  Copy:({children}:{children:React.ReactNode})=>R.createElement(T,null,children),
  Link:({label,onPress}:{label:string;onPress:()=>void})=>R.createElement(Pressable,{onPress},R.createElement(T,null,label)),
 };
});
const renderer=require('react-test-renderer');
const {SpeakingDayRecords}=require('../features/routine/SpeakingDayRecords');
beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});

const at=Date.parse('2026-11-08T10:00:00+09:00'),day='2026-11-08',v={relevant:true,repetitive:false};
const record=(feedback:Parameters<typeof attachSpeakingFeedback>[2])=>attachSpeakingFeedback(saveSpeakingAnswer(emptyData(),{id:'r',topicId:'japanese',topicTitle:'일본어',question:'週末は何をしましたか？',answer:'公園を散歩しました。',seconds:30},at),'r',feedback,v);

async function open(data:ReturnType<typeof record>){
 let tree:any;
 await renderer.act(async()=>{tree=renderer.create(React.createElement(SpeakingDayRecords,{data,day}))});
 const link=tree.root.findAllByType(Text).find((t:any)=>t.props.children==='말한 내용 보기');
 let n=link;while(!n.props.onPress)n=n.parent;
 await renderer.act(async()=>n.props.onPress());
 return tree;
}

test('a Japanese answer shows the three Korean lines under the Japanese ones',async()=>{
 const tree=await open(record({good:'よく話せました。',missed:'理由を足しましょう。',followUp:'誰と行きましたか？',goodKo:'잘 말했어요.',missedKo:'이유를 더해요.',followUpKo:'누구와 갔나요?'}));
 const lines=tree.root.findAllByProps({testID:'speaking-ko-line'}).filter((n:any)=>typeof n.type!=='string').map((n:any)=>n.findByType(Text).props.children);
 expect(lines).toEqual(['잘 말했어요.','이유를 더해요.','누구와 갔나요?']);
 const texts=tree.root.findAllByType(Text).map((t:any)=>t.props.children);
 expect(texts.indexOf('잘 말했어요.')).toBe(texts.indexOf('よく話せました。')+1);
 tree.unmount();
});
test('Korean feedback and older records show no extra lines',async()=>{
 const tree=await open(record({good:'좋아요.',missed:'없어요.',followUp:'왜요?'}));
 expect(tree.root.findAllByProps({testID:'speaking-ko-line'})).toHaveLength(0);
 tree.unmount();
});
