const fs=require('fs'),path=require('path'),ts=require('typescript'),assert=require('assert/strict');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,f);
const model=require('../src/lib/routineModel.ts'),{validatePublishedDeck}=require('../src/lib/japaneseDeck.ts');
const n2=validatePublishedDeck(require('../assets/decks/n2-vocabulary.json')),questions=require('../assets/japanese-quiz/n2-100.json').questions,programs=require('../assets/radio/n2-programs.json').programs;
const now=new Date(),key='routine.v1.web-n2-demo',seed=model.mergePublishedDeck(model.emptyData(),n2,now);
const out=path.resolve(__dirname,'../../rey-out/n2-production/web');fs.mkdirSync(out,{recursive:true});
const {chromium}=require('C:/Users/SSAFY/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.route('**/*.supabase.co/**',r=>r.abort());
  await page.addInitScript(({key,seed})=>{localStorage.setItem(key,JSON.stringify(seed));localStorage.setItem('routine.studyAudio.auto.v1','false')},{key,seed});
  await page.goto('http://localhost:8351/?n2Demo=1',{waitUntil:'networkidle',timeout:180000});
  await page.screenshot({path:path.join(out,'01-start.png')});
  if(await page.getByRole('button',{name:'닫기',exact:true}).count())await page.getByRole('button',{name:'닫기',exact:true}).first().click();
  const hint=page.getByRole('button',{name:'알겠어요',exact:true});
  await hint.waitFor({timeout:5000}).catch(()=>{});if(await hint.isVisible())await hint.click();
  await page.getByRole('tab',{name:'학습',exact:true}).click();
  await page.getByRole('button',{name:/긴 라디오/}).click();
  await page.getByRole('button',{name:'이야기 고르기',exact:true}).click();
  for(const p of programs)await page.getByRole('button',{name:new RegExp(p.title)}).waitFor();
  await page.screenshot({path:path.join(out,'02-radio-list.png')});
  await page.getByRole('button',{name:new RegExp(programs[8].title)}).click();
  await page.getByRole('button',{name:/듣기 시작/}).click();
  await page.getByRole('button',{name:'일시정지',exact:true}).waitFor();
  await page.getByRole('button',{name:'일시정지',exact:true}).click();
  await page.getByText('구간 1 / 12',{exact:false}).waitFor();
  await page.screenshot({path:path.join(out,'03-n2-player.png')});
  await page.getByRole('button',{name:'그만 듣기',exact:true}).click();
  await page.getByRole('button',{name:'닫기',exact:true}).click();
  await page.getByRole('button',{name:'문장 문제 5개',exact:false}).click();
  await page.getByRole('button',{name:/N2 문제 풀기/}).waitFor();
  await page.screenshot({path:path.join(out,'04-quiz-level.png')});
  await page.getByRole('button',{name:/N2 문제 풀기/}).click();
  for(let i=0;i<5;i++){
   const text=await page.locator('body').innerText();
   const q=questions.find(q=>text.includes(q.sentence));assert(q,'N2 question rendered');
   await page.getByRole('button',{name:q.answer,exact:true}).click();
   await page.getByText(q.note,{exact:true}).waitFor();
   if(i===0)await page.screenshot({path:path.join(out,'05-quiz-answer.png')});
   await page.getByRole('button',{name:i===4?'끝내기':'다음',exact:true}).click();
  }
  const data=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
  assert.equal(data.japaneseQuizAnswers.length,5);assert(data.japaneseQuizAnswers.every(a=>a.id.startsWith('n2-q-')&&a.correct));
  const storedSeed=JSON.parse(JSON.stringify(seed));
  assert.deepEqual(data.words,storedSeed.words);assert.deepEqual(data.decks,storedSeed.decks);
  const result={radioTitlesSelectable:10,radioStartedAndPaused:true,n2QuestionsAnswered:5,explanationsVisible:true,existingWordsPreserved:true,pageErrors:errors};
  assert.equal(errors.length,0);fs.writeFileSync(path.join(out,'validation.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 }catch(e){await page.screenshot({path:path.join(out,'failure.png')});fs.writeFileSync(path.join(out,'failure.txt'),await page.locator('body').innerText());throw e;}
 finally{await browser.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
