import React,{useState} from 'react';
import {Pressable,Text,View,useWindowDimensions} from 'react-native';
import {ExperienceModal as Modal} from './ExperienceModal';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {albumCardLine,albumNav,albumSceneCount,albumSceneSentence,AlbumSceneView,albumSummary,albumView,albumWeekLabel,weekStart} from '../../lib/friendAlbum';
import type {RootStackParamList} from '../../navigation/types';
import {useTheme} from '../../theme/ThemeContext';
import {colorRoles} from '../../theme/roles';
import {friendTile} from '../../theme/themes';
import {koreanTitle,radii,space,type} from '../../theme/tokens';
import type {AnimalActionId,AnimalCharacterId} from './animalAssets';
import {useReducedMotion} from './motion';
import {useRoutine} from './RoutineProvider';
import {Action,CardView,Copy,Icon,Mascot,Page,u} from './ui';
import {displayAnimalId} from './animalPresentation';

const GAP=8,BIG_TEXT=1.3,PAGE_GUTTER=32,PAGE_MAX=460;
type Nav=NativeStackNavigationProp<RootStackParamList>;
const friend=(s:AlbumSceneView)=>displayAnimalId(s.friend as AnimalCharacterId),action=(s:AlbumSceneView)=>s.action as AnimalActionId;
const tileColor=(dark:boolean,id:AnimalCharacterId)=>(friendTile[dark?'dark':'light'] as Partial<Record<AnimalCharacterId,string>>)[id]??friendTile[dark?'dark':'light'].C04;

