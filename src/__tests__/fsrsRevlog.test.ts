// BL-88: 백업의 복습 기록 → 최적화기 입력. PC에서만 쓰는 도구이고, 낱말이나 계정이 밖으로 나오면 안 된다.
import {spawnSync} from 'child_process';
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'fs';
import {tmpdir} from 'os';
import {join} from 'path';

const SCRIPT=join(__dirname,'..','..','scripts','fsrs-revlog-from-backup.cjs');
const {toRevlog}=require(SCRIPT) as {toRevlog:(events:unknown)=>{rows:{card_id:number;review_time:number;review_rating:number;review_state:number;review_duration:number}[];voided:number;skipped:number;cards:number;cardsOnTwoDays:number;days:number}};

const card={due:'2026-11-02T00:00:00.000Z',stability:1,difficulty:5,elapsed_days:0,scheduled_days:1,learning_steps:0,reps:1,lapses:0,state:2,last_review:'2026-11-01T00:00:00.000Z'};
const event=(id:string,wordId:string,at:string,grade:number,more:object={})=>({id,wordId,deckId:'deck-secret',day:at.slice(0,10),at,grade,seconds:4,phase:'review',mode:'daily',level:'full',before:card,after:card,completed:false,...more});

test('one row per review, oldest first, with milliseconds and the state before answering',()=>{
 const r=toRevlog([event('b','word-b','2026-11-02T00:00:00.000Z',4),event('a','word-a','2026-11-01T00:00:00.000Z',3,{seconds:2.5,before:{...card,state:1}})]);
 expect(r.rows).toEqual([
  {card_id:1,review_time:Date.UTC(2026,10,1),review_rating:3,review_state:1,review_duration:2500},
  {card_id:2,review_time:Date.UTC(2026,10,2),review_rating:4,review_state:2,review_duration:4000},
 ]);
});

test('a cancelled answer is left out and counted, because the learner took it back',()=>{
 const r=toRevlog([event('a','w','2026-11-01T00:00:00.000Z',1,{voidedAt:'2026-11-01T00:00:05.000Z'}),event('b','w','2026-11-01T00:00:10.000Z',3)]);
 expect(r.rows.map(x=>x.review_rating)).toEqual([3]);
 expect(r.voided).toBe(1);
});

test('the same event twice (a restore) counts once',()=>{
 const e=event('a','w','2026-11-01T00:00:00.000Z',3);
 expect(toRevlog([e,{...e}]).rows).toHaveLength(1);
});

test.each([
 ['no time',{at:undefined}],['a broken time',{at:'어제'}],['an unknown grade',{grade:0}],['no word',{wordId:''}],['no card before',{before:undefined}],
])('a line with %s is skipped and counted',(_n,more)=>{
 const r=toRevlog([{...event('a','w','2026-11-01T00:00:00.000Z',3),...more},event('b','w','2026-11-02T00:00:00.000Z',3)]);
 expect(r.rows).toHaveLength(1);
 expect(r.skipped).toBe(1);
});

test('cards seen on two different days are counted apart, since only those teach the forgetting curve',()=>{
 const r=toRevlog([event('a','once','2026-11-01T00:00:00.000Z',3),event('b','same','2026-11-01T01:00:00.000Z',3),event('c','same','2026-11-01T02:00:00.000Z',3),event('d','twice','2026-11-01T03:00:00.000Z',3),event('e','twice','2026-11-03T03:00:00.000Z',3)]);
 expect(r).toMatchObject({cards:3,cardsOnTwoDays:1,days:2});
});

test('no history gives an empty result',()=>{
 expect(toRevlog(undefined)).toMatchObject({rows:[],voided:0,skipped:0,cards:0,cardsOnTwoDays:0,days:0});
});

describe('command line',()=>{
 let dir:string;
 beforeEach(()=>{dir=mkdtempSync(join(tmpdir(),'fsrs-revlog-'));});
 afterEach(()=>rmSync(dir,{recursive:true,force:true}));
 const run=(...args:string[])=>spawnSync(process.execPath,[SCRIPT,...args],{encoding:'utf8'});
 const backup=()=>{const p=join(dir,'b.json');writeFileSync(p,JSON.stringify({schema:'routine.backup.v1',userId:'user-secret',createdAt:'2026-11-09T00:00:00.000Z',data:{reviewHistory:[event('a','word-secret','2026-11-01T00:00:00.000Z',3)]}}));return p;};

 test('--count prints only numbers and writes no file',()=>{
  const r=run('--count',backup());
  expect(r.status).toBe(0);
  expect(r.stdout.trim()).toBe('reviews=1 voided=0 skipped=0 cards=1 cardsOnTwoDays=0 days=1');
  expect(existsSync(join(dir,'out.csv'))).toBe(false);
 });

 test('the CSV has the optimizer columns and no word, deck or account',()=>{
  const out=join(dir,'out.csv');
  expect(run(backup(),out).status).toBe(0);
  const text=readFileSync(out,'utf8');
  expect(text).toBe(`card_id,review_time,review_rating,review_state,review_duration\n1,${Date.UTC(2026,10,1)},3,2,4000\n`);
  expect(text).not.toMatch(/secret/);
 });

 test('a file that is not a backup stops with an error and writes nothing',()=>{
  const bad=join(dir,'x.json'),out=join(dir,'out.csv');writeFileSync(bad,'{"schema":"other"}');
  const r=run(bad,out);
  expect(r.status).toBe(1);
  expect(existsSync(out)).toBe(false);
 });
});
