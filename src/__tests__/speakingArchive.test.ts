import {ARCHIVE_LIMITS,emptyArchive,questionKey,parseArchive,upsertAttempt,fromSpeakingRecord,migrateRecords,attemptsOf,previousAttempt,questionList,setMarked,afterAnswer,setModelAnswer,newSentences,exportMarkdown,storageWarnings,readAloudMatch} from '../lib/speakingArchive';
import type {SpeakingArchive} from '../lib/speakingArchive';
import type {SpeakingRecord} from '../lib/speaking';

const base=(o:Record<string,unknown>={})=>({id:'a1',at:'2026-11-10T01:00:00.000Z',day:'2026-11-10',topicId:'study',topicTitle:'공부',question:'What did you study?',answer:'I studied math.',answerChars:12,seconds:30,...o});
const K=questionKey('study','What did you study?');
const withA=(rows:Record<string,unknown>[]):SpeakingArchive=>rows.reduce<SpeakingArchive>((a,r)=>upsertAttempt(a,r as never),emptyArchive());

describe('questionKey',()=>{
 it('ignores case, spacing and unicode form',()=>{
  expect(questionKey('t','  What   DID you\nstudy? ')).toBe(questionKey('t','what did you study?'));
  expect(questionKey('t','한')).toBe(questionKey('t','한'));
  expect(questionKey('a','q')).not.toBe(questionKey('b','q'));
  expect(questionKey('t','Q')).toBe('t|q');
 });
});

describe('parseArchive',()=>{
 it('opens empty for null',()=>{expect(parseArchive(null)).toEqual({archive:emptyArchive(),broken:false});});
 it('flags broken json and non-objects',()=>{
  expect(parseArchive('{oops').broken).toBe(true);
  expect(parseArchive('[1]').broken).toBe(true);
  expect(parseArchive('{oops').archive).toEqual(emptyArchive());
 });
 it('skips broken attempts and questions',()=>{
  const raw=JSON.stringify({version:1,attempts:[base(),{id:'x'},null,base({id:'a2',seconds:'no'})],questions:{[K]:{key:K,question:'What did you study?',topicId:'study',topicTitle:'공부'},bad:{key:'bad'}},settings:{record:false},lastExportAt:'2026-10-01T00:00:00.000Z'});
  const {archive,broken}=parseArchive(raw);
  expect(broken).toBe(false);
  expect(archive.attempts.map(a=>a.id)).toEqual(['a1']);
  expect(Object.keys(archive.questions)).toEqual([K]);
  expect(archive.settings.record).toBe(false);
  expect(archive.lastExportAt).toBe('2026-10-01T00:00:00.000Z');
 });
 it('defaults record setting to true',()=>{expect(parseArchive('{"version":1}').archive.settings.record).toBe(true);});
});

describe('upsertAttempt',()=>{
 it('adds a complete attempt and its question',()=>{
  const a=withA([base()]);
  expect(a.attempts).toHaveLength(1);
  expect(a.questions[K]).toMatchObject({key:K,question:'What did you study?',topicId:'study',topicTitle:'공부'});
 });
 it('ignores a new id missing required fields',()=>{
  const a=emptyArchive();
  const {question:_q,...noQ}=base();
  expect(upsertAttempt(a,noQ as never)).toBe(a);
  expect(upsertAttempt(a,{id:'z'})).toBe(a);
 });
 it('merges into an existing id without dropping fields',()=>{
  const a=upsertAttempt(withA([base({improved:'better'})]),{id:'a1',followUpAnswer:'more'});
  expect(a.attempts).toHaveLength(1);
  expect(a.attempts[0]).toMatchObject({improved:'better',followUpAnswer:'more',answer:'I studied math.'});
  const b=upsertAttempt(a,{id:'a1',audio:[{file:'f.wav',bytes:5}]});
  expect(b.attempts[0].followUpAnswer).toBe('more');
  expect(b.attempts[0].audio).toHaveLength(1);
 });
 it('does not mutate the input',()=>{
  const a=withA([base()]);const s=JSON.stringify(a);
  upsertAttempt(a,{id:'a1',improved:'x'});upsertAttempt(a,base({id:'n'}) as never);
  expect(JSON.stringify(a)).toBe(s);
 });
 it('keeps an existing question entry (model answer) when adding attempts',()=>{
  let a=setModelAnswer(withA([base()]),K,'Model');
  a=upsertAttempt(a,base({id:'a2'}) as never);
  expect(a.questions[K].model).toBe('Model');
 });
});

