// 11/16 답 가이드·질문 범위·프로젝트 메모 조각(시안 1·2·5·6·7번): 짜임 칩 한 줄, "이 주제 답 짜임" 카드, 아래에서 올라오는 시트,
// 답 가이드 시트, 질문 범위 고르기(칩·수준·겹치지 않게), 범위 직접 적기 시트, 프로젝트 메모 시트.
import React,{useEffect,useState} from 'react';
import {KeyboardAvoidingView,Platform,Pressable,ScrollView,StyleSheet,Switch,Text,TextInput,View} from 'react-native';
import {ExperienceModal} from '../ExperienceModal';
import type {StoredScope} from '../../../lib/speakingArchive';
import {PROJECTS_MAX,SCOPE_LEVELS,SCOPE_MAX,topicScope,type GuideKey,type ScopeLevel,type SpeakingGuide} from '../../../../supabase/functions/_shared/speakingGuides';
import {FG,MUTED} from './SpeakingShell';
import {SpeakPill} from './SpeakingRows';
import {SPEAKING_ACCENT,SPEAKING_ACCENT_SOFT} from './speakingTheme';

/** 가이드 이름(시트 제목). 주제 가이드는 주제 이름으로 부르고, 기타가 고른 가이드는 이 이름으로. */
export const GUIDE_NAMES:Record<GuideKey,string>={exec:'임원 면접',tech:'기술 면접',en:'영어 면접',ja:'일본어 말하기',elec:'전기공사기사',life:'삶과 생각',prep:'기본(PREP)',project:'내 프로젝트 설명',day:'오늘 있었던 일',pitch:'1분 발표'};

/** 짜임 칩 한 줄: 결론 › 경험 하나 › … (+ 길이). */
export function StructureFlow({steps,length,testID}:{steps:readonly string[];length?:string;testID?:string}){
 return <View testID={testID} accessible accessibilityLabel={'답 짜임: '+steps.join(', ')+(length?', '+length:'')} style={s.flow}>
  {steps.map((t,i)=><React.Fragment key={t+i}>{i?<Text style={s.sep}>›</Text>:null}<View style={s.step}><Text style={s.stepText}>{t}</Text></View></React.Fragment>)}
  {length?<Text style={s.len}>{length}</Text>:null}
 </View>;
}

/** 주제 페이지 "이 주제 답 짜임" 카드. [가이드 ›]를 누르면 시트. */
export function GuideCard({guide,onOpen}:{guide:SpeakingGuide;onOpen:()=>void}){
 return <View style={s.card}>
  <View style={s.cardHead}>
   <Text style={s.cardLabel}>이 주제 답 짜임</Text>
   <Pressable accessibilityRole="button" accessibilityLabel="답 가이드 보기" onPress={onOpen} hitSlop={12}><Text style={s.more}>가이드 ›</Text></Pressable>
  </View>
  <StructureFlow steps={guide.short}/>
 </View>;
}

/** 아래에서 올라오는 어두운 시트. 바깥을 누르면 닫힌다(막 이름 `${label} 닫기`). */
export function SpeakSheet({open,onClose,label,title,children}:{open:boolean;onClose:()=>void;label:string;title?:string;children:React.ReactNode}){
 if(!open)return null;
 return <ExperienceModal trailName={label} transparent animationType="slide" supportedOrientations={['portrait']} onRequestClose={onClose}>
  <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={s.sheetFill}>
   <Pressable accessibilityRole="button" accessibilityLabel={label+' 닫기'} onPress={onClose} style={[StyleSheet.absoluteFill,s.dim]}/>
   <View accessibilityViewIsModal style={s.sheet}>
    <View style={s.handle}/>
    {title?<Text accessibilityRole="header" style={s.sheetTitle}>{title}</Text>:null}
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:12,paddingBottom:8}} showsVerticalScrollIndicator={false}>{children}</ScrollView>
   </View>
  </KeyboardAvoidingView>
 </ExperienceModal>;
}

/** "답 가이드 보기" 시트(스펙 6번 글 그대로): 칸 순서, 안내 줄, 길이. */
export function GuideSheet({open,onClose,guide,title}:{open:boolean;onClose:()=>void;guide:SpeakingGuide;title?:string}){
 return <SpeakSheet open={open} onClose={onClose} label="답 가이드" title={(title??GUIDE_NAMES[guide.key])+' 답 가이드'}>
  <StructureFlow steps={guide.parts}/>
  <View testID="guide-sheet-lines" style={{gap:8}}>{(guide.sheet??guide.looks).map(l=><View key={l} style={s.bulletRow}><Text style={s.bullet}>·</Text><Text style={s.sheetLine}>{l}</Text></View>)}</View>
  <Text style={s.meta}>{'길이 '+guide.length}</Text>
 </SpeakSheet>;
}

