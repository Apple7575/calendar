// 11/16 말하기 답 가이드·질문 범위·요미가나·주제 설정: 공유 모듈(서버·앱 같이 씀)의 순수 함수와 말하기 설정 저장.
import {clipScope,finishGuidedFeedback,finishGuidedModel,GENERIC_GUIDES,guideKeyForTopic,guidedFeedbackProperties,guidedModelSchema,PROJECTS_MAX,resolveGuide,SCOPE_MAX,scopeForPrompt,scopeProblem,SPEAKING_GUIDES,TOPIC_GUIDE,TOPIC_SCOPES,topicGuide,validPartLabels,validProjects,validStructureCheck} from '../../supabase/functions/_shared/speakingGuides';
import {cleanRuby,parseRubyMarkup,rubyFor,rubyShown,rubyStyle,rubyText} from '../../supabase/functions/_shared/speakingRuby';
import {emptyArchive,parseArchive,setModelAnswer,setQuestionRuby,upsertAttempt,questionKey,type SpeakingArchive} from '../lib/speakingArchive';
import {furiganaLevel,recentTopicQuestions,scopeRequest,scopeSummary,setFuriganaLevel,setStructureChips,setTopicLanguage,setTopicProjects,setTopicScope,showsStructureChips,topicLanguage,topicProjects,topicScopeSetting} from '../lib/speakingSettings';
import {SPEAKING_TOPICS,speakingCharWeight,speakingTopic,topicVariantId} from '../lib/speakingTopics';

const roundTrip=(a:SpeakingArchive)=>parseArchive(JSON.stringify(a)).archive;

