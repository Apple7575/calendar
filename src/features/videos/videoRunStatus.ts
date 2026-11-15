import {YOUTUBE_SCOPE_ERROR} from '../../../supabase/functions/_shared/videoCuration';

export const NOT_MADE='오늘 목록을 아직 못 만들었어요';
export const NEEDS_YOUTUBE='유튜브 연결이 필요해요';
/** 실행이 유튜브 권한 없음(videos.list 403)으로 실패했는지. */
export const needsYoutube=(run:{status:string;error:string|null}|null|undefined)=>run?.status==='failed'&&run.error===YOUTUBE_SCOPE_ERROR;