/** 작은 고르기 칩. on이면 포인트색 테두리. */
export function ScopeChip({text,on=false,dashed=false,onPress,label}:{text:string;on?:boolean;dashed?:boolean;onPress:()=>void;label?:string}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label??text} accessibilityState={{selected:on}} onPress={onPress} hitSlop={{top:6,bottom:6}}
  style={({pressed})=>[s.chip,on?s.chipOn:null,dashed?s.chipDashed:null,{opacity:pressed?.7:1}]}>
  <Text numberOfLines={1} style={[s.chipText,on?{color:SPEAKING_ACCENT,fontWeight:'700'}:null,dashed?{color:FG}:null]}>{text}</Text>
 </Pressable>;
}

/** 칩 하나를 누름: '전체'는 모두 끔, 다른 칩은 켜고 끈다(주제 칩 순서 유지). */
export function toggleScopeChip(all:readonly string[],chosen:readonly string[]|undefined,chip:string|null):string[]{
 if(chip===null)return [];
 const set=new Set(chosen??[]);if(set.has(chip))set.delete(chip);else set.add(chip);
 return all.filter(c=>set.has(c));
}

/**
 * 질문 범위 카드(시안 7번): 칩(여럿, "전체"), 수준(기술·영어 면접), "＋ 직접 적기", "겹치지 않게". 바꿀 때마다 onChange(새 범위)로 바로 저장한다.
 * summary: 머리 오른쪽 작은 글(고른 범위).
 */
export function ScopeEditor({topicId,scope,summary,onChange,onCustom}:{topicId:string;scope:StoredScope;summary:string;onChange:(next:Omit<StoredScope,'recentIncludes'>)=>void;onCustom:()=>void}){
 const t=topicScope(topicId);if(!t)return null;
 const {recentIncludes:_,...cur}=scope,chips=cur.chips??[];
 const set=(patch:Partial<StoredScope>)=>{const next:Record<string,unknown>={...cur,...patch};for(const k of Object.keys(next))if(next[k]===undefined)delete next[k];onChange(next as Omit<StoredScope,'recentIncludes'>)};
 const custom=[cur.include,cur.exclude?'빼기: '+cur.exclude:''].filter(Boolean).join(' · ');
 return <View testID="scope-card" style={s.card}>
  <View style={s.cardHead}><Text style={s.scopeHead}>질문 범위</Text><Text numberOfLines={1} style={s.scopeSum}>{summary||'전체'}</Text></View>
  <View accessibilityRole="none" accessibilityLabel="질문 범위" style={s.chips}>
   {t.chips.length?<ScopeChip text="전체" label="범위 전체" on={!chips.length} onPress={()=>set({chips:undefined})}/>:null}
   {t.chips.map(c=><ScopeChip key={c} text={c} on={chips.includes(c)} onPress={()=>{const next=toggleScopeChip(t.chips,chips,c);set({chips:next.length?next:undefined})}}/>)}
   {custom?<ScopeChip text={custom} label={'직접 적은 범위 '+custom+' 고치기'} on onPress={onCustom}/>:null}
   <ScopeChip text="＋ 직접 적기" label="범위 직접 적기" dashed onPress={onCustom}/>
  </View>
  {t.levels?<>
   <Text style={[s.scopeHead,{marginTop:4}]}>수준</Text>
   <View accessibilityRole="radiogroup" style={s.seg}>{SCOPE_LEVELS.map(l=>{const on=cur.level===l;return <Pressable key={l} accessibilityRole="radio" accessibilityLabel={'수준 '+l} accessibilityState={{checked:on}} onPress={()=>set({level:on?undefined:l as ScopeLevel})} style={[s.segItem,on?s.segOn:null]}><Text style={[s.segText,on?{color:FG,fontWeight:'700'}:null]}>{l}</Text></Pressable>})}</View>
  </>:null}
  <View style={[s.cardHead,{marginTop:4}]}>
   <Text style={s.scopeHead}>겹치지 않게</Text>
   <Switch testID="겹치지 않게" accessibilityLabel="겹치지 않게" value={cur.avoidRepeats!==false} onValueChange={on=>set({avoidRepeats:on?undefined:false})} trackColor={{true:SPEAKING_ACCENT,false:'rgba(120,120,128,0.4)'}}/>
  </View>
  <Text style={s.meta}>최근 받은 질문 20개의 개념은 피해서 내요. 같은 개념만 계속 나오지 않아요.</Text>
 </View>;
}