describe('topic guides (spec section 6, verbatim labels)',()=>{
 test('each built-in topic maps to its guide; others are generic',()=>{
  expect(guideKeyForTopic('executive-interview')).toBe('exec');
  expect(guideKeyForTopic('personality-interview')).toBe('exec');
  expect(guideKeyForTopic('tech-interview')).toBe('tech');
  expect(guideKeyForTopic('english-interview')).toBe('en');
  expect(guideKeyForTopic('japanese')).toBe('ja');
  expect(guideKeyForTopic('electrical-engineer')).toBe('elec');
  expect(guideKeyForTopic('life')).toBe('life');
  expect(guideKeyForTopic('my-project')).toBe('project');
  expect(guideKeyForTopic('today-story')).toBe('day');
  expect(guideKeyForTopic('today-story@ja-JP')).toBe('day');
  expect(guideKeyForTopic('one-minute')).toBe('pitch');
  for(const id of ['other','pack-ko-abc','pack-en-x',undefined,'gone'])expect(guideKeyForTopic(id)).toBe('generic');
 });
 test('part labels are the approved ones, in order',()=>{
  expect(SPEAKING_GUIDES.exec.parts).toEqual(['결론 한 문장','경험 하나: 상황·과제','내가 한 일','결과(숫자)','배운 점 · 직무 연결']);
  expect(SPEAKING_GUIDES.tech.parts).toEqual(['한 줄 정의','왜 필요한지 · 원리','장단점 · 트레이드오프','내가 쓴 경험 / 고르는 기준']);
  expect(SPEAKING_GUIDES.en.parts).toEqual(['Answer first','STAR in first person','Result in numbers','Why it matters for this role']);
  expect(SPEAKING_GUIDES.ja.parts).toEqual(['답 한 문장','이유 하나','짧은 예','마무리']);
  expect(SPEAKING_GUIDES.elec.parts).toEqual(['정의','원리 · 공식(기호 뜻)','기준 · 수치 · 단위','현장 예']);
  expect(SPEAKING_GUIDES.life.parts).toEqual(['내 생각 한 문장','이유','내 경험이나 예','다른 관점 하나','지금 내 결론']);
  expect(SPEAKING_GUIDES.prep.parts).toEqual(['결론','이유','예','다시 결론']);
  expect(SPEAKING_GUIDES.project.parts).toEqual(['한 줄 요약','문제','내 해결','결과(숫자)','배운 점']);
  expect(SPEAKING_GUIDES.day.parts).toEqual(['무슨 일','그때 내 마음','왜 기억에 남는지','내일은']);
  expect(SPEAKING_GUIDES.pitch.parts).toEqual(['결론','이유 1','이유 2','예','다시 결론']);
  expect(SPEAKING_GUIDES.project.looks).toEqual(['기술 선택 이유를 말하는지','내가 직접 한 부분이 분명한지','결과가 숫자나 사용자 변화로 보이는지','1분~2분']);
  expect(SPEAKING_GUIDES.day.looks).toEqual(['일어난 순서가 분명한지','느낌을 구체적인 말로 했는지','1분 안팎']);
  expect(SPEAKING_GUIDES.pitch.looks).toEqual(['첫 문장에 결론','이유가 두 개로 나뉘는지','1분(약 300자) 안에 끝나는지']);
  expect(SPEAKING_GUIDES.exec.sheet).toContain('길이 1분~1분 30초(약 350~450자).');
 });
 test('every guide has looks, a length, short chips and the model tab title (예시 답 for life and today)',()=>{
  for(const g of Object.values(SPEAKING_GUIDES)){
   expect(g.looks.length).toBeGreaterThan(0);expect(g.length).toBeTruthy();expect(g.short.length).toBeGreaterThan(0);
   expect(new Set(g.parts).size).toBe(g.parts.length);
  }
  expect(Object.values(SPEAKING_GUIDES).filter(g=>g.modelTitle==='예시 답').map(g=>g.key).sort()).toEqual(['day','life']);
  expect(topicGuide('life').modelTitle).toBe('예시 답');expect(topicGuide('tech-interview').modelTitle).toBe('모범답안');
 });
 test('every guided topic exists and every AI topic has a guide or is generic',()=>{
  const ids=SPEAKING_TOPICS.map(t=>t.id);
  for(const id of Object.keys(TOPIC_GUIDE))expect(ids).toContain(id);
  for(const id of Object.keys(TOPIC_SCOPES))expect(ids).toContain(id);
 });
 test('generic topics: the server chooses among exec/tech/prep unless a valid hint fixes it; the app shows PREP until told',()=>{
  expect(resolveGuide('other')).toEqual({choose:GENERIC_GUIDES});
  expect(resolveGuide('pack-ko-a','tech')).toEqual({fixed:'tech'});
  expect(resolveGuide('pack-ko-a','life')).toEqual({choose:GENERIC_GUIDES});
  expect(resolveGuide('tech-interview','exec')).toEqual({fixed:'tech'});
  expect(topicGuide('other').key).toBe('prep');expect(topicGuide('other','exec').key).toBe('exec');
 });
});