describe('fromSpeakingRecord / migrateRecords',()=>{
 const rec=(o:Partial<SpeakingRecord>={}):SpeakingRecord=>({id:'r1',at:'2026-11-01T00:00:00.000Z',day:'2026-11-01',topicId:'study',topicTitle:'공부',question:'What did you study?',answer:'I studied math today',seconds:20,status:'settled',feedback:{good:'g',missed:'m',followUp:'f'},followUpAnswer:'fu',creditedChars:15,minutes:5,readAloud:{improved:{chars:1,minutes:1,rewardDay:'2026-11-01'}},...o});
 it('maps a record',()=>{
  const a=fromSpeakingRecord(rec());
  expect(a).toMatchObject({id:'r1',answer:'I studied math today',answerChars:17,seconds:20,followUpAnswer:'fu',creditedChars:15,minutes:5,feedback:{good:'g',missed:'m',followUp:'f'}});
  expect(a.readAloud).toBeUndefined();
  expect(fromSpeakingRecord(rec({answerChars:99})).answerChars).toBe(99);
 });
 it('migrates once, skipping duplicate ids',()=>{
  const start=upsertAttempt(emptyArchive(),base({id:'r1',answer:'keep'}) as never);
  const a=migrateRecords(start,[rec(),rec({id:'r2'})],'2026-11-15T00:00:00.000Z');
  expect(a.attempts.map(x=>x.id).sort()).toEqual(['r1','r2']);
  expect(a.attempts.find(x=>x.id==='r1')?.answer).toBe('keep');
  expect(a.migratedAt).toBe('2026-11-15T00:00:00.000Z');
  expect(Object.keys(a.questions)).toHaveLength(1);
  const again=migrateRecords(a,[rec({id:'r3'})],'2026-12-01T00:00:00.000Z');
  expect(again).toBe(a);
 });
});

describe('attempts',()=>{
 const a=withA([base({id:'b',at:'2026-11-12T00:00:00.000Z'}),base({id:'a',at:'2026-11-10T00:00:00.000Z'}),base({id:'c',at:'2026-11-14T00:00:00.000Z',question:'WHAT  did you study?'}),base({id:'o',topicId:'x',question:'Other'})]);
 it('lists oldest first and matches by key',()=>{expect(attemptsOf(a,K).map(x=>x.id)).toEqual(['a','b','c']);expect(attemptsOf(a,'none')).toEqual([]);});
 it('finds the previous attempt',()=>{
  expect(previousAttempt(a,K)?.id).toBe('c');
  expect(previousAttempt(a,K,'c')?.id).toBe('b');
  expect(previousAttempt(a,K,'a')).toBeUndefined();
  expect(previousAttempt(a,K,'missing')?.id).toBe('c');
 });
});

describe('review schedule',()=>{
 const a0=withA([base()]);
 it('marks with a 3-day due date, across month ends',()=>{
  expect(setMarked(a0,K,true,'2026-11-10').questions[K]).toMatchObject({marked:true,reviewStage:0,dueDay:'2026-11-13'});
  expect(setMarked(a0,K,true,'2026-11-29').questions[K].dueDay).toBe('2026-12-02');
  expect(setMarked(a0,K,true,'2026-12-30').questions[K].dueDay).toBe('2027-01-02');
 });
 it('unmarks and clears the schedule',()=>{
  const q=setMarked(setMarked(a0,K,true,'2026-11-10'),K,false,'2026-11-11').questions[K];
  expect(q.marked).toBeUndefined();expect(q.reviewStage).toBeUndefined();expect(q.dueDay).toBeUndefined();
 });
 it('ignores unknown keys',()=>{expect(setMarked(a0,'nope',true,'2026-11-10')).toBe(a0);});
 it('advances stage 0 to 1 (+7 days) then 2 (done) only when due',()=>{
  const m=setMarked(a0,K,true,'2026-11-10');
  expect(afterAnswer(m,K,'2026-11-12')).toBe(m);
  const s1=afterAnswer(m,K,'2026-11-13');
  expect(s1.questions[K]).toMatchObject({reviewStage:1,dueDay:'2026-11-20',marked:true});
  expect(afterAnswer(s1,K,'2026-11-19')).toBe(s1);
  const s2=afterAnswer(s1,K,'2026-11-20');
  expect(s2.questions[K].reviewStage).toBe(2);expect(s2.questions[K].dueDay).toBeUndefined();
  expect(afterAnswer(s2,K,'2026-12-31')).toBe(s2);
 });
 it('does nothing for unmarked questions',()=>{expect(afterAnswer(a0,K,'2026-11-10')).toBe(a0);});
});

