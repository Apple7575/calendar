import {createRadioLibrary} from '../lib/longRadioLibrary';
const memory=()=>{let value:string|null=null;return {getItem:async()=>value,setItem:async(_k:string,v:string)=>{value=v;}};};
test('episode progress survives restart and remains isolated',async()=>{
 const storage=memory(),a=createRadioLibrary(storage);await a.load();
 await a.save('ep01',{sentence:4,positionMs:1234,completed:false});
 await a.save('ep02',{sentence:8,positionMs:2000,completed:true});
 const b=createRadioLibrary(storage);await b.load();
 expect(b.get('ep01')).toEqual({sentence:4,positionMs:1234,completed:false});
 expect(b.get('ep02').completed).toBe(true);
});
test('serialized writes preserve newest progress and completion is sticky',async()=>{
 const a=createRadioLibrary(memory());await a.load();
 await Promise.all([a.save('ep01',{sentence:2,positionMs:1,completed:true}),a.save('ep01',{sentence:0,positionMs:0,completed:false})]);
 expect(a.get('ep01')).toEqual({sentence:0,positionMs:0,completed:true});
});
test('broken data falls back safely; failed write is reported',async()=>{
 const a=createRadioLibrary({getItem:async()=>'{',setItem:async()=>{throw Error('disk');}});await a.load();
 expect(a.get('ep01')).toEqual({sentence:0,positionMs:0,completed:false});
 await expect(a.save('ep01',{sentence:1,positionMs:20,completed:false})).rejects.toThrow('disk');
});

test('library notifies subscriptions only after a successful write and ignores invalid entries',async()=>{
 const a=createRadioLibrary({getItem:async()=>JSON.stringify({version:1,entries:{ep01:{sentence:-1,positionMs:NaN,completed:'yes'},ep02:{sentence:3,positionMs:40,completed:false}}}),setItem:async()=>{}});
 const listener=jest.fn(),unsubscribe=a.subscribe(listener);await a.load();const before=a.snapshot();
 expect(a.get('ep01').sentence).toBe(0);expect(a.get('ep02').sentence).toBe(3);
 await a.save('ep02',{sentence:4,positionMs:50,completed:false});expect(a.snapshot()).toBeGreaterThan(before);expect(listener).toHaveBeenCalledTimes(2);
 unsubscribe();await expect(a.save('../bad',{sentence:0,positionMs:0,completed:false})).rejects.toThrow('invalid');
});