describe('model parts and structure check validators',()=>{
 test('labels must come from the guide, in its order, at least two, no repeats',()=>{
  expect(validPartLabels(['결론 한 문장','내가 한 일','결과(숫자)'],'exec')).toBe(true);
  expect(validPartLabels(['내가 한 일','결론 한 문장'],'exec')).toBe(false);
  expect(validPartLabels(['결론 한 문장','결론 한 문장'],'exec')).toBe(false);
  expect(validPartLabels(['결론 한 문장'],'exec')).toBe(false);
  expect(validPartLabels(['결론 한 문장','한 줄 정의'],'exec')).toBe(false);
 });
 test('finishGuidedModel joins parts into model, keeps parts only when the labels are right',()=>{
  const r=resolveGuide('tech-interview');
  const out={parts:[{label:'한 줄 정의',text:' 정의. '},{label:'왜 필요한지 · 원리',text:'원리.'}]};
  expect(finishGuidedModel(out,r)).toEqual({model:'정의.\n\n원리.',guideKey:'tech',parts:[{label:'한 줄 정의',text:'정의.'},{label:'왜 필요한지 · 원리',text:'원리.'}]});
  expect(finishGuidedModel({parts:[{label:'x',text:'a'},{label:'y',text:'b'}]},r)).toEqual({model:'a\n\nb',guideKey:'tech'});
  expect(finishGuidedModel({parts:[]},r)).toBeNull();
  expect(finishGuidedModel({parts:[{label:'한 줄 정의',text:'가'.repeat(801)}]},r)).toBeNull();
  expect(finishGuidedModel({parts:[{label:'한 줄 정의',text:'가'.repeat(800)},{label:'왜 필요한지 · 원리',text:'가'.repeat(700)}]},r)).toBeNull(); // over 1500 joined
  const g=resolveGuide('other');
  expect(finishGuidedModel({guideKey:'prep',parts:[{label:'결론',text:'a'},{label:'이유',text:'b'}]},g)?.parts).toHaveLength(2);
  expect(finishGuidedModel({guideKey:'life',parts:[{label:'결론',text:'a'},{label:'이유',text:'b'}]},g)).toEqual({model:'a\n\nb'});
 });
 test('schemas: label enum from the guide; generic adds guideKey; ja adds modelKo; ruby adds ruby per part',()=>{
  const s:any=guidedModelSchema(resolveGuide('executive-interview'),'ko-KR');
  expect(s.required).toEqual(['parts']);expect(s.properties.parts.items.properties.label.enum).toEqual(SPEAKING_GUIDES.exec.parts);
  const g:any=guidedModelSchema(resolveGuide('other'),'ja-JP',true);
  expect(g.required).toEqual(['guideKey','parts','modelKo']);expect(g.properties.parts.items.required).toEqual(['label','text','ruby']);
  const f:any=guidedFeedbackProperties(resolveGuide('japanese'),true);
  expect(Object.keys(f)).toEqual(['structureCheck','interviewerAsk','improvedRuby','answerRuby']);
  expect(f.structureCheck.items.properties.state.enum).toEqual(['yes','partial','no']);
 });
 test('structureCheck: one per guide part, in order, known states; a bad one is dropped alone',()=>{
  const ok=SPEAKING_GUIDES.ja.parts.map(label=>({label,state:'yes'}));
  expect(validStructureCheck(ok,'ja')).toBe(true);
  expect(validStructureCheck(ok.slice(1),'ja')).toBe(false);
  expect(validStructureCheck([...ok].reverse(),'ja')).toBe(false);
  expect(validStructureCheck(ok.map(x=>({...x,state:'maybe'})),'ja')).toBe(false);
  expect(finishGuidedFeedback({structureCheck:ok,interviewerAsk:' 왜요? '},resolveGuide('japanese'))).toEqual({guideKey:'ja',structureCheck:ok,interviewerAsk:'왜요?'});
  expect(finishGuidedFeedback({structureCheck:[],interviewerAsk:'가'.repeat(151)},resolveGuide('japanese'))).toEqual({guideKey:'ja'});
 });
});

