import {createContext} from 'react';

/** 11/19 디자인 기준: 목록으로 묶인 MenuRow 아래에 가는 선을 긋는다. 값은 선 색(null이면 선 없음, 예전 그대로). */
export const MenuRowLines=createContext<string|null>(null);
