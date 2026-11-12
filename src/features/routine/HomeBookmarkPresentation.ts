import {createContext} from 'react';
import type {HomeBookmarkProgressValue} from './HomeBookmarkProgress';

/** Presentation-only boundary; hidden recommendation controller stays mounted and pauses its clock. */
export const HomeBookmarkPresentation=createContext<{compact:boolean;active:boolean;progress?:HomeBookmarkProgressValue}>({compact:false,active:true});