describe('question scope (spec section 7)',()=>{
 test('chip lists per topic; fixed-question topics and packs have none',()=>{
  expect(TOPIC_SCOPES['tech-interview']).toEqual({chips:['자료구조·알고리즘','운영체제','네트워크','데이터베이스','웹·HTTP','프론트엔드','백엔드·설계','보안','테스트·협업'],levels:true});
  expect(TOPIC_SCOPES['english-interview']).toEqual({chips:['인성','기술','지원 동기','상황 대처'],levels:true});
  expect(TOPIC_SCOPES['electrical-engineer'].chips).toEqual(['시공·배선','설비 계산','접지·보호','수변전','조명·동력','감리·검사']);
  expect(TOPIC_SCOPES.japanese.chips).toEqual(['일상','여행','일·회사','취미','내 의견 말하기']);
  expect(TOPIC_SCOPES.life.chips).toEqual(['사랑','행복','성숙함','일과 의미','관계']);
  expect(TOPIC_SCOPES['personality-interview'].chips).toEqual(['협업·갈등','실패·극복','성장·학습','가치관','지원 동기','스트레스·압박']);
  expect(TOPIC_SCOPES['my-project'].chips).toEqual(['구조 설명','기술 선택 이유','트러블슈팅','성과·숫자','협업','다시 만든다면']);
  expect(TOPIC_SCOPES['today-story'].chips).toEqual(['일','공부','사람','몸·마음','작은 기쁨','미룬 일']);
  expect(TOPIC_SCOPES['one-minute'].chips).toEqual(['일·커리어','기술·AI','사회','생활','교육']);
  expect(TOPIC_SCOPES.other).toEqual({chips:[]});
  expect(TOPIC_SCOPES['executive-interview']).toBeUndefined();
 });
 test('server limits: chips from the list, level only where offered, include/exclude ≤80, avoid ≤20 × ≤200',()=>{
  expect(scopeProblem('tech-interview',undefined)).toBeNull();
  expect(scopeProblem('tech-interview',{chips:['네트워크','보안'],level:'시니어',include:'가'.repeat(80),exclude:'나'.repeat(80),avoid:Array(20).fill('다'.repeat(200))})).toBeNull();
  expect(scopeProblem('tech-interview',{chips:['사랑']})).toBe('chips');
  expect(scopeProblem('tech-interview',{chips:['보안','보안']})).toBe('chips');
  expect(scopeProblem('japanese',{level:'신입'})).toBe('level');
  expect(scopeProblem('tech-interview',{level:'중간'})).toBe('level');
  expect(scopeProblem('tech-interview',{include:'가'.repeat(81)})).toBe('text');
  expect(scopeProblem('tech-interview',{exclude:'가'.repeat(81)})).toBe('text');
  expect(scopeProblem('tech-interview',{avoid:Array(21).fill('q')})).toBe('avoid');
  expect(scopeProblem('tech-interview',{avoid:['가'.repeat(201)]})).toBe('avoid');
  expect(scopeProblem('tech-interview',{avoid:['']})).toBe('avoid');
  expect(scopeProblem('other',{include:'React'})).toBeNull();
  expect(scopeProblem('other',{chips:['보안']})).toBe('chips');
  expect(scopeProblem('pack-ko-a',{include:'x'})).toBe('text');
  expect(scopeProblem('pack-ko-a',{avoid:['x']})).toBeNull();
  expect(scopeProblem('today-story@en-US',{chips:['일']})).toBeNull();
  expect(scopeProblem('tech-interview','네트워크')).toBe('scope');
 });
 test('prompt form drops empty parts; clipScope fits a scope into the limits for sending',()=>{
  expect(scopeForPrompt({chips:[],include:'  '})).toBeUndefined();
  expect(scopeForPrompt({chips:['보안'],level:'신입',include:' JWT '})).toEqual({areas:['보안'],level:'신입',include:'JWT'});
  const c=clipScope('japanese',{chips:['일상','네트워크','일상'],level:'시니어',include:'가'.repeat(100),avoid:[...Array(25).fill('q'),'']})!;
  expect(c.chips).toEqual(['일상']);expect(c.level).toBeUndefined();expect(c.include).toHaveLength(SCOPE_MAX.include);expect(c.avoid).toHaveLength(20);
  expect(scopeProblem('japanese',c)).toBeNull();
  expect(clipScope('pack-ko-a',{include:'x'})).toBeUndefined();
 });
 test('my-project notes: 1 to 3, each up to 120 characters',()=>{
  expect(validProjects(['루틴 앱 · React Native + Supabase · 혼자 개발'])).toBe(true);
  expect(validProjects(['a','b','c'])).toBe(true);
  expect(validProjects([])).toBe(false);
  expect(validProjects(['a','b','c','d'])).toBe(false);
  expect(validProjects(['가'.repeat(PROJECTS_MAX.chars+1)])).toBe(false);
  expect(validProjects(['  '])).toBe(false);
  expect(validProjects('a')).toBe(false);
 });
});

