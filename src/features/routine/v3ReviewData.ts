/** Web-only, opt-in fixtures. Stored in a separate user namespace, never synced. */
import {Rating} from 'ts-fsrs';
import {emptyData,mergePublishedDeck,planStudy,answerWord,earn,withDay,routineDay} from '../../lib/routineModel';
import {addDays} from '../../lib/dateUtils';
import type {PublishedDeck} from '../../lib/japaneseDeck';
export function v3ReviewData(deck:PublishedDeck){
 let data=mergePublishedDeck(emptyData(),{...deck,notes:deck.notes.slice(0,60)}),today=routineDay();
 data={...data,newLimit:10,habitOrderPolicy:{enabled:false,sequence:['morning','book']}};
 for(let back=6;back>=1;back--){const key=addDays(today,-back),at=new Date(`${key}T07:00:00`);data=planStudy(data,key);const ids=data.days[key].plan?.ids??[];for(const id of ids.slice(0,back%3===0?5:10))data=answerWord(data,key,id,Rating.Easy,at,25);data=earn(data,key,'morning',back%2?'full':'min');data=withDay(data,key,d=>({...d,morning:d.morning.map((_,i)=>i<(back%2?9:2))}));if(back%2)data=earn(data,key,'gym','min');}
 data.words=data.words.map((w,i)=>({...w,favorite:i<3}));return data;
}
