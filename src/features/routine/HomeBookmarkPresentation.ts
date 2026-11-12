import {createContext} from 'react';
import type {HomeBookmarkProgressValue} from './HomeBookmarkProgress';
import type {HomeBookmarkId} from '../../lib/homeBookmarks';
import {space,type} from '../../theme/tokens';

/** Two title/body lines at the default scale; never a height cap or text clamp. */
export const HOME_BOOKMARK_TEXT_MIN_HEIGHT=type.caption.lineHeight+2*type.title.lineHeight+2*type.body.lineHeight+2*space.xs;
export const HOME_BOOKMARK_RECOMMEND_TEXT_MIN_HEIGHT=2*type.title.lineHeight+2*type.body.lineHeight+space.sm+space.xs;
const compactDetails:Record<HomeBookmarkId,string>={
 words:'복습과 새 단어를 이어가요.',writing:'책을 펴고 한 줄씩 써요.',radio:'이야기를 듣고 대본도 봐요.',
 focus:'준비한 공부를 시작해요.',speaking:'주제별로 말해요.',content:'아이디어와 작업을 확인해요.',
 commute:'이동 중 짧게 복습해요.',quiz:'문장 뜻과 빈칸을 풀어요.',morning:'아침 루틴을 이어가요.',
 evening:'저녁 루틴을 이어가요.',workout:'오늘 운동을 기록해요.',plan:'중요한 공부부터 정해요.',
};
export const compactBookmarkDetail=(id:HomeBookmarkId)=>compactDetails[id];

/** Presentation-only boundary; hidden recommendation controller stays mounted and pauses its clock. */
export const HomeBookmarkPresentation=createContext<{compact:boolean;active:boolean;progress?:HomeBookmarkProgressValue}>({compact:false,active:true});
