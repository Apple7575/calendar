// BL-07 (Ada S1-08 check 11/7, B, by felix): a broken handwriting receipt is set aside, but the ones after it must not
// follow it out. The 100-letter count (carry) runs over every receipt, so a missing one changed the expected minutes of
// every later receipt. Set-aside receipts now still count their letters in the carry, and nothing else.
jest.mock('../lib/supabase',()=>({supabase:{}}));
import {openSavedData} from '../lib/safeLoad';
import {record} from './safeLoadLedger.fixture';
import type {RoutineData} from '../lib/routineModel';

const at=new Date(2026,10,8,12);
const receiptsAside=(d:RoutineData)=>(d.setAside??[]).filter(r=>/^handwritingReceipts\[\d+\]$/.test(r.where)).length;

test('repro: one broken receipt among 7, and how many stay',()=>{
 const d=record(),n=d.handwritingReceipts!.length;
 expect(n).toBe(7);
 const broken=JSON.parse(JSON.stringify(d)) as RoutineData;
 broken.handwritingReceipts![1].lines=['x']; // its letter count no longer matches its units
 const opened=openSavedData(broken,at);
 // Only the broken one goes aside; the six after and around it stay.
 expect(receiptsAside(opened)).toBe(1);
 expect(opened.handwritingReceipts).toHaveLength(n-1);
 expect(opened.handwritingReceipts!.map(r=>r.id)).toEqual(d.handwritingReceipts!.filter((_,i)=>i!==1).map(r=>r.id));
});
