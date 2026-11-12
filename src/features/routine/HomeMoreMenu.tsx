// #THJT7 (11/12): 오늘 탭에 꺼내 두던 설정 줄(실천 순서 보너스 등)을 "…" 버튼 하나에 모은다.
// 각 줄은 원래 가던 화면으로 그대로 이동한다. 이 메뉴는 아무것도 저장하거나 바꾸지 않는다.
import React,{useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useTheme} from '../../theme/ThemeContext';
import {control,space,type} from '../../theme/tokens';
import {ExperienceModal as Modal} from './ExperienceModal';
import {Icon,Link} from './ui';

export type HomeMoreItem={key:string;label:string;detail?:string;icon:React.ComponentProps<typeof Icon>['name'];onPress:()=>void};

export function HomeMoreMenu({items}:{items:HomeMoreItem[]}){
 const {colors:c}=useTheme(),insets=useSafeAreaInsets(),[open,setOpen]=useState(false);
 // 창이 닫힌 다음 이동한다(창 위로 다른 화면이 겹치지 않게).
 const pick=(item:HomeMoreItem)=>{setOpen(false);item.onPress();};
 return <>
  <Pressable testID="home-more" accessibilityRole="button" accessibilityLabel="오늘 탭 설정 더 보기" accessibilityState={{expanded:open}} onPress={()=>setOpen(true)} style={({pressed})=>({width:control.touch,height:control.touch,alignItems:'center',justifyContent:'center',borderRadius:control.touch/2,backgroundColor:pressed?c.inputBg:'transparent'})}><Icon name="ellipsis-horizontal" size={22} color={c.textMuted}/></Pressable>
  <Modal supportedOrientations={['portrait','landscape']} visible={open} transparent animationType="fade" onRequestClose={()=>setOpen(false)}>
   <View style={{flex:1,justifyContent:'flex-end',alignItems:'center',backgroundColor:'rgba(20,30,25,0.35)'}}>
    <Pressable accessibilityRole="button" accessibilityLabel="설정 메뉴 닫기" onPress={()=>setOpen(false)} style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/>
    <View testID="home-more-menu" accessibilityViewIsModal style={{width:'100%',maxWidth:480,borderTopLeftRadius:30,borderTopRightRadius:30,backgroundColor:c.background,paddingHorizontal:space.md,paddingTop:space.sm,paddingBottom:Math.max(insets.bottom,space.md),gap:space.xxs}}>
     <View accessibilityElementsHidden style={{alignSelf:'center',width:36,height:4,borderRadius:2,backgroundColor:c.border}}/>
     <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text accessibilityRole="header" style={[type.heading,{color:c.text}]}>오늘 탭 설정</Text><Link label="닫기" onPress={()=>setOpen(false)}/></View>
     <View style={{borderRadius:20,backgroundColor:c.card,paddingHorizontal:space.md}}>{items.map((item,i)=><Pressable key={item.key} testID={'home-more-'+item.key} accessibilityRole="button" accessibilityLabel={item.detail?`${item.label}, ${item.detail}`:item.label} onPress={()=>pick(item)} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:space.sm,minHeight:control.large,borderTopWidth:i?1:0,borderColor:c.border,opacity:pressed?.6:1})}>
      <Icon name={item.icon} size={21} color={c.textMuted}/><Text style={[type.label,{flex:1,color:c.text}]}>{item.label}</Text>{item.detail?<Text style={[type.caption,{color:c.textMuted}]}>{item.detail}</Text>:null}<Icon name="chevron-forward" size={18} color={c.textMuted}/>
     </Pressable>)}</View>
    </View>
   </View>
  </Modal>
 </>;
}
