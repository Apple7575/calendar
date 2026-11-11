const mockInvoke=jest.fn(),mockAuth=jest.fn();
jest.mock('../lib/supabase',()=>({supabase:{auth:{getUser:(...a:unknown[])=>mockAuth(...a)},functions:{invoke:(...a:unknown[])=>mockInvoke(...a)}}}));
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:jest.fn(),setItem:jest.fn()}}));
import {loadMorningRecall} from '../lib/morningRecallApi';
test('default recall stays local without auth, storage or a paid server call',async()=>{
 const result=await loadMorningRecall({day:'2026-11-09',subject:'수학',lines:['적분은 넓이를 구하는 계산','부분적분은 순서가 중요하다','치환하면 범위도 바뀐다']});
 expect(result.source).toBe('local');expect(result.questions).toHaveLength(3);
 expect(mockAuth).not.toHaveBeenCalled();expect(mockInvoke).not.toHaveBeenCalled();
 const storage=require('@react-native-async-storage/async-storage').default;
 expect(storage.getItem).not.toHaveBeenCalled();expect(storage.setItem).not.toHaveBeenCalled();
});