describe('furigana (ruby)',()=>{
 const text='休みの日は、だいたい家で料理します。';
 const markup='{休|やす}みの{日|ひ}は、だいたい{家|いえ}で{!料理|りょうり|요리}します。';
 test('markup becomes segments whose text joins back to the original exactly',()=>{
  const segs=parseRubyMarkup(markup)!;
  expect(rubyText(segs)).toBe(text);
  expect(segs[0]).toEqual({t:'休',r:'やす',lv:'e'});
  expect(segs.find(s=>s.t==='料理')).toEqual({t:'料理',r:'りょうり',lv:'h',m:'요리'});
  expect(segs[1]).toEqual({t:'みの'});
  expect(rubyFor(markup,text)).toEqual(segs);
 });
 test('any difference from the original drops the ruby only',()=>{
  expect(rubyFor(markup,text.replace('。',''))).toBeUndefined();
  expect(rubyFor(markup.replace('だいたい','たいてい'),text)).toBeUndefined();
  expect(rubyFor(undefined,text)).toBeUndefined();
 });
 test('broken markup is refused: unclosed, nested, stray brace, kana base, kanji reading, long meaning',()=>{
  for(const bad of ['{休|やす','休|やす}','{{休|やす}}','{やす|やす}','{休|休}','{休}','{休|やす|}','{休|やす|'+'뜻'.repeat(25)+'}','{休|やす|a|b}','}'])expect(parseRubyMarkup(bad)).toBeNull();
  expect(parseRubyMarkup('ひらがなだけ。')).toEqual([{t:'ひらがなだけ。'}]);
  expect(parseRubyMarkup('{会議|カイギ}')).toEqual([{t:'会議',r:'カイギ',lv:'e'}]);
 });
 test('cleanRuby re-checks stored or received segments; rubyShown follows the level',()=>{
  const segs=parseRubyMarkup(markup)!;
  expect(cleanRuby(JSON.parse(JSON.stringify(segs)),text)).toEqual(segs);
  expect(cleanRuby(segs,text+'!')).toBeUndefined();
  expect(cleanRuby([{t:'休',r:'yasu',lv:'e'}])).toBeUndefined();
  expect(cleanRuby([{t:'休',r:'やす',lv:'x'}])).toBeUndefined();
  expect(cleanRuby([{t:''}])).toBeUndefined();
  expect(cleanRuby('x')).toBeUndefined();
  const easy=segs[0],hard=segs.find(s=>s.lv==='h')!,plain=segs[1];
  expect([rubyShown(easy,'off'),rubyShown(hard,'off')]).toEqual([false,false]);
  expect([rubyShown(easy,'hard'),rubyShown(hard,'hard'),rubyShown(plain,'hard')]).toEqual([false,true,false]);
  expect([rubyShown(easy,'all'),rubyShown(hard,'all'),rubyShown(plain,'all')]).toEqual([true,true,false]);
 });
 test('the prompt line names the fields and the exact-copy rule',()=>{
  const s=rubyStyle([['questionRuby','question']]);
  expect(s).toContain('questionRuby is exactly the text of question');
  expect(s).toMatch(/JLPT N4/);expect(s).toMatch(/Never change, add or drop any character/);
 });
});

