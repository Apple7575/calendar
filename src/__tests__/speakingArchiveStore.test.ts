const mockFiles=new Map<string,string>();
const mockShare={available:true,shared:[] as string[]};
jest.mock('expo-file-system',()=>{
 const join=(...parts:any[])=>parts.map(p=>typeof p==='string'?p:p.uri).join('/').replace(/([^:\/])\/+/g,'$1/');
 class Directory{uri:string;constructor(...parts:any[]){this.uri=join(...parts);}
  get exists(){return mockFiles.has(this.uri+'/');}
  create(){mockFiles.set(this.uri+'/','dir');}}
 class File{uri:string;constructor(...parts:any[]){this.uri=join(...parts);}
  get exists(){return mockFiles.has(this.uri);}
  get size(){return Buffer.byteLength(mockFiles.get(this.uri)??'');}
  create(){if(!mockFiles.has(this.uri))mockFiles.set(this.uri,'');}
  async text(){if(!mockFiles.has(this.uri))throw new Error('missing');return mockFiles.get(this.uri)!;}
  write(s:string){mockFiles.set(this.uri,s);}
  delete(){if(!mockFiles.has(this.uri))throw new Error('missing');mockFiles.delete(this.uri);}
  move(to:File){if(!mockFiles.has(this.uri))throw new Error('missing');mockFiles.set(to.uri,mockFiles.get(this.uri)!);mockFiles.delete(this.uri);this.uri=to.uri;}
  copy(to:File){if(!mockFiles.has(this.uri))throw new Error('missing');mockFiles.set(to.uri,mockFiles.get(this.uri)!);}}
 return {Directory,File,Paths:{document:new Directory('file:///doc'),cache:new Directory('file:///cache'),availableDiskSpace:123456}};
});
jest.mock('expo-sharing',()=>({
 isAvailableAsync:async()=>mockShare.available,
 shareAsync:async(uri:string)=>{mockShare.shared.push(uri);},
}));

type Store=typeof import('../lib/speakingArchiveStore');
const load=():Store=>{let s!:Store;jest.isolateModules(()=>{s=require('../lib/speakingArchiveStore');});return s;};
const DIR='file:///doc/말하기 기록';
const attempt=(id:string,extra:object={})=>({id,at:'2026-11-15T01:00:00.000Z',day:'2026-11-15',topicId:'t',topicTitle:'주제',question:'Q?',answer:'hello',answerChars:5,seconds:3,...extra});

beforeEach(()=>{mockFiles.clear();mockShare.available=true;mockShare.shared=[];});

test('first load is an empty archive and not broken',async()=>{
 const s=load();
 const a=await s.loadArchive();
 expect(a.attempts).toEqual([]);expect(s.archiveBroken()).toBe(false);
});

test('saved archive loads back with the same value',async()=>{
 const s=load();
 const saved=await s.updateArchive(a=>({...a,attempts:[attempt('a1') as any]}));
 expect(mockFiles.has(DIR+'/archive.json')).toBe(true);
 const again=await load().loadArchive();
 expect(again).toEqual(saved);
});

test('broken file gives an empty archive and flags broken',async()=>{
 mockFiles.set(DIR+'/archive.json','{not json');
 const s=load();
 const a=await s.loadArchive();
 expect(a.attempts).toEqual([]);expect(s.archiveBroken()).toBe(true);
});

test('two concurrent updates are both applied in order',async()=>{
 const s=load();
 const order:string[]=[];
 const p1=s.updateArchive(a=>{order.push('1');return {...a,attempts:[...a.attempts,attempt('a1') as any]};});
 const p2=s.updateArchive(a=>{order.push('2');return {...a,attempts:[...a.attempts,attempt('a2') as any]};});
 await Promise.all([p1,p2]);
 expect(order).toEqual(['1','2']);
 expect((await s.loadArchive()).attempts.map(x=>x.id)).toEqual(['a1','a2']);
});

