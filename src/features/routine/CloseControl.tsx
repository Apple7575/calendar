import {useButtonSoundPress} from '../../lib/buttonSound';
import React from 'react';
import {ActivityIndicator,Pressable} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useTheme} from '../../theme/ThemeContext';
import {control} from '../../theme/tokens';

type Props={
 onPress:()=>void;
 accessibilityLabel?:string;
 accessibilityHint?:string;
 disabled?:boolean;
 loading?:boolean;
 color?:string;
};

/** Visual close control only. Callers retain their own navigation, save guards and tap effects. */
export const CloseControl=React.forwardRef<React.ElementRef<typeof Pressable>,Props>(function CloseControl({onPress,accessibilityLabel='닫기',accessibilityHint,disabled=false,loading=false,color},ref){
 const {colors:c}=useTheme(),inactive=disabled||loading,ink=color??c.textMuted;
 const soundPress=useButtonSoundPress(onPress,!inactive);
 return <Pressable ref={ref} accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityHint={accessibilityHint} accessibilityState={{disabled:inactive,busy:loading}} aria-busy={loading} disabled={inactive} onPress={soundPress} style={({pressed})=>({width:control.touch,height:control.touch,minWidth:44,minHeight:44,borderRadius:control.touch/2,alignSelf:'flex-end',alignItems:'center',justifyContent:'center',backgroundColor:pressed?c.inputBg:'transparent',opacity:inactive?.5:pressed?.65:1})}>
  {loading?<ActivityIndicator size="small" color={ink}/>:<Ionicons name="close" size={23} color={ink} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"/>}
 </Pressable>;
});