/** BL-79: 친구 색 바탕 위 정지 그림. 칸이 많아 움직이지 않는다. */
function Poster({scene,size,crop=1.25}:{scene:AlbumSceneView;size:number;crop?:number}){
 const {isDark}=useTheme();
 return <View style={{width:size,height:size,overflow:'hidden',alignItems:'center',justifyContent:'center',backgroundColor:tileColor(isDark,friend(scene))}}>
  <Mascot character={friend(scene)} action={action(scene)} size={size*crop} staticPose interactive={false}/>
 </View>;
}
function Tile({scene,size,onOpen}:{scene:AlbumSceneView;size:number;onOpen:()=>void}){
 const theme=useTheme(),role=colorRoles(theme);
 return <Pressable accessibilityRole="button" accessibilityLabel={`${scene.name} 크게 보기`} onPress={onOpen} style={{width:size,borderRadius:radii.card,overflow:'hidden',backgroundColor:theme.colors.card}}>
  <Poster scene={scene} size={size}/>
  {scene.first?<View style={{position:'absolute',top:6,left:6,paddingHorizontal:8,paddingVertical:2,borderRadius:radii.chip,backgroundColor:role.primary.fill}}><Text style={[type.caption,{color:role.primary.on}]}>처음</Text></View>:null}
  <View style={{padding:space.xs,gap:2}}><Copy {...koreanTitle.props} style={koreanTitle.style} size={13} weight="700" numberOfLines={2}>{scene.name}</Copy><Copy muted size={11}>{albumSceneCount(scene)}</Copy></View>
 </Pressable>;
}
/** 공유·저장 없이 그 장면을 한 번 움직여 보여 준다(움직임 줄이기면 정지). */
function SceneSheet({scene,onClose}:{scene:AlbumSceneView;onClose:()=>void}){
 const {colors:c,isDark}=useTheme(),insets=useSafeAreaInsets(),reduced=useReducedMotion(),said=albumSceneSentence(scene);
 return <Modal supportedOrientations={['portrait','landscape']} visible transparent animationType={reduced?'none':'slide'} onRequestClose={onClose}>
  <View style={{flex:1,justifyContent:'flex-end',alignItems:'center',backgroundColor:'rgba(20,30,25,0.35)'}}>
   <Pressable accessibilityRole="button" accessibilityLabel="장면 닫기" onPress={onClose} style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/>
   <View testID="album-sheet" style={{width:'100%',maxWidth:480,borderTopLeftRadius:30,borderTopRightRadius:30,backgroundColor:c.background,paddingHorizontal:16,paddingTop:12,paddingBottom:Math.max(insets.bottom,16),gap:space.sm}}>
    <View accessibilityElementsHidden style={{alignSelf:'center',width:36,height:4,borderRadius:2,backgroundColor:c.border}}/>
    <View style={{height:300,borderRadius:radii.stage,overflow:'hidden',alignItems:'center',justifyContent:'center',backgroundColor:tileColor(isDark,friend(scene))}}><Mascot character={friend(scene)} action={action(scene)} size={280} interactive={false}/></View>
    <Copy size={19} weight="800">{scene.name}</Copy>
    <View style={{gap:2}}><Copy muted>{said.line}</Copy><Copy muted size={13}>{said.days}</Copy></View>
    <Action secondary label="닫기" onPress={onClose}/>
   </View>
  </View>
 </Modal>;
}
function WeekArrow({label,icon,week,onPick}:{label:string;icon:'chevron-back'|'chevron-forward';week:string|null;onPick:(week:string)=>void}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled:!week}} disabled={!week} onPress={week?()=>onPick(week):undefined} hitSlop={8} style={{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center',opacity:week?1:.3}}><Icon name={icon}/></Pressable>;
}
export function FriendAlbumScreen(){
 const {data,dayKey}=useRoutine(),{colors:c}=useTheme(),{width,fontScale}=useWindowDimensions(),thisWeek=weekStart(dayKey);
 const [picked,setPicked]=useState<string|null>(null),[opened,setOpened]=useState<string|null>(null);
 const week=picked??thisWeek,view=albumView(data,week),nav=albumNav(week,thisWeek);
 const columns=fontScale>=BIG_TEXT?2:3,size=(Math.min(width,PAGE_MAX)-PAGE_GUTTER-GAP*(columns-1))/columns;
 const scene=view.scenes.find(s=>`${s.friend}:${s.action}`===opened);
 return <Page title="친구 앨범">
  <View style={u.between}>
   <WeekArrow label="지난주" icon="chevron-back" week={nav.prev} onPick={setPicked}/>
   <View style={{flex:1,alignItems:'center'}}><Copy weight="700">{albumWeekLabel(week,thisWeek)}</Copy></View>
   <WeekArrow label="다음 주" icon="chevron-forward" week={nav.next} onPick={setPicked}/>
  </View>
  {view.scenes.length?<>
   <Copy muted size={13}>{albumSummary(view,thisWeek)}</Copy>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:GAP}}>{view.scenes.map(s=><Tile key={`${s.friend}:${s.action}`} scene={s} size={size} onOpen={()=>setOpened(`${s.friend}:${s.action}`)}/>)}</View>
  </>:<View style={{padding:space.lg,borderRadius:radii.card,borderWidth:1,borderStyle:'dashed',borderColor:c.border}}><Copy muted style={{textAlign:'center'}}>이번 주는 아직 만난 장면이 없어요. 루틴이나 공부를 마치면 친구가 여기 모여요.</Copy></View>}
  {scene?<SceneSheet scene={scene} onClose={()=>setOpened(null)}/>:null}
 </Page>;
}
/** 기록 탭 달력 맨 위 한 줄. 이번 주 장면이 없으면 자리를 차지하지 않는다. */
export function AlbumRecordsCard(){
 const {data,dayKey}=useRoutine(),nav=useNavigation<Nav>(),view=albumView(data,weekStart(dayKey));
 if(!view.scenes.length)return null;
 return <Pressable accessibilityRole="button" accessibilityLabel="이번 주 친구 앨범 열기" onPress={()=>nav.navigate('FriendAlbum')}><CardView>
  <View style={{flexDirection:'row',alignItems:'center',gap:space.sm}}>
   <View style={{flexDirection:'row'}}>{view.scenes.slice(0,3).map((s,i)=><View key={`${s.friend}:${s.action}`} style={{marginLeft:i?-14:0,borderRadius:radii.chip,overflow:'hidden'}}><Poster scene={s} size={44}/></View>)}</View>
   <View style={{flex:1,gap:2}}><Copy weight="700">이번 주 친구 앨범</Copy><Copy muted size={13}>{albumCardLine(view)}</Copy></View>
   <Icon name="chevron-forward"/>
  </View>
 </CardView></Pressable>;
}
