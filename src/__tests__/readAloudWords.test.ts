import {heardWords,readAloudMarks,readPieces,sameWord,slotSpans} from '../features/routine/speaking/readAloudWords';

const white=(src:string,heard:string)=>readPieces(src,readAloudMarks(src,heard)).filter(p=>p.kind==='read').map(p=>p.text.trim()).join(' ');
const EN='I redesigned our deployment pipeline, which cut release time by 40 percent.';
const KO='저는 결제 시스템을 옮기는 일을 맡았고, 장애를 30% 줄였습니다.';

test('words that were said turn white, one by one',()=>{
 expect(white(EN,'I redesigned our')).toBe('I redesigned our');
 expect(white(KO,'저는 결제 시스템을')).toBe('저는 결제 시스템을');
 expect(readAloudMarks(EN,'').read).toEqual([]);
 expect(readAloudMarks(EN,EN).pct).toBe(100);
 expect(readAloudMarks(KO,KO).pct).toBe(100);
});

test('something else entirely stays grey (the old letter matcher painted half the line)',()=>{
 expect(white(EN,'I really enjoy reading books every weekend')).toBe('I');
 expect(white(KO,'저는 오늘 점심을 먹고 산책을 했습니다')).toBe('저는');
 expect(readAloudMarks(KO,'저는 오늘 점심을 먹고 산책을 했습니다').pct).toBeLessThan(20);
});

test('a skipped word stays grey while the words around it turn white',()=>{
 const m=readAloudMarks(EN,'I redesigned our pipeline which cut release time');
 const p=readPieces(EN,m);
 expect(p.find(x=>x.text.includes('deployment'))?.kind).toBe('rest');
 expect(p.find(x=>x.text.includes('pipeline'))?.kind).toBe('read');
 expect(white(KO,'저는 시스템을 옮기는 일을 맡았고')).toBe('저는 시스템을 옮기는 일을 맡았고,');
});

test('fillers are ignored and reading can jump ahead after a long skip',()=>{
 expect(white(EN,'I redesigned our um deployment pipeline')).toBe('I redesigned our deployment pipeline,');
 const long='One two three four five six seven eight nine ten eleven twelve.';
 expect(white(long,'one eight nine ten')).toBe('One eight nine ten');
});

test('recognition typos, Korean particles and spoken numbers count as the same word',()=>{
 expect(sameWord('led','lead')).toBe(true);
 expect(sameWord('deployment','deploymant')).toBe(true);
 expect(sameWord('시스템을','시스템')).toBe(true);
 expect(sameWord('맡았고','맡았구')).toBe(true);
 expect(sameWord('cat','car')).toBe(false);
 expect(sameWord('the','she')).toBe(false);
 expect(heardWords('forty percent')).toEqual(['40%']);
 expect(heardWords('삼십 퍼센트')).toEqual(['30%']);
 expect(heardWords('이 문제를')).toEqual(['이','문제를']);
 expect(readAloudMarks(EN,'I redesigned our deployment pipeline which cut release time by forty percent').pct).toBe(100);
 expect(readAloudMarks(KO,'저는 결제 시스템을 옮기는 일을 맡았고 장애를 삼십 퍼센트 줄였습니다').pct).toBe(100);
});

test('"[내 경험: …]" slots are my own words: never matched, not in the %, shown as slots',()=>{
 const src='저는 [내 경험: 맡았던 프로젝트] 경험이 있습니다. 그래서 이 일을 잘할 수 있습니다.';
 expect(slotSpans(src)).toEqual([[3,src.indexOf(']')+1]]);
 const m=readAloudMarks(src,'저는 쇼핑몰 결제 화면을 만든 경험이 있습니다 그래서 이 일을 잘할 수 있습니다');
 expect(m.pct).toBe(100);
 expect(readPieces(src,m).find(p=>p.text.startsWith('[내 경험'))?.kind).toBe('slot');
 const en='I worked on [your project: what it did] and learned a lot.';
 expect(readAloudMarks(en,'I worked on a payment app and learned a lot').pct).toBe(100);
});

test('Japanese keeps the letter matcher but steps over a slot',()=>{
 const ja='私は［自分の経験：プロジェクト］で、チームをまとめました。';
 const m=readAloudMarks(ja,'私は決済アプリでチームをまとめました');
 expect(m.slots.length).toBe(1);
 expect(m.read[0][1]).toBe(ja.length);
 expect(m.pct).toBe(100);
});
