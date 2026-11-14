import {RADIO_PODCAST_RATES,radioCollections,radioTranscriptMatches,shadowLines} from '../features/routine/radioPodcast';
import {longRadioPrograms} from '../lib/longRadio';

test('all ten N2 episodes and the original N3 remain in distinct browsable collections',()=>{
 const programs=longRadioPrograms(),collections=radioCollections(programs);
 expect(collections.find(c=>c.id==='n2')?.episodes).toHaveLength(10);
 expect(collections.find(c=>c.id==='original')?.episodes[0]).toBe(programs[0]);
 // 일본어 묶음(N2 → N3) 뒤에 영어 B2 · C1 · C2가 온다.
 const ja=programs.filter(p=>p.lang!=='en'),en=programs.filter(p=>p.lang==='en');
 expect(collections.flatMap(c=>c.episodes)).toEqual([...ja.slice(1),ja[0],...en]);
});
test('practice display sentences retain exact parent/offsets and do not invent sentence audio or Korean',()=>{
 const program=longRadioPrograms().find(p=>p.id==='n2-09')!,lines=shadowLines(program);
 // Every N2 paragraph now has one clip per sentence, so each transcript unit is already one practice sentence.
 expect(program.unit).toBe('문장');expect(lines).toHaveLength(program.sentences.length);
 for(const line of lines){expect(Array.from(program.sentences[line.parentIndex].ja).slice(line.start,line.end).join('')).toBe(line.text);expect(line).not.toHaveProperty('audio');expect(line.ko).toBeTruthy();expect(line.key).toMatch(/^n2-09\.p\d+\.s/);}
 expect(shadowLines(program)).toEqual(lines);
});
test('all reviewed N2 sentence meanings join by stable ID without changing legacy paragraph/audio data',()=>{
 const programs=longRadioPrograms().filter(p=>p.id.startsWith('n2-')),before=JSON.stringify(programs),lines=programs.flatMap(shadowLines);
 expect(lines).toHaveLength(375);expect(lines.every(line=>line.ko&&line.spanUnit==='unicode-code-point')).toBe(true);expect(JSON.stringify(programs)).toBe(before);
 const changed={...programs[0],sentences:programs[0].sentences.map((parent,index)=>index===0?{...parent,ja:'변경된 원문'}:parent)};
 expect(shadowLines(changed).every(line=>line.ko===undefined)).toBe(true);
});
test('five approved rates and an explicit text mismatch remain separate from scoring',()=>{
 expect(RADIO_PODCAST_RATES).toEqual([1,1.25,1.5,1.75,2]);
 expect(radioTranscriptMatches('皆さん、こんにちは。','皆さん こんにちは')).toBe(true);
 expect(radioTranscriptMatches('皆さん、こんにちは。','猫です')).toBe(false);
 expect(radioTranscriptMatches('皆さん、こんにちは。','')).toBe(false);
});