describe('new topics',()=>{
 test('four AI topics in the asked order: 인성 면접 after 임원 면접, the rest before 기타',()=>{
  const ids=SPEAKING_TOPICS.map(t=>t.id);
  expect(ids.indexOf('personality-interview')).toBe(ids.indexOf('executive-interview')+1);
  expect(ids.slice(-4)).toEqual(['my-project','today-story','one-minute','other']);
  expect(speakingTopic('personality-interview')).toMatchObject({title:'인성 면접',caption:'AI가 질문해요'});
  expect(speakingTopic('my-project')).toMatchObject({title:'내 프로젝트 설명',caption:'프로젝트로 꼬리 질문'});
  expect(speakingTopic('today-story')).toMatchObject({title:'오늘 있었던 일',caption:'하루를 말로 정리',coach:'reflect',languages:['ko-KR','ja-JP','en-US']});
  expect(speakingTopic('one-minute')).toMatchObject({title:'1분 발표',caption:'결론부터 1분'});
  for(const id of ['personality-interview','my-project','today-story','one-minute']){const t=speakingTopic(id)!;expect(t.aiBrief!.length).toBeLessThanOrEqual(600);expect(t.questions).toBeUndefined();expect(t.askTopic).toBeUndefined()}
 });
 test('today-story in another language: its own record id, language, weight and brief; the default language keeps the plain id',()=>{
  expect(topicVariantId('today-story','ko-KR')).toBe('today-story');
  expect(topicVariantId('today-story','ja-JP')).toBe('today-story@ja-JP');
  expect(topicVariantId('tech-interview','ja-JP')).toBe('tech-interview');
  const ja=speakingTopic('today-story@ja-JP')!,en=speakingTopic('today-story@en-US')!;
  expect(ja).toMatchObject({id:'today-story@ja-JP',title:'오늘 있었던 일',language:'ja-JP'});
  expect(ja.aiBrief).toMatch(/Japanese/);expect(ja.aiBrief).not.toMatch(/polite Korean/);
  expect(en.aiBrief).toMatch(/English/);
  expect(speakingCharWeight('today-story@ja-JP')).toBe(2);
  expect(speakingCharWeight('today-story@en-US')).toBe(.5);
  expect(speakingCharWeight('today-story')).toBe(1);
  expect(speakingTopic('today-story@ko-KR')).toBeUndefined();
  expect(speakingTopic('tech-interview@ja-JP')).toBeUndefined();
 });
});