const inputProps={placeholderTextColor:'rgba(235,235,245,0.35)',selectionColor:SPEAKING_ACCENT,keyboardAppearance:'dark' as const};
/** "범위 직접 적기" 시트: 묻고 싶은 것(쉼표로 여럿), 최근 적은 범위, 빼고 싶은 것. 각 80자. */
export function CustomScopeSheet({open,onClose,scope,onSave,saveLabel='이 범위로 질문 받기'}:{open:boolean;onClose:()=>void;scope:StoredScope;onSave:(include:string,exclude:string)=>void;saveLabel?:string}){
 const [inc,setInc]=useState(scope.include??''),[exc,setExc]=useState(scope.exclude??'');
 useEffect(()=>{if(open){setInc(scope.include??'');setExc(scope.exclude??'')}},[open]);// eslint-disable-line react-hooks/exhaustive-deps
 return <SpeakSheet open={open} onClose={onClose} label="범위 직접 적기" title="범위 직접 적기">
  <Text style={s.meta}>이 주제에서 묻고 싶은 것만 적어요. 여러 개면 쉼표로.</Text>
  <TextInput testID="범위 직접 적기 입력" accessibilityLabel="묻고 싶은 범위" value={inc} onChangeText={setInc} maxLength={SCOPE_MAX.include} placeholder="예: React 상태 관리, 렌더링 최적화" style={s.input} {...inputProps}/>
  {scope.recentIncludes?.length?<>
   <Text style={s.meta}>최근 적은 범위</Text>
   <View style={s.chips}>{scope.recentIncludes.map(r=><ScopeChip key={r} text={r} label={'최근 범위 '+r} on={inc===r} onPress={()=>setInc(r)}/>)}</View>
  </>:null}
  <Text style={s.meta}>빼고 싶은 개념도 적을 수 있어요</Text>
  <TextInput testID="범위 빼기 입력" accessibilityLabel="빼고 싶은 범위" value={exc} onChangeText={setExc} maxLength={SCOPE_MAX.exclude} placeholder="빼기: OSI 7계층, 정렬 알고리즘" style={s.input} {...inputProps}/>
  <View style={s.btnRow}>
   <View style={{flex:1}}><SpeakPill big text="취소" onPress={onClose}/></View>
   <View style={{flex:1.6}}><SpeakPill big tone="accent" text={saveLabel} onPress={()=>onSave(inc.trim(),exc.trim())}/></View>
  </View>
 </SpeakSheet>;
}

/** 내 프로젝트 설명: 프로젝트 메모 1~3개(각 120자). 이름·회사 같은 개인정보는 빼고. */
export function ProjectNotesSheet({open,onClose,projects,onSave,saveLabel='저장'}:{open:boolean;onClose:()=>void;projects:readonly string[];onSave:(notes:string[])=>void;saveLabel?:string}){
 const [notes,setNotes]=useState<string[]>(()=>projects.length?[...projects]:['']);
 useEffect(()=>{if(open)setNotes(projects.length?[...projects]:[''])},[open]);// eslint-disable-line react-hooks/exhaustive-deps
 const filled=notes.filter(n=>n.trim()).length;
 return <SpeakSheet open={open} onClose={onClose} label="프로젝트 메모" title="내 프로젝트 메모">
  <Text style={s.meta}>{'면접관이 읽을 프로젝트 소개를 1~'+PROJECTS_MAX.count+'개 적어 주세요(각 '+PROJECTS_MAX.chars+'자). 이 메모로 꼬리 질문을 해요. 회사 이름이나 개인정보는 빼고 적어 주세요.'}</Text>
  {notes.map((n,i)=><View key={i} style={{gap:4}}>
   <Text style={s.scopeHead}>{'프로젝트 '+(i+1)}</Text>
   <TextInput testID={'프로젝트 메모 '+(i+1)} accessibilityLabel={'프로젝트 메모 '+(i+1)} multiline value={n} onChangeText={v=>setNotes(xs=>xs.map((x,j)=>j===i?v:x))} maxLength={PROJECTS_MAX.chars} placeholder="예: 동네 가게 예약 앱, React Native · Supabase, 혼자 만들고 사용자 200명" style={[s.input,{minHeight:64,textAlignVertical:'top'}]} {...inputProps}/>
  </View>)}
  {notes.length<PROJECTS_MAX.count?<ScopeChip text="＋ 프로젝트 더하기" dashed onPress={()=>setNotes(xs=>[...xs,''])}/>:null}
  <View style={s.btnRow}>
   <View style={{flex:1}}><SpeakPill big text="취소" onPress={onClose}/></View>
   <View style={{flex:1.6}}><SpeakPill big tone="accent" text={saveLabel} disabled={!filled} onPress={()=>onSave(notes.map(n=>n.trim()).filter(Boolean))}/></View>
  </View>
 </SpeakSheet>;
}