describe('setModelAnswer',()=>{
 it('sets once and keeps the first',()=>{
  const a=setModelAnswer(withA([base()]),K,'M1','한');
  expect(a.questions[K]).toMatchObject({model:'M1',modelKo:'한'});
  expect(setModelAnswer(a,K,'M2')).toBe(a);
  expect(setModelAnswer(a,'nope','x')).toBe(a);
 });
});

describe('questionList',()=>{
 const q2='Second?',q3='Third?',q4='Fourth?',q5='Fifth?';
 let a=withA([base({id:'1',at:'2026-11-01T00:00:00.000Z'}),base({id:'2',at:'2026-11-05T00:00:00.000Z',question:q2}),base({id:'3',at:'2026-11-03T00:00:00.000Z',question:q3}),base({id:'4',at:'2026-11-09T00:00:00.000Z',question:q4}),base({id:'5',at:'2026-11-02T00:00:00.000Z',question:q5})]);
 a=setMarked(a,K,true,'2026-11-01');a=setMarked(a,questionKey('study',q2),true,'2026-11-08');a=setMarked(a,questionKey('study',q3),true,'2026-11-01');
 a={...a,questions:{...a.questions,ghost:{key:'ghost',question:'g',topicId:'t',topicTitle:'T',marked:true,dueDay:'2020-01-01'}}};
 it('groups due, marked and rest by latest attempt, skipping empty questions',()=>{
  const l=questionList(a,'2026-11-10');
  expect(l.due.map(x=>x.question)).toEqual([q3,'What did you study?']);
  expect(l.marked.map(x=>x.question)).toEqual([q2]);
  expect(l.rest.map(x=>x.question)).toEqual([q4,q5]);
 });
});

describe('newSentences',()=>{
 it('returns sentences of newer not in older, ignoring spaces',()=>{
  expect(newSentences('I like dogs. I run.','I like  dogs. I swim! Why? 좋아요。\n새 문장')).toEqual(['I swim','Why','좋아요','새 문장']);
  expect(newSentences('','')).toEqual([]);
  expect(newSentences('abc.','abc.')).toEqual([]);
 });
});

describe('exportMarkdown',()=>{
 it('writes per question, per attempt, with model answer',()=>{
  let a=withA([base({scores:{content:4,structure:3,delivery:5},feedback:{good:'Nice',missed:'Detail',followUp:'Why?'},improved:'Better text'}),base({id:'a2',at:'2026-11-12T00:00:00.000Z',day:'2026-11-12'})]);
  a=setModelAnswer(a,K,'The model');
  const md=exportMarkdown(a);
  for(const s of ['What did you study?','2026-11-10','2026-11-12','I studied math.','Nice','Detail','Better text','The model','글자 12 · 30초'])expect(md).toContain(s);
  expect(md.indexOf('2026-11-10')).toBeLessThan(md.indexOf('2026-11-12'));
  expect(exportMarkdown(emptyArchive())).toEqual(expect.any(String));
 });
});

describe('storageWarnings',()=>{
 const now='2026-11-15T00:00:00.000Z',GB=1024**3,MB=1024*1024;
 const w=(o:Record<string,unknown>={})=>storageWarnings({textBytes:0,audioBytes:0,freeBytes:null,now,...o} as never);
 it('has no warning at rest',()=>{expect(w()).toEqual({moveNow:false,exportDaysAgo:null});});
 it('text limit is strict at 50MB',()=>{expect(w({textBytes:50*MB}).moveNow).toBe(false);expect(w({textBytes:50*MB+1}).moveNow).toBe(true);});
 it('audio limit is strict at 2GB',()=>{expect(w({audioBytes:2*GB}).moveNow).toBe(false);expect(w({audioBytes:2*GB+1}).moveNow).toBe(true);});
 it('free space under 5GB warns, unknown does not',()=>{expect(w({freeBytes:5*GB}).moveNow).toBe(false);expect(w({freeBytes:5*GB-1}).moveNow).toBe(true);expect(w({freeBytes:null}).moveNow).toBe(false);});
 it('export reminder after 30 days only',()=>{
  expect(w({lastExportAt:'2026-10-17T00:00:00.000Z'}).exportDaysAgo).toBeNull();
  expect(w({lastExportAt:'2026-10-16T00:00:00.000Z'}).exportDaysAgo).toBe(30);
  expect(w({lastExportAt:'2026-09-15T12:00:00.000Z'}).exportDaysAgo).toBe(60);
  expect(w({lastExportAt:undefined}).exportDaysAgo).toBeNull();
  expect(w({firstAttemptAt:'2026-10-01T00:00:00.000Z'}).exportDaysAgo).toBe(45); // never exported: counted from the first answer
  expect(w({firstAttemptAt:'2026-10-01T00:00:00.000Z',lastExportAt:'2026-11-10T00:00:00.000Z'}).exportDaysAgo).toBeNull();
 });
 it('limits are the agreed values',()=>{expect(ARCHIVE_LIMITS).toMatchObject({textWarnBytes:50*MB,audioWarnBytes:2*GB,freeWarnBytes:5*GB,exportRemindDays:30,reviewFirstDays:3,reviewSecondDays:7});});
});

