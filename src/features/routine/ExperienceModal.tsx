import React from 'react';
import {Modal as NativeModal,type ModalProps} from 'react-native';
import {ExperienceNativeModal} from './ExperienceNativeModal';

/** The root retains a conditionally removed caller's native instance until its real dismissal acknowledgement. */
export const ExperienceModal=React.forwardRef<React.ElementRef<typeof NativeModal>,ModalProps>(function ExperienceModal(props,ref){
 return <ExperienceNativeModal {...props} kind="legacy" ref={ref}/>;
});