test('updateArchive does not throw when saving fails and returns the memory value',async()=>{
 const s=load();await s.loadArchive();
 const fs=require('expo-file-system');
 const spy=jest.spyOn(fs.File.prototype,'write').mockImplementation(()=>{throw new Error('disk full');});
 const a=await s.updateArchive(x=>({...x,attempts:[attempt('a1') as any]}));
 spy.mockRestore();
 expect(a.attempts).toHaveLength(1);
});

test('keepAudio moves cache files, records sizes, skips missing',async()=>{
 const s=load();
 mockFiles.set('file:///cache/rec1.wav','12345');
 const out=await s.keepAudio('a1','2026-11-15',['file:///cache/rec1.wav','file:///cache/none.wav']);
 expect(out).toEqual([{file:'녹음/2026-11-15/a1-1.wav',bytes:5}]);
 expect(mockFiles.has(DIR+'/녹음/2026-11-15/a1-1.wav')).toBe(true);
 expect(mockFiles.has('file:///cache/rec1.wav')).toBe(false);
});

test('audioUri rejects paths outside the archive folder',()=>{
 const s=load();
 expect(s.audioUri('../x')).toBeNull();
 expect(s.audioUri('녹음/../../x')).toBeNull();
 expect(s.audioUri('/etc/x')).toBeNull();
 expect(s.audioUri('녹음/2026-11-15/a1-1.wav')).toBe(DIR+'/녹음/2026-11-15/a1-1.wav');
});

test('deleteAudio removes the files and clears audio but keeps the text record',async()=>{
 const s=load();
 mockFiles.set('file:///cache/rec1.wav','12345');
 const audio=await s.keepAudio('a1','2026-11-15',['file:///cache/rec1.wav']);
 await s.updateArchive(a=>({...a,attempts:[attempt('a1',{audio}) as any]}));
 await s.deleteAudio('a1');
 expect(mockFiles.has(DIR+'/녹음/2026-11-15/a1-1.wav')).toBe(false);
 const a=await s.loadArchive();
 expect(a.attempts).toHaveLength(1);
 expect(a.attempts[0].audio).toBeUndefined();
 expect(a.attempts[0].answer).toBe('hello');
});

test('deleteAudio never deletes files outside the archive folder',async()=>{
 const s=load();
 mockFiles.set('file:///doc/other.txt','x');
 await s.updateArchive(a=>({...a,attempts:[attempt('a1',{audio:[{file:'../other.txt',bytes:1}]}) as any]}));
 await s.deleteAudio('a1');
 expect(mockFiles.has('file:///doc/other.txt')).toBe(true);
});

test('storageUsage sums text and audio sizes',async()=>{
 const s=load();
 mockFiles.set('file:///cache/rec1.wav','12345');
 const audio=await s.keepAudio('a1','2026-11-15',['file:///cache/rec1.wav']);
 await s.updateArchive(a=>({...a,attempts:[attempt('a1',{audio}) as any]}));
 const u=await s.storageUsage();
 expect(u.audioBytes).toBe(5);expect(u.audioCount).toBe(1);expect(u.textBytes).toBeGreaterThan(0);expect(u.freeBytes).toBe(123456);
});

test('exportArchive writes md and json copy, shares the md, then sets lastExportAt',async()=>{
 const s=load();
 await s.updateArchive(a=>({...a,attempts:[attempt('a1') as any]}));
 await s.exportArchive();
 expect(mockFiles.get(DIR+'/말하기 기록.md')).toContain('# 말하기 기록');
 expect([...mockFiles.keys()].some(k=>k.startsWith('file:///cache/')&&k.endsWith('.json'))).toBe(true);
 expect(mockShare.shared).toEqual([DIR+'/말하기 기록.md']);
 expect((await s.loadArchive()).lastExportAt).toBeTruthy();
});

test('exportArchive throws a Korean error when sharing is unavailable',async()=>{
 const s=load();mockShare.available=false;
 await expect(s.exportArchive()).rejects.toThrow('공유');
 expect((await s.loadArchive()).lastExportAt).toBeUndefined();
});

test('markExported sets lastExportAt',async()=>{
 const s=load();
 await s.markExported();
 expect((await s.loadArchive()).lastExportAt).toBeTruthy();
});
