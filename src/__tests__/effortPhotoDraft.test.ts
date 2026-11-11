/** @jest-environment node */
import {draftEffortPhoto} from '../../docs/server-drafts/effort-photo';
const body={id:'test',scope:'책상 한 칸',before:'YWJj',after:'ZGVm'};
const request=(value:unknown=body)=>new Request('https://draft.invalid/effort-photo',{method:'POST',body:JSON.stringify(value)});
test('unconfigured draft returns 503 and does not call any model',async()=>{
 expect((await draftEffortPhoto(request())).status).toBe(503);
});
test('authorization refusal prevents analysis',async()=>{
 const compare=jest.fn();expect((await draftEffortPhoto(request(),{authorize:async()=>false,compare})).status).toBe(403);expect(compare).not.toHaveBeenCalled();
});
test('only a bound id and stage leave the fake analyzer, never money or minutes',async()=>{
 const compare=jest.fn(async()=> 'complete');
 const r=await draftEffortPhoto(request(),{authorize:async()=>true,compare});
 expect(await r.json()).toEqual({id:'test',stage:'complete'});expect(r.headers.get('Cache-Control')).toBe('no-store');
});
test('invalid image does not reach analyzer and ambiguous response asks for a retake',async()=>{
 const compare=jest.fn(async()=>({minutes:999})),deps={authorize:async()=>true,compare};
 expect((await draftEffortPhoto(request({...body,before:'file://private.jpg'}),deps)).status).toBe(400);expect(compare).not.toHaveBeenCalled();
 expect(await (await draftEffortPhoto(request(),deps)).json()).toEqual({id:'test',stage:'retake'});
});