describe('readAloudMatch',()=>{
 it('scores letters by LCS over source',()=>{
  expect(readAloudMatch('Hello, world!','hello world')).toBe(100);
  expect(readAloudMatch('abcd','abxd')).toBe(75);
  expect(readAloudMatch('abcd','')).toBe(0);
  expect(readAloudMatch('','abc')).toBe(0);
  expect(readAloudMatch('... !','x')).toBe(0);
  expect(readAloudMatch('abc','abcabc')).toBe(100);
 });
 it('caps long inputs',()=>{
  const s='a'.repeat(5000);
  expect(readAloudMatch(s,s)).toBe(100);
 });
});

describe('parseArchive sanitizing',()=>{
 it('drops malformed optional fields and never exports undefined',()=>{
  const bad=base({feedback:{good:1,missed:'m',followUp:'f'},improved:5,improvedKo:6,progress:{},spoken:3,followUpAnswer:[],scores:{content:6,structure:3,delivery:3},readAloud:{improved:150,model:'x'},audio:[{file:'a.wav',bytes:-1},{file:'b.wav',bytes:1.5},{file:'ok.wav',bytes:9,seconds:2},null],creditedChars:-3,minutes:'5'});
  const ok=base({id:'a2',feedback:{good:'g',missed:'m',followUp:'f',goodKo:7,missedKo:'미'},scores:{content:5,structure:1,delivery:3},readAloud:{improved:80},improvedKo:'고친 답',creditedChars:4,minutes:2});
  const {archive}=parseArchive(JSON.stringify({version:1,attempts:[bad,ok]}));
  const [b,g]=archive.attempts;
  for(const f of ['feedback','improved','improvedKo','progress','spoken','followUpAnswer','scores','readAloud','creditedChars','minutes'])expect(b).not.toHaveProperty(f);
  expect(b.audio).toEqual([{file:'ok.wav',bytes:9,seconds:2}]);
  expect(g.feedback).toEqual({good:'g',missed:'m',followUp:'f',missedKo:'미'});
  expect(g.scores).toEqual({content:5,structure:1,delivery:3});
  expect(g.readAloud).toEqual({improved:80});
  expect(g.improvedKo).toBe('고친 답');
  expect(g).toMatchObject({creditedChars:4,minutes:2});
  expect(exportMarkdown(archive)).not.toContain('undefined');
 });
 it('derives question keys and cleans review fields',()=>{
  const q={key:'wrong',question:'WHAT did you study?',topicId:'study',topicTitle:'공부',marked:'yes',reviewStage:7,dueDay:'soon',model:4};
  const {archive}=parseArchive(JSON.stringify({version:1,attempts:[base()],questions:{whatever:q}}));
  expect(Object.keys(archive.questions)).toEqual([K]);
  const c=archive.questions[K];
  expect(c.key).toBe(K);expect(c.marked).toBeUndefined();expect(c.reviewStage).toBeUndefined();expect(c.dueDay).toBeUndefined();expect(c.model).toBeUndefined();
  const good=parseArchive(JSON.stringify({version:1,attempts:[base()],questions:{x:{...q,marked:true,reviewStage:1,dueDay:'2026-11-20'}}})).archive.questions[K];
  expect(good).toMatchObject({marked:true,reviewStage:1,dueDay:'2026-11-20'});
 });
});
