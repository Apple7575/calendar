import {downloadEpisode,radioDownloadPlan} from '../lib/longRadioDownload';
test('30 minute media stays outside bundle and mock address never calls transport',async()=>{
 const transport=jest.fn();
 const result=await downloadEpisode(radioDownloadPlan('ep02'),transport);
 expect(result).toEqual({status:'unavailable'});expect(transport).not.toHaveBeenCalled();
});
test('future transport publishes only fully verified files',async()=>{
 const plan={...radioDownloadPlan('ep02'),url:'https://media.example.test/ep02.m4a',mock:false,bytes:123456,sha256:'a'.repeat(64)};
 const transport=jest.fn(async()=>({uri:'file:///radio/ep02.m4a',bytes:plan.bytes,sha256:plan.sha256}));
 expect(await downloadEpisode(plan,transport)).toEqual({status:'ready',uri:'file:///radio/ep02.m4a'});
 expect(await downloadEpisode(plan,async()=>({uri:'file:///partial',bytes:1,sha256:'wrong'}))).toEqual({status:'failed'});
 expect(await downloadEpisode(plan,async()=>{throw Error('offline');})).toEqual({status:'failed'});
});


test('Haruka JSON adapter preserves sentence IDs and rejects broken links',()=>{
 const {convert}=require('../../scripts/import-radio-episodes.cjs');
 const script={id:'ep02',title:'朝',titleKo:'아침',level:'N3',words:[{word:'朝',reading:'あさ',meaning:'아침',firstSentence:1}],sentences:[{id:1,ja:'朝です。',audio:'ep02/001'}]};
 expect(convert(script)).toMatchObject({id:'ep02',title:'아침',sentences:script.sentences});
 expect(()=>convert({...script,sentences:[...script.sentences,...script.sentences]})).toThrow();
 expect(()=>convert({...script,words:[{...script.words[0],firstSentence:99}]})).toThrow();
 expect(()=>convert({...script,sentences:[{id:1,ja:'朝',audio:'../secret'}]})).toThrow();
});
