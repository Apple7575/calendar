import {Rating} from 'ts-fsrs';
import {addDeck,answerAdditionalWord,emptyData,getDay,nextAdditionalWord,planStudy,routineDay,startAdditionalStudy} from '../lib/routineModel';
import {wordRewardBudget,wordDailyCap} from '../lib/studyRewards';
const now=new Date(2026,10,1,9),key=routineDay(now);
// S2-15: 이 테스트는 첫 로딩이 아니라 일 자체가 길다(700장을 한 장씩 답해 60분 상한이 없어졌는지 본다. 75분을 쌓으려면 약 560장 넘게 필요).
// 혼자 돌려도 약 4초라 5초 제한에 걸리기 쉬워서, 이 테스트 하나만 20초를 준다. 전역 testTimeout은 그대로(1107-01 규칙).
const LONG_TEST_MS=20000;
test('legacy 60-minute cap is ignored and 700 additional completions keep earning',()=>{
 let data=addDeck(emptyData(),'d',Array.from({length:701},(_,i)=>({front:`w${i}`,back:'m'})),'d',now);data.newLimit=1;data=planStudy(data,key);
 data.studyRewardPolicy={extraEnabled:false,quickEnabled:false,wordDailyCap:20};data.days[key].wordRewardCap=20;
 data=startAdditionalStudy(data,key,'new',700,now);
 for(let i=0;i<700;i++)data=answerAdditionalWord(data,key,nextAdditionalWord(data,key,now)!.id,Rating.Easy,now,1);
 expect(wordDailyCap(data,key)).toBe(0);expect(wordRewardBudget(data,key)).toMatchObject({cap:Infinity,earned:75,remaining:Infinity});expect(getDay(data,key).additional?.complete).toHaveLength(700);
},LONG_TEST_MS);
