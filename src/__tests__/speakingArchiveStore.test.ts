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

test('exportArchive writes md and json copy, shares the md then the json, then sets lastExportAt',async()=>{
 const s=load();
 await s.updateArchive(a=>({...a,attempts:[attempt('a1') as any]}));
 await s.exportArchive();
 expect(mockFiles.get(DIR+'/말하기 기록.md')).toContain('# 말하기 기록');
 expect([...mockFiles.keys()].some(k=>k.startsWith('file:///cache/')&&k.endsWith('.json'))).toBe(true);
 expect(mockShare.shared).toEqual([DIR+'/말하기 기록.md','file:///cache/말하기 기록-archive.json']);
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

const brokenNames=()=>[...mockFiles.keys()].filter(k=>k.startsWith(DIR+'/archive.broken-'));

test('unreadable archive.json is backed up before any save replaces it',async()=>{
 mockFiles.set(DIR+'/archive.json','{"version":1,"attempts":[]}');
 const fs=require('expo-file-system');
 const spy=jest.spyOn(fs.File.prototype,'text').mockRejectedValue(new Error('io'));
 const s=load();
 await s.loadArchive();
 spy.mockRestore();
 expect(s.archiveBroken()).toBe(true);
 expect(brokenNames()).toHaveLength(1);
 await s.updateArchive(a=>({...a,attempts:[attempt('a1') as any]}));
 expect(mockFiles.get(brokenNames()[0])).toBe('{"version":1,"attempts":[]}'); // original preserved in the backup
});

test('broken backup survives a later save and a second corruption keeps the first backup',async()=>{
 mockFiles.set(DIR+'/archive.json','{bad1');
 let s=load();await s.loadArchive();
 await s.updateArchive(a=>({...a,attempts:[attempt('a1') as any]}));
 expect(brokenNames()).toHaveLength(1);
 mockFiles.set(DIR+'/archive.json','{bad2');
 s=load();await s.loadArchive();
 const names=brokenNames();
 expect(names).toHaveLength(2);
 expect(names.map(n=>mockFiles.get(n)).sort()).toEqual(['{bad1','{bad2']);
});

test('when the backup fails nothing is saved over archive.json',async()=>{
 mockFiles.set(DIR+'/archive.json','{bad');
 const fs=require('expo-file-system');
 const spy=jest.spyOn(fs.File.prototype,'copy').mockImplementation(()=>{throw new Error('nope');});
 const s=load();await s.loadArchive();
 await s.updateArchive(a=>({...a,attempts:[attempt('a1') as any]}));
 spy.mockRestore();
 expect(s.archiveSaveBlocked()).toBe(true);expect(s.archiveSaveFailed()).toBe(true);
 expect(mockFiles.get(DIR+'/archive.json')).toBe('{bad');
 expect((await s.loadArchive()).attempts).toHaveLength(1); // memory only
});

test('a failure mid-save leaves the old archive.json intact and flags saveFailed, then resets',async()=>{
 const s=load();
 await s.updateArchive(a=>({...a,attempts:[attempt('a1') as any]}));
 const before=mockFiles.get(DIR+'/archive.json');
 const fs=require('expo-file-system');
 const spy=jest.spyOn(fs.File.prototype,'write').mockImplementation(()=>{throw new Error('disk full');});
 await s.updateArchive(a=>({...a,attempts:[...a.attempts,attempt('a2') as any]}));
 spy.mockRestore();
 expect(mockFiles.get(DIR+'/archive.json')).toBe(before);
 expect(s.archiveSaveFailed()).toBe(true);
 await s.updateArchive(a=>({...a}));
 expect(s.archiveSaveFailed()).toBe(false);
 expect(JSON.parse(mockFiles.get(DIR+'/archive.json')!).attempts).toHaveLength(2);
});

test('a failed final move restores the previous archive.json',async()=>{
 const s=load();
 await s.updateArchive(a=>({...a,attempts:[attempt('a1') as any]}));
 const before=mockFiles.get(DIR+'/archive.json');
 const fs=require('expo-file-system');
 const orig=fs.File.prototype.move;
 const spy=jest.spyOn(fs.File.prototype,'move').mockImplementation(function(this:any,to:any){if(this.uri.endsWith('.tmp'))throw new Error('x');return orig.call(this,to);});
 await s.updateArchive(a=>({...a,attempts:[...a.attempts,attempt('a2') as any]}));
 spy.mockRestore();
 expect(mockFiles.get(DIR+'/archive.json')).toBe(before);
});

test('deleteAudio ignores audio paths outside 녹음/',async()=>{
 const s=load();
 mockFiles.set(DIR+'/archive.json.bak-keep','x');
 mockFiles.set(DIR+'/말하기 기록.md','md');
 await s.updateArchive(a=>({...a,attempts:[attempt('a1',{audio:[{file:'말하기 기록.md',bytes:1}]}) as any]}));
 await s.deleteAudio('a1');
 expect(mockFiles.has(DIR+'/말하기 기록.md')).toBe(true);
});

test('exportArchive refuses while the archive is broken',async()=>{
 mockFiles.set(DIR+'/archive.json','{bad');
 const s=load();
 await expect(s.exportArchive()).rejects.toThrow('파일 앱에서');
 expect(mockShare.shared).toEqual([]);
});

const rec=(id:string)=>({id,at:'2026-11-01T01:00:00.000Z',day:'2026-11-01',topicId:'t',topicTitle:'주제',question:'옛 질문?',answer:'옛 답',answerChars:10,seconds:20,status:'settled'}) as any;
test('ensureSpeakingArchiveMigrated moves the routine records once and is queued before later writes',async()=>{
 const s=load();
 const seen:string[][]=[];
 const m=s.ensureSpeakingArchiveMigrated([rec('r1'),rec('r2')]);
 const w=s.updateArchive(a=>{seen.push(a.attempts.map(x=>x.id));return a;}); // a session write right after
 await Promise.all([m,w]);
 expect(seen[0]).toEqual(['r1','r2']);
 const a=await s.loadArchive();expect(a.migratedAt).toBeTruthy();
 await s.ensureSpeakingArchiveMigrated([rec('r3')]); // same run: no second pass
 expect((await s.loadArchive()).attempts.map(x=>x.id)).toEqual(['r1','r2']);
 const raw=mockFiles.get(DIR+'/archive.json');
 const s2=load();await s2.ensureSpeakingArchiveMigrated([rec('r4')]); // next launch: migratedAt is kept, and nothing is rewritten
 expect((await s2.loadArchive()).attempts.map(x=>x.id)).toEqual(['r1','r2']);
 expect(mockFiles.get(DIR+'/archive.json')).toBe(raw);
});
test('updateArchiveWith adds a routine record the archive lacks before the patch by id',async()=>{
 const {upsertAttempt}=require('../lib/speakingArchive');
 const s2=load();
 await s2.updateArchiveWith([rec('x1')],a=>upsertAttempt(a,{id:'x1',improved:'고친 답'}));
 const got=(await s2.loadArchive()).attempts.find(x=>x.id==='x1');
 expect(got).toMatchObject({id:'x1',answer:'옛 답',improved:'고친 답'});
});

test('corrupt archive.json falls back to archive.json.bak, keeps a broken copy, and a failed rewrite keeps the good .bak',async()=>{
 const good={version:1,attempts:[attempt('g1')],questions:{},settings:{record:false}};
 mockFiles.set(DIR+'/archive.json','{bad');
 mockFiles.set(DIR+'/archive.json.bak',JSON.stringify(good));
 const fs=require('expo-file-system');
 const orig=fs.File.prototype.move;
 const spy=jest.spyOn(fs.File.prototype,'move').mockImplementation(function(this:any,to:any){if(this.uri.endsWith('.tmp'))throw new Error('x');return orig.call(this,to);});
 const s=load();
 const a=await s.loadArchive(); // the rewrite after recovery fails here
 expect(a.attempts.map(x=>x.id)).toEqual(['g1']);expect(s.archiveBroken()).toBe(false);
 expect(brokenNames().map(n=>mockFiles.get(n))).toEqual(['{bad']);
 expect(JSON.parse(mockFiles.get(DIR+'/archive.json.bak')!).attempts).toHaveLength(1);
 spy.mockRestore();
 await s.updateArchive(x=>({...x,attempts:[...x.attempts,attempt('g2') as any]}));
 expect(JSON.parse(mockFiles.get(DIR+'/archive.json')!).attempts.map((x:any)=>x.id)).toEqual(['g1','g2']);
 expect(JSON.parse(mockFiles.get(DIR+'/archive.json.bak')!).attempts).toHaveLength(1);
});

test('deleteAudio keeps the files when the archive could not be saved',async()=>{
 const s=load();
 mockFiles.set('file:///cache/rec1.wav','12345');
 const audio=await s.keepAudio('a1','2026-11-15',['file:///cache/rec1.wav']);
 await s.updateArchive(a=>({...a,attempts:[attempt('a1',{audio}) as any]}));
 const fs=require('expo-file-system');
 const spy=jest.spyOn(fs.File.prototype,'write').mockImplementation(()=>{throw new Error('disk full');});
 await expect(s.deleteAudio('a1')).rejects.toThrow();
 spy.mockRestore();
 expect(mockFiles.has(DIR+'/녹음/2026-11-15/a1-1.wav')).toBe(true);
 expect((await s.loadArchive()).attempts[0].audio).toHaveLength(1);
});

test('deleteAudio needs a file inside a 녹음 subfolder',async()=>{
 const s=load();
 mockFiles.set(DIR+'/녹음','x');
 await s.updateArchive(a=>({...a,attempts:[attempt('a1',{audio:[{file:'녹음',bytes:1}]}) as any]}));
 await s.deleteAudio('a1');
 expect(mockFiles.has(DIR+'/녹음')).toBe(true);
});

test('an update that returns the same object does not rewrite the file',async()=>{
 const s=load();
 await s.updateArchive(a=>({...a,attempts:[attempt('a1') as any]}));
 const spy=jest.spyOn(require('expo-file-system').File.prototype,'write');
 await s.updateArchive(a=>a);
 expect(spy).not.toHaveBeenCalled();spy.mockRestore();
});

test('a broken archive.json with no usable .bak is remembered as recoveredBrokenAt',async()=>{
 mockFiles.set(DIR+'/archive.json','{bad');
 const s=load();
 const a=await s.loadArchive();
 expect(a.recoveredBrokenAt).toBeTruthy();
 await s.updateArchive(x=>({...x,attempts:[attempt('a1') as any]}));
 const again=await load().loadArchive();
 expect(again.recoveredBrokenAt).toBe(a.recoveredBrokenAt);expect(s.archiveBroken()).toBe(true);
 expect(load().archiveBroken()).toBe(false);
});

test('recovering from .bak rewrites archive.json at once, so the next launch makes no new broken copy',async()=>{
 mockFiles.set(DIR+'/archive.json','{bad');
 mockFiles.set(DIR+'/archive.json.bak',JSON.stringify({version:1,attempts:[attempt('g1')],questions:{},settings:{record:false}}));
 await load().loadArchive();
 expect(JSON.parse(mockFiles.get(DIR+'/archive.json')!).attempts).toHaveLength(1);
 const s2=load();await s2.loadArchive();
 expect(brokenNames()).toHaveLength(1);expect(s2.archiveBroken()).toBe(false);
});
