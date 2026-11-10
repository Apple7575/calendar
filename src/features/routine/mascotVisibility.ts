import React from 'react';

/** 숨겨 둔 화면 조각(학습 탭의 다른 칸 등) 안의 친구는 재생을 멈춘다. 기본은 보임이다. */
export const MascotVisible=React.createContext(true);
/** 탭 화면 안의 친구만 저절로 움직인다(BL-132). 위로 쌓이는 집중·문제 풀이·축하 화면은 탭 밖이라 기본값 그대로 움직이지 않는다. */
export const MascotAutoMoves=React.createContext(false);
