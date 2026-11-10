import {HANDWRITING_TIMEOUT_MS,recognizeHandwriting} from '../lib/handwritingApi';

jest.mock('../lib/supabase',()=>({supabase:{auth:{getUser:jest.fn()},functions:{invoke:jest.fn()}}}));
const {supabase}=jest.requireMock('../lib/supabase');
const never=()=>new Promise(()=>{});
const signedIn={data:{user:{id:'me'}},error:null};
const analysis={lines:['공부'],languages:['ko'],quality:'readable',message:''};
/** Attaches a handler at once, so a rejection while the fake clock runs is not reported as unhandled. */
const settle=(p:Promise<unknown>)=>{const seen:{value?:unknown;error?:Error}={};p.then(value=>{seen.value=value},error=>{seen.error=error});return seen;};
const flush=async()=>{await jest.advanceTimersByTimeAsync(0)};

beforeEach(()=>{jest.useFakeTimers();jest.clearAllMocks();supabase.auth.getUser.mockResolvedValue(signedIn);});
afterEach(()=>{jest.useRealTimers()});

test('the app waits a little longer than the 90 seconds the server gives OpenAI',()=>{
 expect(HANDWRITING_TIMEOUT_MS).toBeGreaterThan(90000);
 expect(HANDWRITING_TIMEOUT_MS).toBeLessThanOrEqual(120000);
});
test('a server that never answers ends with a plain message and stops the request',async()=>{
 supabase.functions.invoke.mockImplementation(never);
 const seen=settle(recognizeHandwriting('photo'));
 await flush();
 await jest.advanceTimersByTimeAsync(HANDWRITING_TIMEOUT_MS-1);
 expect(seen.error).toBeUndefined();
 await jest.advanceTimersByTimeAsync(1);
 expect(seen.error?.name).toBe('TimeoutError');
 expect(seen.error?.message).toContain('다시 시도');
 expect(supabase.functions.invoke.mock.calls[0][1].signal.aborted).toBe(true);
});
test('a login check that never answers ends the same way, because it cannot be stopped from outside',async()=>{
 supabase.auth.getUser.mockImplementation(never);
 const seen=settle(recognizeHandwriting('photo'));
 await jest.advanceTimersByTimeAsync(HANDWRITING_TIMEOUT_MS);
 expect(seen.error?.name).toBe('TimeoutError');
 expect(supabase.functions.invoke).not.toHaveBeenCalled();
});
test('cancelling ends the wait at once, even during the login check',async()=>{
 supabase.auth.getUser.mockImplementation(never);
 const stop=new AbortController(),seen=settle(recognizeHandwriting('photo',stop.signal));
 await flush();
 stop.abort();
 await flush();
 expect(seen.error?.name).toBe('AbortError');
});
test('cancelling stops a request that has already gone out',async()=>{
 supabase.functions.invoke.mockImplementation(never);
 const stop=new AbortController(),seen=settle(recognizeHandwriting('photo',stop.signal));
 await flush();
 stop.abort();
 await flush();
 expect(seen.error?.name).toBe('AbortError');
 expect(supabase.functions.invoke.mock.calls[0][1].signal.aborted).toBe(true);
});
test('a normal answer comes through and leaves no timer behind',async()=>{
 supabase.functions.invoke.mockResolvedValue({data:{analysis},error:null});
 const seen=settle(recognizeHandwriting('photo'));
 await flush();
 expect(seen.value).toEqual({analysis,ownerId:'me'});
 expect(jest.getTimerCount()).toBe(0);
});
test('the message the server wrote still reaches the screen',async()=>{
 supabase.functions.invoke.mockResolvedValue({data:null,error:{context:{status:429,json:async()=>({message:'오늘 필기 사진 인식을 모두 썼어요.'})}}});
 const seen=settle(recognizeHandwriting('photo'));
 await flush();
 expect(seen.error?.message).toBe('오늘 필기 사진 인식을 모두 썼어요.');
 expect(jest.getTimerCount()).toBe(0);
});
