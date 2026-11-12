import {createContext} from 'react';

/** Presentation-only boundary; hidden recommendation controller stays mounted and pauses its clock. */
export const HomeBookmarkPresentation=createContext({compact:false,active:true});