describe('speaking settings (archive.json settings)',()=>{
 test('defaults: furigana hard, structure chips on, no scope, no projects, today-story in Korean',()=>{
  const a=emptyArchive();
  expect(furiganaLevel(a)).toBe('hard');expect(showsStructureChips(a)).toBe(true);
  expect(topicScopeSetting(a,'tech-interview')).toEqual({});expect(topicProjects(a)).toEqual([]);
  expect(topicLanguage(a,'today-story')).toBe('ko-KR');expect(topicLanguage(a,'english-interview')).toBe('en-US');
  expect(scopeRequest(a,'tech-interview')).toBeUndefined();expect(scopeSummary(a,'tech-interview')).toBe('');
 });
 test('an old archive.json (no new settings) loads with the defaults',()=>{
  const a=parseArchive(JSON.stringify({version:1,attempts:[],questions:{},settings:{record:false}})).archive;
  expect(a.settings).toEqual({record:false});expect(furiganaLevel(a)).toBe('hard');expect(showsStructureChips(a)).toBe(true);
 });
 test('furigana level and chip toggle persist; defaults are stored as nothing',()=>{
  let a=setStructureChips(setFuriganaLevel(emptyArchive(),'all'),false);
  a=roundTrip(a);expect(furiganaLevel(a)).toBe('all');expect(showsStructureChips(a)).toBe(false);
  a=roundTrip(setFuriganaLevel(a,'off'));expect(furiganaLevel(a)).toBe('off');
  a=setStructureChips(setFuriganaLevel(a,'hard'),true);expect(a.settings).toEqual({record:true});
  expect(roundTrip({...emptyArchive(),settings:{record:true,furigana:'weird' as any,structureChips:true as any}}).settings).toEqual({record:true});
 });
 test('scope per topic persists, cleaned against the topic chips; include goes to recent (5)',()=>{
  let a=setTopicScope(emptyArchive(),'tech-interview',{chips:['네트워크','데이터베이스','사랑'],level:'경력 3년',include:'Redis 캐시',avoidRepeats:false});
  for(const inc of ['a','b','c','d','e'])a=setTopicScope(a,'tech-interview',{...topicScopeSetting(a,'tech-interview'),include:inc});
  a=roundTrip(a);
  const s=topicScopeSetting(a,'tech-interview');
  expect(s).toMatchObject({chips:['네트워크','데이터베이스'],level:'경력 3년',include:'e',avoidRepeats:false});
  expect(s.recentIncludes).toEqual(['e','d','c','b','a']);
  expect(scopeSummary(a,'tech-interview')).toBe('네트워크 · 데이터베이스 · e · 경력 3년');
  expect(scopeRequest(a,'tech-interview')).toEqual({chips:['네트워크','데이터베이스'],level:'경력 3년',include:'e'});
  expect(topicScopeSetting(a,'japanese')).toEqual({});
  const j=roundTrip(setTopicScope(emptyArchive(),'japanese',{chips:['여행'],level:'시니어'}));
  expect(topicScopeSetting(j,'japanese')).toEqual({chips:['여행']});
  expect(roundTrip(setTopicScope(a,'tech-interview',{})).settings.topics?.['tech-interview']?.scope).toEqual({recentIncludes:['e','d','c','b','a']});
 });
 test('겹치지 않게 (on by default) sends the last 20 distinct questions of that topic, newest first, language variants included',()=>{
  let a=emptyArchive();
  for(let i=0;i<25;i++)a=upsertAttempt(a,{id:'a'+i,at:new Date(Date.UTC(2026,10,1,0,i)).toISOString(),day:'2026-11-01',topicId:i%2?'today-story@ja-JP':'today-story',topicTitle:'오늘 있었던 일',question:'질문 '+(i%22),answer:'답',answerChars:1,seconds:1});
  a=upsertAttempt(a,{id:'x',at:'2026-11-02T00:00:00.000Z',day:'2026-11-02',topicId:'life',topicTitle:'삶과 생각',question:'다른 주제',answer:'답',answerChars:1,seconds:1});
  const r=recentTopicQuestions(a,'today-story');
  expect(r).toHaveLength(20);expect(r[0]).toBe('질문 2');expect(new Set(r).size).toBe(20);expect(r).not.toContain('다른 주제');
  expect(scopeRequest(a,'today-story')?.avoid).toEqual(r);
  expect(scopeRequest(setTopicScope(a,'today-story',{avoidRepeats:false}),'today-story')).toBeUndefined();
 });
 test('my-project notes: trimmed, empty dropped, at most 3 × 120, persisted; clearing removes them',()=>{
  let a=setTopicProjects(emptyArchive(),'my-project',[' 루틴 앱 · React Native + Supabase · 혼자 개발 ','','b','c','d']);
  a=roundTrip(a);
  expect(topicProjects(a)).toEqual(['루틴 앱 · React Native + Supabase · 혼자 개발','b','c']);
  expect(topicProjects(roundTrip(setTopicProjects(a,'my-project',['가'.repeat(200)])))).toEqual(['가'.repeat(120)]);
  expect(setTopicProjects(a,'my-project',['  ']).settings.topics).toBeUndefined();
 });
 test('today-story language persists; a language the topic does not offer is ignored',()=>{
  let a=roundTrip(setTopicLanguage(emptyArchive(),'today-story','ja-JP'));
  expect(topicLanguage(a,'today-story')).toBe('ja-JP');expect(topicLanguage(a,'today-story@ja-JP')).toBe('ja-JP');
  expect(setTopicLanguage(a,'tech-interview','ja-JP')).toBe(a);
  a=setTopicLanguage(a,'today-story','ko-KR');expect(a.settings.topics).toBeUndefined();
  expect(topicLanguage(roundTrip({...emptyArchive(),settings:{record:true,topics:{'today-story':{language:'fr-FR' as any}}}}),'today-story')).toBe('ko-KR');
 });
});

