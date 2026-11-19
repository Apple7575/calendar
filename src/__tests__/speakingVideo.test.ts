import {readFileSync} from 'fs';
import {join} from 'path';
import {DEFAULT_GEMINI_MODEL,geminiModel,NO_ACCESS,readVideoNotes,validVideoInput,VIDEO_NOTES_MAX,videoMicros,videoRequestBody,videoUrl} from '../../supabase/functions/_shared/speakingVideo';

const reply=(text:string,extra:any={})=>({candidates:[{content:{parts:[{text}]}}],...extra});

test('only an 11-character video id is accepted; the server builds the YouTube address itself',()=>{
 expect(validVideoInput({mode:'video',videoId:'abcdefghijk'})).toBe(true);
 expect(validVideoInput({mode:'video',videoId:'https://evil.example/x'})).toBe(false);
 expect(validVideoInput({mode:'video',videoId:'short'})).toBe(false);
 expect(validVideoInput({mode:'video',videoId:'abcdefghijk',language:'fr'})).toBe(false);
 expect(videoUrl('abcdefghijk')).toBe('https://www.youtube.com/watch?v=abcdefghijk');
 const body=videoRequestBody('abcdefghijk') as any;
 expect(body.contents[0].parts[0]).toEqual({file_data:{file_uri:'https://www.youtube.com/watch?v=abcdefghijk'}});
 expect(body.generationConfig.mediaResolution).toBe('MEDIA_RESOLUTION_LOW');
});

test('model comes from GEMINI_MODEL when it looks like a model name',()=>{
 expect(geminiModel(()=>undefined)).toBe(DEFAULT_GEMINI_MODEL);
 expect(geminiModel(()=>'gemini-2.5-flash')).toBe('gemini-2.5-flash');
 expect(geminiModel(()=>'../../x')).toBe(DEFAULT_GEMINI_MODEL);
});

test('notes: first line is the title, the rest the text; NO_ACCESS and empty replies fail; long notes are capped',()=>{
 const r=readVideoNotes(reply('카프카 입문\n파티션은 순서를 지키는 단위라고 설명해요. 컨슈머 그룹이 나눠 읽어요.'));
 expect(r).toEqual({ok:true,title:'카프카 입문',text:'파티션은 순서를 지키는 단위라고 설명해요. 컨슈머 그룹이 나눠 읽어요.'});
 expect(readVideoNotes(reply(NO_ACCESS))).toEqual({ok:false,reason:'no_access'});
 expect(readVideoNotes({})).toEqual({ok:false,reason:'empty'});
 const long=readVideoNotes(reply('제목\n'+'가'.repeat(9000)));
 expect(long.ok&&long.text.length).toBe(VIDEO_NOTES_MAX);
 // thought parts are skipped
 expect(readVideoNotes({candidates:[{content:{parts:[{text:'생각',thought:true},{text:'제목\n본문이 충분히 길어서 노트로 쓸 수 있어요.'}]}}]})).toMatchObject({ok:true,title:'제목'});
});

test('usage is metered from usageMetadata',()=>{
 expect(videoMicros({usageMetadata:{promptTokenCount:100000,candidatesTokenCount:1000,thoughtsTokenCount:1000}})).toEqual({tokensIn:100000,tokensOut:2000,micros:35000});
 expect(videoMicros(null)).toEqual({tokensIn:0,tokensOut:0,micros:0});
});

test('index.ts handles mode video before the schema check, with the Gemini key from the environment only',()=>{
 const src=readFileSync(join(__dirname,'../../supabase/functions/speaking-coach/index.ts'),'utf8');
 const at=src.indexOf("input?.mode==='video'"),schema=src.indexOf("hasOwnProperty.call(schemas,mode)");
 expect(at).toBeGreaterThan(0);expect(at).toBeLessThan(schema);
 expect(src).toContain("Deno.env.get('GEMINI_API_KEY')");
 expect(src).toContain("'x-goog-api-key':gkey");
 expect(src.slice(at,schema)).toContain('meterFor(user.id');
});
