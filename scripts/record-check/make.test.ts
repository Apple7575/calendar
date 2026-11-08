// #10 가짜 기록 묶음 만들기(index.mjs가 지금 작업 폴더에서 한 번 부른다). 실제 백업은 쓰지 않는다.
// 정상 2개 + 흔히 깨지는 줄 5가지. 커밋마다 같은 파일을 열어 결과를 비교한다.
jest.mock('../../src/lib/supabase',()=>({supabase:{}}));
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:async()=>null,setItem:async()=>{},removeItem:async()=>{}}}));
import fs from 'fs';
import {record,bigRecord,rDay} from '../../src/__tests__/safeLoadLedger.fixture';
import type {RoutineData} from '../../src/lib/routineModel';

export const NOW='2026-11-08T03:00:00.000Z';
const broken=(make:()=>RoutineData,f:(d:RoutineData)=>void)=>{const d=make();f(d);return d;};
export function fakeRecords():Record<string,RoutineData>{
 return {
  '정상 기록':record(),
  '큰 정상 기록':bigRecord(),
  '사진 영수증 1장 깨짐':broken(record,d=>{d.handwritingReceipts![1].lines=['x'];}),
  '마지막 영수증 깨짐':broken(record,d=>{d.handwritingReceipts![d.handwritingReceipts!.length-1].lines=['x'];}),
  '돈 마지막 줄 깨짐':broken(record,d=>{d.money!.entries[d.money!.entries.length-1].amount=0;}),
  '하루 원장 +5분':broken(record,d=>{const day=d.days[rDay(d)];day.bonus={...day.bonus,handwriting:(day.bonus?.handwriting??0)+5};}),
  '타이머 깨짐':broken(record,d=>{(d.bookTimer as unknown as {phase:string}).phase='zzz';}),
 };
}
test('make fake records',()=>{
 const out=process.env.RECORD_CHECK_MAKE;if(!out)return;
 fs.writeFileSync(out,JSON.stringify({now:NOW,records:fakeRecords()}));
});