describe('new result fields stored with attempts and questions',()=>{
 const text='休みの日は家で料理します。',segs=parseRubyMarkup('{休|やす}みの{日|ひ}は{家|いえ}で{!料理|りょうり|요리}します。')!;
 const base={id:'a1',at:'2026-11-16T00:00:00.000Z',day:'2026-11-16',topicId:'japanese',topicTitle:'일본어 말하기',question:text,answer:text,answerChars:10,seconds:30,improved:text};
 test('good fields survive a reload, bad ones are dropped alone, old records load as before',()=>{
  const check=SPEAKING_GUIDES.ja.parts.map(label=>({label,state:'partial' as const}));
  let a=upsertAttempt(emptyArchive(),{...base,structureCheck:check,interviewerAsk:'왜요?',answerRuby:segs,improvedRuby:segs,questionRuby:segs});
  let t=roundTrip(a).attempts[0];
  expect(t).toMatchObject({structureCheck:check,interviewerAsk:'왜요?',answerRuby:segs,improvedRuby:segs,questionRuby:segs});
  a=upsertAttempt(emptyArchive(),{...base,answer:'다른 답',structureCheck:check.slice(1),answerRuby:segs} as any);
  t=roundTrip(a).attempts[0];
  expect(t.answerRuby).toBeUndefined();expect(t.structureCheck).toBeUndefined();expect(t.improvedRuby).toBeUndefined();expect(t.answer).toBe('다른 답');
  const old=parseArchive(JSON.stringify({version:1,attempts:[{id:'o',at:'x',day:'2026-11-01',topicId:'english-interview',topicTitle:'영어 면접 꼬리 질문',question:'How did you measure the 40%?',answer:'I timed it.',answerChars:9,seconds:20}],questions:{},settings:{record:true}})).archive;
  expect(old.attempts[0]).toEqual({id:'o',at:'x',day:'2026-11-01',topicId:'english-interview',topicTitle:'영어 면접 꼬리 질문',question:'How did you measure the 40%?',answer:'I timed it.',answerChars:9,seconds:20});
 });
 test('generic topics keep structureCheck only with the guideKey it was made for',()=>{
  const check=SPEAKING_GUIDES.tech.parts.map(label=>({label,state:'yes' as const}));
  const mk=(extra:object)=>roundTrip(upsertAttempt(emptyArchive(),{...base,topicId:'other',...extra} as any)).attempts[0];
  expect(mk({guideKey:'tech',structureCheck:check}).structureCheck).toEqual(check);
  expect(mk({structureCheck:check}).structureCheck).toBeUndefined();
 });
 test('model answer with parts, guideKey and ruby; question ruby must match the question',()=>{
  let a=upsertAttempt(emptyArchive(),base);const key=questionKey('japanese',text);
  const parts=[{label:'답 한 문장',text,ruby:segs},{label:'마무리',text:'以上です。'}];
  a=setModelAnswer(a,key,text+'\n\n以上です。',undefined,{parts,guideKey:'ja',modelRuby:[...segs,{t:'\n\n以上です。'}]});
  a=setQuestionRuby(a,key,segs);
  const q=roundTrip(a).questions[key];
  expect(q).toMatchObject({guideKey:'ja',parts,modelRuby:[...segs,{t:'\n\n以上です。'}],questionRuby:segs});
  const bad=setModelAnswer(upsertAttempt(emptyArchive(),base),key,'m',undefined,{parts:[{label:'마무리',text:'a'},{label:'답 한 문장',text:'b'}],guideKey:'ja',modelRuby:segs});
  expect(bad.questions[key]).toMatchObject({model:'m',guideKey:'ja'});expect(bad.questions[key].parts).toBeUndefined();expect(bad.questions[key].modelRuby).toBeUndefined();
  expect(setQuestionRuby(a,key,[{t:'x'}])).toBe(a);
 });
});
test('no guide label has a double quote: OpenAI strict schemas reject " in enum strings (11/18 영어 면접 400)',()=>{
 const all=[...Object.values(SPEAKING_GUIDES),...Object.values(GENERIC_GUIDES)] as any[];
 const labels=all.flatMap(g=>[...(g.parts??[]),...(g.short??[]),...Object.values(g.variants??{}).flatMap((v:any)=>[...(v.parts??[]),...(v.short??[])])]);
 expect(labels.length).toBeGreaterThan(10);
 for(const l of labels)expect(l).not.toContain('"');
 expect(JSON.stringify(guidedFeedbackProperties(resolveGuide('english-interview',undefined)))).not.toContain('\\"');
});
