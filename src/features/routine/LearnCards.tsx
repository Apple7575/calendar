import React,{useState} from 'react';
import {Pressable,View} from 'react-native';
import type {DueCard} from '../../lib/learnLinks';
import {useTheme} from '../../theme/ThemeContext';
import {colorRoles} from '../../theme/roles';
import {radii,space} from '../../theme/tokens';
import {InfoTip} from './InfoTip';
import {CardView,Copy,Link,u} from './ui';

/** 질문 카드. 누르면 답이 펼쳐진다. onDone이 있으면 답 아래에 '봤어요'. */
export function LearnFlipCard({q,a,context,onDone}:{q:string;a:string;context?:string;onDone?:()=>void}){
 const theme=useTheme(),{colors:c}=theme,role=colorRoles(theme),[open,setOpen]=useState(false);
 return <View style={{borderRadius:radii.card,borderWidth:1,borderColor:open?c.primary:c.border,backgroundColor:c.card,overflow:'hidden'}}>
  <Pressable testID="learn-card" accessibilityRole="button" accessibilityLabel={open?`${q} 답 접기`:`${q} 답 보기`} accessibilityState={{expanded:open}} onPress={()=>setOpen(v=>!v)}
   style={({pressed})=>({padding:space.md,gap:space.xxs,opacity:pressed?0.7:1})}>
   {context?<Copy variant="caption" muted numberOfLines={1}>{context}</Copy>:null}
   <Copy variant="label">{q}</Copy>
   {open?<Copy style={{color:role.primary.ink}}>{a}</Copy>:null}
  </Pressable>
  {open&&onDone?<View style={{alignItems:'flex-end',paddingHorizontal:space.xs}}><Link label="봤어요" onPress={onDone}/></View>:null}
 </View>;
}

/** 탭 맨 위 '오늘 복습할 카드'. 기한이 된 카드가 있을 때만 그린다. */
export function LearnReviewSection({items,onDone}:{items:DueCard[];onDone:(item:DueCard)=>void}){
 if(!items.length)return null;
 return <CardView>
  <View style={u.between}>
   <View style={u.row}><Copy variant="section">오늘 복습할 카드</Copy><InfoTip text={['저장하고 1·3·7일 뒤에 다시 나와요.','눌러서 답을 떠올려 보고 봤어요를 누르세요.']} label="복습 카드 도움말"/></View>
   <Copy variant="caption" muted>{`${items.length}장`}</Copy>
  </View>
  {items.map(item=><LearnFlipCard key={`${item.linkId}:${item.card.id}`} q={item.card.q} a={item.card.a} context={item.linkTitle} onDone={()=>onDone(item)}/>)}
 </CardView>;
}
