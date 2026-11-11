import {addDays,monthWeeks} from './dateUtils';
import {stickerFor} from './calendarSticker';
import {activityDays,isActivityComplete,routineActivities} from './routineActivity';
import type {RoutineData} from './routineModel';
import type {StreakAnimal} from './streakWidget';
import {stickerPresentation} from './stickerPresentation';

/**
 * S2-07 한 달 앨범 카드(PM 승인 2026-11-07). 사진첩에 저장되는 그림이라 밖으로 퍼질 수 있다.
 * 그래서 카드에는 달·그 달의 동물·숫자 3개·기록 달력과 같은 스티커만 담는다.
 * 일기·사진·목표·할 일·공부 과목·메모는 여기서 읽지도 넘기지도 않는다. 새로 저장하는 값도 없다.
 */
export type MonthAlbumSticker={dayKey:string;animal:StreakAnimal;pose:1|2};
export type MonthAlbumCard={
 month:string;title:string;animal:StreakAnimal;animalName:string;
 stats:{label:string;value:number}[];
 stickers:MonthAlbumSticker[];
 /** 월요일부터 7칸씩. 다른 달 날짜는 null. */
 weeks:(string|null)[][];
};

export const ANIMAL_NAME:Record<StreakAnimal,string>={otter:'수달',cat:'고양이',bear:'북극곰',hedgehog:'고슴도치'};

function longestRun(keys:string[]){
 let best=0,run=0,prev='';
 for(const key of keys){run=prev&&addDays(prev,1)===key?run+1:1;best=Math.max(best,run);prev=key;}
 return best;
}

export function monthAlbumCard(data:RoutineData,month:string,today:string):MonthAlbumCard|null{
 // 기록 달력과 같은 계산: 그 달, 오늘까지, 실천 1개 이상인 날.
 const practiced=activityDays(data).filter(key=>key.startsWith(month)&&key<=today).filter(key=>routineActivities(data,key).some(isActivityComplete));
 if(!practiced.length)return null;
 const smallOnly=practiced.filter(key=>!routineActivities(data,key).some(a=>a.status==='full')).length;
 const stickers=practiced.map(dayKey=>({dayKey,...stickerFor(dayKey)}));
 const animal=stickers[stickers.length-1].animal;
 return {
  month,title:`${month.slice(0,4)}년 ${Number(month.slice(5,7))}월`,animal,animalName:ANIMAL_NAME[animal],
  stats:[{label:'실천',value:practiced.length},{label:'가장 긴 연속',value:longestRun(practiced)},{label:'작게만',value:smallOnly}],
  stickers,
  weeks:monthWeeks(month).map(week=>week.map(key=>key.startsWith(month)?key:null)),
 };
}

/** 카드에 보이는 글자 전부, 위에서 아래 순서(제목 → 달력 날짜 → 숫자 3개). 화면 컴포넌트도 이 목록만 그린다. */
export function monthAlbumText(card:MonthAlbumCard):string[]{
 return [card.title,stickerPresentation(card.animal).name,...card.weeks.flat().filter((k):k is string=>!!k).map(k=>String(Number(k.slice(-2)))),...card.stats.flatMap(s=>[s.label,`${s.value}일`])];
}
