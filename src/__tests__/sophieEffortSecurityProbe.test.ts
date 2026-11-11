/** @jest-environment node */
/** Offline characterization: PASS means observed behavior reproduced, not real auth/model approval. */
import {draftEffortPhoto} from '../../docs/server-drafts/effort-photo';
const body={id:'probe',scope:'desk',before:'YWJj',after:'ZGVm'};
const request=(patch:object={},options:RequestInit={})=>new Request('https://draft.invalid/effort-photo',{method:'POST',body:JSON.stringify({...body,...patch}),...options});

test('unconfigured, wrong method and rejected authorization cannot reach compare',async()=>{
 const compare=jest.fn(),deps={authorize:async()=>false,compare};
 expect((await draftEffortPhoto(request())).status).toBe(503);
 expect((await draftEffortPhoto(new Request('https://draft.invalid',{method:'GET'}),deps)).status).toBe(405);
 expect((await draftEffortPhoto(request(),deps)).status).toBe(403);
 expect(compare).not.toHaveBeenCalled();
});

test.each(['file:///private.jpg','https://other.invalid/x','not base64!'])('non-base64 image is refused before compare: %s',async before=>{
 const compare=jest.fn();expect((await draftEffortPhoto(request({before}),{authorize:async()=>true,compare})).status).toBe(400);expect(compare).not.toHaveBeenCalled();
});

test.each(['A','YWJj','AA=='])('GAP: invalid/non-image base64 reaches compare and can return complete: %s',async before=>{
 const compare=jest.fn(async()=> 'complete');
 const result=await draftEffortPhoto(request({before}),{authorize:async()=>true,compare});
 expect(result.status).toBe(200);expect(await result.json()).toEqual({id:'probe',stage:'complete'});expect(compare).toHaveBeenCalledTimes(1);
});

test('actual stream larger than 3 MB is refused even without a Content-Length claim',async()=>{
 const compare=jest.fn();
 const result=await draftEffortPhoto(request({before:'A'.repeat(3_000_001)}),{authorize:async()=>true,compare});
 expect(result.status).toBe(413);expect(compare).not.toHaveBeenCalled();
});

test('image field above 1.4 MB is refused before compare',async()=>{
 const compare=jest.fn();expect((await draftEffortPhoto(request({before:'A'.repeat(1_400_001)}),{authorize:async()=>true,compare})).status).toBe(400);expect(compare).not.toHaveBeenCalled();
});

test('GAP: authorize exception rejects instead of returning a controlled response',async()=>{
 const compare=jest.fn();await expect(draftEffortPhoto(request(),{authorize:async()=>{throw new Error('fake auth outage')},compare})).rejects.toThrow('fake auth outage');expect(compare).not.toHaveBeenCalled();
});

test('GAP: aborted request waits for compare if adapter ignores its signal',async()=>{
 const controller=new AbortController();let finish!:(v:unknown)=>void,settled=false;
 const compare=jest.fn((_body:unknown,_signal:AbortSignal)=>new Promise<unknown>(r=>{finish=r}));
 const running=draftEffortPhoto(request({}, {signal:controller.signal}),{authorize:async()=>true,compare}).then(r=>{settled=true;return r});
 for(let i=0;i<20&&!compare.mock.calls.length;i++)await Promise.resolve();
 expect(compare).toHaveBeenCalledTimes(1);controller.abort();await Promise.resolve();
 expect(settled).toBe(false);expect(compare.mock.calls[0][1].aborted).toBe(true);
 finish('complete');expect((await running).status).toBe(200);
});
