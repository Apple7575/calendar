/** Offline characterization probes: PASS reproduces current gaps; it is NOT download security approval. */
import {downloadEpisode,radioDownloadPlan,type RadioDownloadPlan} from '../lib/longRadioDownload';

const plan=(patch:Partial<RadioDownloadPlan>={}):RadioDownloadPlan=>({...radioDownloadPlan('ep02'),mock:false,url:'https://media.example.test/ep02.m4a',bytes:123,sha256:'a'.repeat(64),...patch});
const echo=(p:RadioDownloadPlan,uri='file:///radio/ep02.m4a')=>jest.fn(async()=>({uri,bytes:p.bytes,sha256:p.sha256}));

test('default mock plans never reach transport, including path-like episode IDs',async()=>{
 for(const id of ['ep02','../../private','ep02?token=fake','https://other.invalid/x']){
  const transport=jest.fn();
  expect(await downloadEpisode(radioDownloadPlan(id),transport)).toEqual({status:'unavailable'});
  expect(transport).not.toHaveBeenCalled();
 }
});

test.each(['http://media.example.test/a','file:///private/a','content://media/a'])('non-HTTPS source is refused: %s',async url=>{
 const transport=jest.fn();expect(await downloadEpisode(plan({url}),transport)).toEqual({status:'failed'});expect(transport).not.toHaveBeenCalled();
});

test.each(['https://RADIO.INVALID/ep02/v1/audio.m4a','https://radio.invalid:443/ep02/v1/audio.m4a','https://radio.invalid?episode=ep02','https://fake@radio.invalid/ep02/v1/audio.m4a'])('GAP: equivalent fake host reaches transport when mock flag is false: %s',async url=>{
 expect(new URL(url).hostname.toLowerCase()).toBe('radio.invalid');
 const p=plan({url}),transport=echo(p);
 expect(await downloadEpisode(p,transport)).toEqual({status:'ready',uri:'file:///radio/ep02.m4a'});
 expect(transport).toHaveBeenCalledTimes(1);
});

test.each(['file:///outside/private.m4a','file:///radio/../private.m4a','file://other-host/private.m4a'])('GAP: ready accepts a file URI outside an owned directory: %s',async uri=>{
 const p=plan();expect(await downloadEpisode(p,echo(p,uri))).toEqual({status:'ready',uri});
});

test.each([Infinity,1.5])('GAP: non-finite or fractional byte count is accepted when echoed: %s',async bytes=>{
 const p=plan({bytes});expect((await downloadEpisode(p,echo(p))).status).toBe('ready');
});

test('importer rejects path/URL audio keys without file or network operations',()=>{
 const {convert}=require('../../scripts/import-radio-episodes.cjs');
 const script={id:'ep02',title:'Morning',titleKo:'Morning',level:'N3',words:[],sentences:[{id:1,ja:'Morning',audio:'ep02/001'}]};
 for(const audio of ['../private','ep02/../../private','https://other.invalid/a','file:///private','ep02\\001','ep02/%2e%2e/private'])expect(()=>convert({...script,sentences:[{...script.sentences[0],audio}]})).toThrow();
});
