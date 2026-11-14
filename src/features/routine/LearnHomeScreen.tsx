import React,{useState} from 'react';
import {View} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../../navigation/types';
import {todayKey} from '../../lib/dateUtils';
import {saveLearnLink} from '../../lib/learnLinkFlow';
import {SOURCE_LABEL,STATUS_LABEL,dueCards,linkStatus,markReviewed,type LearnLink} from '../../lib/learnLinks';
import {updateLearnLinks} from '../../lib/learnLinksStore';
import {space} from '../../theme/tokens';
import {InfoTip} from './InfoTip';
import {LearnReviewSection} from './LearnCards';
import {useLearnFlow,useLearnLinks} from './useLearnLinks';
import {TodayVideosCard} from '../videos/TodayVideosCard';
import {Action,CardView,Copy,EmptyState,Field,Link,LoadingState,NavCard,Notice,Page,u} from './ui';

type Nav=NativeStackNavigationProp<RootStackParamList>;
const SOURCE_ICON={youtube:'logo-youtube',instagram:'logo-instagram',web:'link-outline'} as const;
const shortDate=(iso:string)=>{const d=new Date(iso);return `${d.getMonth()+1}월 ${d.getDate()}일`;};

export function learnLinkSubtitle(link:LearnLink,busy?:'fetching'|'analyzing'){
 const status=busy==='fetching'?'자막 가져오는 중':busy==='analyzing'?'정리하는 중':STATUS_LABEL[linkStatus(link)];
 return `${SOURCE_LABEL[link.source]} · ${shortDate(link.savedAt)} · ${status}`;
}

export function LearnHomeScreen(){
 const nav=useNavigation<Nav>(),{links,ready,error:loadError}=useLearnLinks(),flow=useLearnFlow();
 const [input,setInput]=useState(''),[saving,setSaving]=useState(false),[error,setError]=useState('');
 const today=todayKey(),due=dueCards(links,today);
 const save=async()=>{
  if(saving||!input.trim())return;
  setSaving(true);setError('');
  try{const {id}=await saveLearnLink(input);setInput('');nav.navigate('LearnLinkDetail',{id});}
  catch(e){setError(e instanceof Error?e.message:'저장하지 못했어요.');}
  finally{setSaving(false);}
 };
 const paste=async()=>{try{const text=await Clipboard.getStringAsync();if(text)setInput(text.trim());}catch{}};
 return <Page title="배움">
  <TodayVideosCard/>
  <LearnReviewSection items={due} onDone={item=>{void updateLearnLinks(list=>markReviewed(list,item.linkId,item.card.id,today)).catch(()=>{});}}/>
  <CardView>
   <View style={u.between}>
    <View style={u.row}><Copy variant="section">링크 저장</Copy><InfoTip label="링크 저장 도움말" text={['유튜브는 자막을 읽어 바로 정리해요.','인스타그램·다른 글은 내용을 붙여 넣으면 정리해요.']}/></View>
    <Link label="붙여넣기" onPress={()=>void paste()}/>
   </View>
   <Field accessibilityLabel="링크 주소" value={input} onChangeText={v=>{setInput(v);setError('');}} placeholder="유튜브·인스타그램 링크" clearable onSubmit={()=>void save()} error={error||undefined}/>
   <Action label="저장" onPress={()=>void save()} loading={saving} disabled={!input.trim()} trail="learn-save"/>
  </CardView>
  {loadError?<Notice tone="error">{loadError}</Notice>
  :!ready?<LoadingState label="링크를 불러오는 중…"/>
  :links.length?<View style={{gap:space.xs}}>
   <Copy variant="section">저장한 링크</Copy>
   {links.map(link=><NavCard key={link.id} icon={SOURCE_ICON[link.source]} title={link.title} subtitle={learnLinkSubtitle(link,flow.busy[link.id])} onPress={()=>nav.navigate('LearnLinkDetail',{id:link.id})}/>)}
  </View>
  :<EmptyState title="아직 저장한 링크가 없어요" description="좋았던 영상이나 글을 저장해 보세요."/>}
 </Page>;
}
