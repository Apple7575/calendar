import {createRadioLibrary} from '../lib/longRadioLibrary';
const prior={version:1,entries:{ep02:{sentence:8,positionMs:2000,completed:true}}};
test('new cross check: a failed save preserves both memory and previous storage, and a later save recovers',async()=>{
 let raw=JSON.stringify(prior),fail=true;
 const lib=createRadioLibrary({getItem:async()=>raw,setItem:async(_key,value)=>{if(fail)throw Error('synthetic disk full');raw=value;}});
 await lib.load();await expect(lib.save('ep01',{sentence:3,positionMs:1000,completed:false})).rejects.toThrow('disk full');
 expect(JSON.parse(raw)).toEqual(prior);expect(lib.get('ep01').sentence).toBe(0);
 fail=false;await lib.save('ep01',{sentence:4,positionMs:2000,completed:false});
 expect(JSON.parse(raw).entries.ep02).toEqual(prior.entries.ep02);
 const reopened=createRadioLibrary({getItem:async()=>raw,setItem:async()=>{}});await reopened.load();
 expect(reopened.get('ep01').sentence).toBe(4);expect(reopened.get('ep02').completed).toBe(true);
});
test('review blocker: temporary read failure followed by save overwrites other episodes already stored',async()=>{
 let raw=JSON.stringify(prior),reads=0;
 const lib=createRadioLibrary({getItem:async()=>{reads++;if(reads===1)throw Error('temporary read failure');return raw;},setItem:async(_key,value)=>{raw=value;}});
 await lib.load();await lib.save('ep01',{sentence:1,positionMs:0,completed:false});
 expect(reads).toBe(1);
 // Reproduction of loss: the read succeeded never, but the next write still replaced ep02.
 expect(JSON.parse(raw).entries.ep02).toBeUndefined();expect(lib.get('ep02').completed).toBe(false);
});
