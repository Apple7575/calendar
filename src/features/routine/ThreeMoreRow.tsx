import React from 'react';
import {Text} from 'react-native';
import {clockLabel} from '../../lib/focusJourney';
import {type} from '../../theme/tokens';
import {PanelButton,type ActionPanelColors} from './ActionPanel';
import {FeatureBoundary} from './FeatureBoundary';

/** BL-21: 벌점 마치기를 묻는 동안 "3분만 더" 버튼, 고른 뒤에는 남은 시간 한 줄. 그리다 실패하면 아무것도 그리지 않는다. */
export type ThreeMoreState={left:number|null;offer?:()=>void};
function Row({state,asking,colors,muted,onChoose}:{state:ThreeMoreState;asking:boolean;colors:ActionPanelColors;muted:string;onChoose:()=>void}){
 if(state.left!==null)return <Text testID="three-more-left" style={{...type.caption,color:muted,textAlign:'center',flexBasis:'100%'}}>{state.left>0?`3분만 더 · ${clockLabel(state.left)} 남았어요 · 채우면 벌점 없이 마쳐요`:'3분 채웠어요 · 이제 벌점 없이 마칠 수 있어요'}</Text>;
 return asking&&state.offer?<PanelButton wide primary colors={colors} label="3분만 더 하고 마치기 · 벌점 없음" accessibilityLabel="3분만 더 공부하고 벌점 없이 마치기, 하루 한 번" onPress={onChoose}/>:null;
}
export function ThreeMoreRow(props:{state?:ThreeMoreState;asking:boolean;colors:ActionPanelColors;muted:string;onChoose:()=>void}){
 if(!props.state)return null;
 return <FeatureBoundary name="threeMore" fallback={null}><Row {...props} state={props.state}/></FeatureBoundary>;
}
