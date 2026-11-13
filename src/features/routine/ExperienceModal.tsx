import React from 'react';
import {Modal as NativeModal,type ModalProps} from 'react-native';
import {ExperienceNativeModal} from './ExperienceNativeModal';
import {useTrailView} from './useTrailView';

/** The root retains a conditionally removed caller's native instance until its real dismissal acknowledgement. */
export const ExperienceModal=React.forwardRef<React.ElementRef<typeof NativeModal>,ModalProps&{trailName?:string}>(function ExperienceModal(props,ref){
 // 열려 있는 동안 "이상해요" 지금 화면에 창 이름을 붙인다. 이름은 trailName → testID → "창". 이상해요 시트 자신은 붙이지 않는다.
 const {trailName,...rest}=props as ModalProps&{trailName?:string};
 useTrailView(trailName===''?null:trailName??props.testID??'창',props.visible!==false);
 return <ExperienceNativeModal {...rest} kind="legacy" ref={ref}/>;
});
