import React,{useEffect,useMemo,useState} from 'react';
import {Pressable,ScrollView,View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {RootStackParamList} from '../../navigation/types';
import {DEFAULT_HOME_BOOKMARKS,HOME_BOOKMARK_OPTIONS,HomeBookmarkId,HomeBookmarkTab,loadHomeBookmarks,saveHomeBookmarks} from '../../lib/homeBookmarks';
import {getDay,studyProgress} from '../../lib/routineModel';
import {HomeNowCard} from './HomeNowCard';
import {HomeBookmarkPicker} from './HomeBookmarkPicker';
import {HomeBookmarkPresentation} from './HomeBookmarkPresentation';
import {MascotVisible} from './mascotVisibility';
import {Icon,Notice} from './ui';
import {useRoutine} from './RoutineProvider';
import {ThemeOverride,useTheme} from '../../theme/ThemeContext';
import {featureTheme,stdRadius,type Feature} from '../../theme/standard';
import {ExperienceModal as Modal} from './ExperienceModal';
import {StdButton,StdIconButton,StdRow,StdText,useStd} from './std';

/** 11/19: 지금 할 일의 기능색. 말하기는 하늘, 라디오(긴·통근)는 보라, 콘텐츠는 분홍, 나머지(공부·집중·루틴)는 연두. */
export function homeFeature(tab:HomeBookmarkTab):Feature{
 return tab==='speaking'?'speaking':tab==='radio'||tab==='commute'?'radio':tab==='content'?'creator':'focus';
}
const RECOMMEND={id:'recommend' as const,label:'추천',icon:'sparkles-outline' as const};

/**
 * 오늘 홈 '지금 할 일' (11/19 디자인 기준 A2). 카드 하나: 지금 할 일 줄 + 주 버튼(기능색) + '다른 할 일' 줄.
 * 예전 오른쪽 책갈피 13색 띠와 큰 친구 그림은 뺐다. 책갈피(추천·단어·손글씨·긴 라디오…)는 '다른 할 일' 창에서 고른다.
 * 저장하는 것은 예전과 같은 책갈피 목록뿐이고, 고른 칸이 여는 화면도 그대로다.
 */
export function HomeBookmarkCard({fallback,onFeature}:{fallback?:{label:string;onPress:()=>void};onFeature?:(feature:Feature)=>void}){
 const theme=useTheme(),{c}=useStd(),nav=useNavigation<NativeStackNavigationProp<RootStackParamList>>(),{data,dayKey,ready}=useRoutine(),insets=useSafeAreaInsets();
 const [bookmarks,setBookmarks]=useState<HomeBookmarkId[]>([...DEFAULT_HOME_BOOKMARKS]),[selected,setSelected]=useState<HomeBookmarkTab>('recommend'),[chooser,setChooser]=useState(false),[picker,setPicker]=useState(false),[loaded,setLoaded]=useState(false),[loadError,setLoadError]=useState(false),[loadAttempt,setLoadAttempt]=useState(0);
 const feature=homeFeature(selected),cardTheme=useMemo(()=>featureTheme(theme,feature),[theme,feature]);
 useEffect(()=>{onFeature?.(feature)},[feature,onFeature]);
 useEffect(()=>{let live=true;setLoaded(false);setLoadError(false);void loadHomeBookmarks().then(value=>{if(live){setBookmarks(value);setLoaded(true)}},()=>{if(live)setLoadError(true)});return()=>{live=false}},[loadAttempt]);
 const item=HOME_BOOKMARK_OPTIONS.find(option=>option.id===selected),words=studyProgress(getDay(data,dayKey));
 const open=()=>{if(!item)return;if(item.id==='words'||item.id==='focus'||item.id==='speaking'||item.id==='content'){const section=item.id==='words'?'word':item.id==='speaking'?'speak':item.id;nav.navigate('Main',{screen:'Study',params:{section}})}else if(item.id==='morning'||item.id==='evening')nav.navigate('GuidedRoutine',{slot:item.id});else nav.navigate(item.screen as 'LongRadio')};
 const tabs=[RECOMMEND,...bookmarks.map(id=>HOME_BOOKMARK_OPTIONS.find(option=>option.id===id)!)];
 const others=tabs.filter(tab=>tab.id!==selected).map(tab=>tab.label);
 const choose=(tab:HomeBookmarkTab)=>{setSelected(tab);setChooser(false)};
 return <><ThemeOverride theme={cardTheme}><View testID="home-bookmark-card" style={{backgroundColor:c.surface,borderRadius:stdRadius.card,overflow:'hidden',paddingTop:4}}>
  {/* 추천은 늘 붙어 있다(숨겨도 시계·말풍선 상태를 잃지 않게). */}
  <View style={{display:selected==='recommend'?'flex':'none'}} accessibilityElementsHidden={selected!=='recommend'} importantForAccessibility={selected==='recommend'?'auto':'no-hide-descendants'}>
   <HomeBookmarkPresentation.Provider value={{compact:true,active:selected==='recommend'}}><MascotVisible.Provider value={selected==='recommend'&&!picker}><HomeNowCard fallback={fallback}/></MascotVisible.Provider></HomeBookmarkPresentation.Provider>
  </View>
  {item?<View testID={'home-bookmark-content-'+item.id}>
   <StdRow icon={item.icon} title={item.id==='commute'?'이동하며 복습해요':item.title} subtitle={item.id==='words'&&words.total?`오늘 ${words.done}/${words.total}장 학습했어요.`:undefined}/>
   <View style={{paddingHorizontal:16,paddingTop:4,paddingBottom:16}}><StdButton label={item.button} disabled={!ready} onPress={open}/></View>
  </View>:null}
  <StdRow testID="home-bookmark-more" divider title={<StdText variant="body" tone={2} numberOfLines={1}>{others.length?'다른 할 일 · '+others.join(', '):'다른 할 일 · 책갈피 고르기'}</StdText>} accessibilityLabel="다른 할 일 고르기" onPress={()=>setChooser(true)}/>
 </View></ThemeOverride>
  {chooser?<Modal supportedOrientations={['portrait','landscape']} visible transparent animationType="fade" onRequestClose={()=>setChooser(false)}>
   <View style={{flex:1,justifyContent:'flex-end',alignItems:'center',backgroundColor:'rgba(0,0,0,0.5)'}}>
    <Pressable accessibilityRole="button" accessibilityLabel="다른 할 일 닫기" onPress={()=>setChooser(false)} style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/>
    <View testID="home-bookmark-chooser" accessibilityViewIsModal style={{width:'100%',maxWidth:480,maxHeight:'85%',borderTopLeftRadius:24,borderTopRightRadius:24,backgroundColor:c.surface,paddingTop:8,paddingBottom:Math.max(insets.bottom,16)}}>
     <View accessibilityElementsHidden style={{alignSelf:'center',width:36,height:4,borderRadius:2,backgroundColor:c.line}}/>
     <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingLeft:20,paddingRight:8,minHeight:52}}><StdText variant="section" accessibilityRole="header">다른 할 일</StdText><StdIconButton icon="close" label="닫기" onPress={()=>setChooser(false)}/></View>
     <ScrollView accessibilityRole="tablist" accessibilityLabel="홈 콘텐츠">
      {tabs.map((tab,i)=>{const active=selected===tab.id;return <Pressable key={tab.id} testID={'home-bookmark-'+tab.id} accessibilityRole="tab" accessibilityLabel={tab.label} accessibilityState={{selected:active}} onPress={()=>choose(tab.id)} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:12,minHeight:56,paddingHorizontal:20,borderTopWidth:i?1:0,borderColor:c.line,backgroundColor:pressed?c.pressed:'transparent'})}>
       <Icon name={(active?tab.icon.replace('-outline',''):tab.icon) as React.ComponentProps<typeof Icon>['name']} size={21} color={active?c.text:c.text2}/><View style={{flex:1}}><StdText variant="strong" tone={active?1:2}>{tab.label}</StdText></View>{active?<Icon name="checkmark" size={20} color={c.text}/>:null}
      </Pressable>})}
      <StdRow testID="home-bookmark-settings" divider inset={20} icon="settings-outline" iconBare iconColor={c.text2} title="책갈피 고르기" accessibilityLabel="홈 책갈피 설정" disabled={!loaded} onPress={()=>{setChooser(false);setPicker(true)}}/>
     </ScrollView>
    </View>
   </View>
  </Modal>:null}
  {picker?<HomeBookmarkPicker initial={bookmarks} onCancel={()=>setPicker(false)} onSave={async ids=>{const saved=await saveHomeBookmarks(ids);setBookmarks(saved);if(selected!=='recommend'&&!saved.includes(selected))setSelected('recommend');setPicker(false)}}/>:null}
  {loadError?<Notice tone="warning" actionLabel="책갈피 다시 확인" onAction={()=>setLoadAttempt(value=>value+1)}>저장된 책갈피를 확인하지 못했어요. 다시 확인하기 전에는 설정을 바꿀 수 없어요.</Notice>:null}</>;
}