/** 내 프로젝트 설명 주제 페이지의 메모 카드. */
export function ProjectNotesCard({projects,onEdit}:{projects:readonly string[];onEdit:()=>void}){
 return <View testID="project-notes-card" style={s.card}>
  <View style={s.cardHead}><Text style={s.scopeHead}>내 프로젝트 메모</Text><Pressable accessibilityRole="button" accessibilityLabel="프로젝트 메모 고치기" onPress={onEdit} hitSlop={12}><Text style={s.more}>{projects.length?'고치기 ›':'적기 ›'}</Text></Pressable></View>
  {projects.length?projects.map((p,i)=><Text key={i} numberOfLines={2} style={s.note}>{(i+1)+'. '+p}</Text>)
   :<Text style={s.meta}>프로젝트 메모를 먼저 적으면 그 프로젝트로 꼬리 질문을 해요.</Text>}
 </View>;
}

const s=StyleSheet.create({
 flow:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:4},
 step:{paddingHorizontal:8,paddingVertical:3,borderRadius:9,backgroundColor:SPEAKING_ACCENT_SOFT},stepText:{color:SPEAKING_ACCENT,fontSize:12,fontWeight:'600'},
 sep:{color:'rgba(235,235,245,0.3)',fontSize:12},len:{marginLeft:'auto',color:MUTED,fontSize:11.5,paddingLeft:6},
 card:{borderRadius:14,paddingHorizontal:12,paddingVertical:11,backgroundColor:'#1C1C1F',gap:7},
 cardHead:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8},
 cardLabel:{color:MUTED,fontSize:12,fontWeight:'600'},more:{color:SPEAKING_ACCENT,fontSize:12,fontWeight:'700'},
 scopeHead:{color:FG,fontSize:13,fontWeight:'700'},scopeSum:{color:SPEAKING_ACCENT,fontSize:12,fontWeight:'600',flexShrink:1},
 chips:{flexDirection:'row',flexWrap:'wrap',gap:6},
 chip:{paddingHorizontal:11,paddingVertical:6,borderRadius:14,borderWidth:1,borderColor:'rgba(255,255,255,0.14)',backgroundColor:'rgba(118,118,128,0.2)',maxWidth:'100%'},
 chipOn:{backgroundColor:'rgba(94,200,255,0.22)',borderColor:SPEAKING_ACCENT},chipDashed:{borderStyle:'dashed'},chipText:{color:'rgba(255,255,255,0.85)',fontSize:12.5},
 seg:{flexDirection:'row',borderRadius:10,padding:2,backgroundColor:'rgba(118,118,128,0.24)'},segItem:{flex:1,alignItems:'center',justifyContent:'center',minHeight:32,borderRadius:8},segOn:{backgroundColor:'rgba(255,255,255,0.2)'},segText:{color:'rgba(255,255,255,0.75)',fontSize:12.5},
 meta:{color:MUTED,fontSize:12.5,lineHeight:18},note:{color:FG,fontSize:13.5,lineHeight:19},
 sheetFill:{flex:1,justifyContent:'flex-end'},dim:{backgroundColor:'rgba(0,0,0,0.45)'},
 sheet:{maxHeight:'86%',backgroundColor:'#1C1C1E',borderTopLeftRadius:22,borderTopRightRadius:22,paddingHorizontal:18,paddingBottom:34,gap:10},
 handle:{alignSelf:'center',width:38,height:5,borderRadius:3,backgroundColor:'rgba(255,255,255,0.3)',marginTop:8,marginBottom:4},
 sheetTitle:{color:FG,fontSize:18,fontWeight:'800'},
 bulletRow:{flexDirection:'row',gap:6},bullet:{color:SPEAKING_ACCENT,fontSize:15,lineHeight:21,fontWeight:'800'},sheetLine:{flex:1,color:FG,fontSize:15,lineHeight:21},
 input:{color:FG,fontSize:15,minHeight:46,borderRadius:12,paddingHorizontal:12,paddingVertical:10,borderWidth:1,borderColor:'rgba(94,200,255,0.6)',backgroundColor:'rgba(255,255,255,0.06)'},
 btnRow:{flexDirection:'row',gap:10,marginTop:6},
});
