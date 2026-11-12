import {createContext} from 'react';
import type {HomeBookmarkProgressValue} from './HomeBookmarkProgress';
import type {HomeBookmarkId} from '../../lib/homeBookmarks';
import {space,type} from '../../theme/tokens';

/** Two title/body lines at the default scale; never a height cap or text clamp. */
export const HOME_BOOKMARK_TEXT_MIN_HEIGHT=type.caption.lineHeight+2*type.title.lineHeight+2*type.body.lineHeight+2*space.xs;
export const HOME_BOOKMARK_RECOMMEND_TEXT_MIN_HEIGHT=2*type.title.lineHeight+2*type.body.lineHeight+space.sm+space.xs;
/** 접힌 책갈피의 설명 한 줄은 제목을 되풀이해서 지웠다(11/12 툴팁 정리). 빈 글이면 카드가 줄을 그리지 않게 하면 된다. */
export const compactBookmarkDetail=(_id:HomeBookmarkId):string=>'';

/** Presentation-only boundary; hidden recommendation controller stays mounted and pauses its clock. */
export const HomeBookmarkPresentation=createContext<{compact:boolean;active:boolean;progress?:HomeBookmarkProgressValue}>({compact:false,active:true});
