import {dailyScript,matchJapaneseSpeech,saveJapaneseRecitation,scriptSpeechLines} from '../lib/japanesePractice';
import {earned,emptyData,getDay,withDay} from '../lib/routineModel';
import {rewardSyncExtras} from '../lib/focusPenalty';
import {walletRows} from '../lib/timeWallet';

test('accepts the written form or reading, with speech punctuation and spacing ignored',()=>{
 expect(matchJapaneseSpeech('かい さつ。',[['改札','かいさつ']])).toBe(true);
 expect(matchJapaneseSpeech('改札口',[['改札','かいさつ']])).toBe(false);
});

test('requires every line in order and records only one completion',()=>{
 const day='2026-11-23',script=dailyScript(day);
 const lines=script.lines.map(line=>[line.ja,line.reading]);
 const spoken=script.lines.map(line=>line.ja).join('');
 expect(lines).toHaveLength(5);
 expect(dailyScript('2026-11-24').id).not.toBe(script.id);
 expect(matchJapaneseSpeech(script.lines[0].ja,lines)).toBe(false);
 expect(matchJapaneseSpeech(spoken,lines)).toBe(true);
 expect(matchJapaneseSpeech(spoken+script.lines[0].ja,scriptSpeechLines(script))).toBe(false);
 const before=emptyData();
 expect(saveJapaneseRecitation(before,day,script.id,'違います')).toBe(before);
 const done=saveJapaneseRecitation(before,day,script.id,spoken);
 expect(getDay(done,day).japaneseRecitation).toBe(script.id);
 expect(saveJapaneseRecitation(done,day,script.id,spoken)).toBe(done);
});

test('allows mixed kana and kanji within the same written line',()=>{
 const script=Array.from({length:10},(_,i)=>dailyScript(`2026-11-${20+i}`)).find(candidate=>candidate.lines.some(line=>line.ja.includes('新しい')))!;
 const written=script.lines.map(line=>line.ja).join('');
 const mixed=written.replace('新しい','あたらしい').replace('例文を声','れいぶんを声');
 expect(mixed).not.toBe(written);
 expect(matchJapaneseSpeech(mixed,scriptSpeechLines(script))).toBe(true);
 expect(matchJapaneseSpeech(written.replace('新しい','古い'),scriptSpeechLines(script))).toBe(false);
});

test('new completion grants 20 minutes in the wallet and in the native sync total',()=>{
 const day='2026-11-23',script=dailyScript(day),spoken=script.lines.map(line=>line.ja).join('');
 const before=withDay(emptyData(),day,current=>({...current,bonus:{handwriting:3}}));
 const done=saveJapaneseRecitation(before,day,script.id,spoken);
 expect(earned(getDay(done,day))-earned(getDay(before,day))).toBe(20);
 expect(walletRows(getDay(done,day),null)).toContainEqual(['일본어 5줄 암송',20]);
 expect(rewardSyncExtras(done,day,{supportsHandwritingRewards:true,supportsMinuteHandwriting:true}).handwriting).toBe(23);
 expect(rewardSyncExtras(done,day,{supportsHandwritingRewards:true}).handwriting).toBe(20);
 expect(saveJapaneseRecitation(done,day,script.id,spoken)).toBe(done);
});

test('a completion saved before the reward remains completed without retroactive credit',()=>{
 const day='2026-11-23',script=dailyScript(day),spoken=script.lines.map(line=>line.ja).join('');
 const historical=withDay(emptyData(),day,current=>({...current,japaneseRecitation:script.id}));
 expect(saveJapaneseRecitation(historical,day,script.id,spoken)).toBe(historical);
 expect(earned(getDay(historical,day))).toBe(0);
 expect(rewardSyncExtras(historical,day,{supportsHandwritingRewards:true}).handwriting).toBe(0);
});
