import {createContext} from 'react';

/**
 * Presentation-only boundary; hidden recommendation controller stays mounted and pauses its clock.
 * compact (11/19 디자인 기준): 오늘 홈 '지금 할 일' 카드 안. 친구 그림·진행 반원 없이 목록 줄 + 주 버튼만 그린다.
 * 진행은 '루틴과 학습' 제목 옆 "4개 중 3개" 한 곳에서만 보여 준다.
 */
export const HomeBookmarkPresentation=createContext<{compact:boolean;active:boolean}>({compact:false,active:true});
