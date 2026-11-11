import {createRadioLibrary} from '../lib/longRadioLibrary';

const existing={sentence:8,positionMs:2000,completed:true};
const progress={sentence:4,positionMs:1234,completed:false};
const initial=()=>JSON.stringify({version:1,entries:{ep02:existing}});

test('saving after a transient initial read failure retries before merging other episode progress',async()=>{
 let value=initial(),reads=0;
 const storage={getItem:jest.fn(async()=>{if(++reads===1)throw Error('temporary read');return value;}),setItem:jest.fn(async(_key:string,next:string)=>{value=next;})};
 const library=createRadioLibrary(storage);
 await expect(library.load()).resolves.toBeUndefined();
 expect(storage.setItem).not.toHaveBeenCalled();
 await library.save('ep01',progress);
 expect(storage.getItem).toHaveBeenCalledTimes(2);
 expect(JSON.parse(value).entries).toEqual({ep01:progress,ep02:existing});
 expect(library.get('ep02')).toEqual(existing);
 const reopened=createRadioLibrary(storage);await reopened.load();
 expect(reopened.get('ep01')).toEqual(progress);
 expect(reopened.get('ep02')).toEqual(existing);
});

test('persistent read failure keeps listening available but rejects saving without overwriting disk',async()=>{
 const value=initial();
 const storage={getItem:jest.fn(async()=>{throw Error('unavailable');}),setItem:jest.fn(async()=>{})};
 const library=createRadioLibrary(storage);
 await expect(library.load()).resolves.toBeUndefined();
 await expect(library.save('ep01',progress)).rejects.toThrow('read');
 expect(storage.setItem).not.toHaveBeenCalled();
 expect(library.get('ep01')).toEqual({sentence:0,positionMs:0,completed:false});
 expect(value).toBe(initial());
});

test('a rejected first save does not poison later queued saves after storage recovers',async()=>{
 let value=initial(),unavailable=true;
 const storage={getItem:jest.fn(async()=>{if(unavailable)throw Error('temporary read');return value;}),setItem:jest.fn(async(_key:string,next:string)=>{value=next;})};
 const library=createRadioLibrary(storage);
 await expect(library.save('ep01',progress)).rejects.toThrow('read');
 expect(storage.setItem).not.toHaveBeenCalled();
 unavailable=false;
 const third={sentence:2,positionMs:700,completed:false};
 await Promise.all([library.save('ep01',progress),library.save('ep03',third)]);
 expect(JSON.parse(value).entries).toEqual({ep01:progress,ep02:existing,ep03:third});
 expect(storage.getItem).toHaveBeenCalledTimes(2);
 expect(storage.setItem).toHaveBeenCalledTimes(2);
});
