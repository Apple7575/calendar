// #10 실행용(index.mjs가 커밋마다 부른다). RECORD_CHECK_IN의 기록들을 이 커밋의 코드로 열고 숫자를 RECORD_CHECK_OUT에 쓴다.
jest.mock('../../src/lib/supabase',()=>({supabase:{}}));
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:async()=>null,setItem:async()=>{},removeItem:async()=>{}}}));
import fs from 'fs';
import {checkRecord} from './core';

test('record check',()=>{
 const input=process.env.RECORD_CHECK_IN,output=process.env.RECORD_CHECK_OUT;
 if(!input||!output)return;
 const {now,records}=JSON.parse(fs.readFileSync(input,'utf8')) as {now:string;records:Record<string,unknown>};
 const rows=Object.entries(records).map(([name,r])=>checkRecord(name,r,new Date(now)));
 fs.writeFileSync(output,JSON.stringify(rows));
});
