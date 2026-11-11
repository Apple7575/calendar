const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {chromium}=require('C:/Users/SSAFY/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const url=process.argv[2]??'http://127.0.0.1:8339/?animals=1';
const output=path.resolve(__dirname,'../.expo/approved-friends-web');fs.mkdirSync(output,{recursive:true});
const manifest=require('../assets/animals/runtime/manifest.json');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,reducedMotion:'no-preference'});
 const blocked=[],errors=[],results=[];
 await context.route('**/*',route=>{const target=new URL(route.request().url());if(['127.0.0.1','localhost'].includes(target.hostname))return route.continue();blocked.push(target.origin);return route.abort();});
 await context.addInitScript(()=>{localStorage.setItem('routine.experience.v1',JSON.stringify({motion:true,sound:false,haptics:false}));});
 const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
 try{
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
  await page.getByTestId('animal-C01-A01').locator('svg').waitFor({timeout:180000});
  for(const character of manifest){
   await page.getByRole('button',{name:character.name+' 미리보기',exact:true}).click();
   const player=page.getByTestId('animal-'+character.id+'-A01');await player.locator('svg').waitFor();
   assert(await player.locator('path,ellipse,rect').count()>0);
   const actual=Object.entries(character.actions);
   for(const [action,clip]of actual)assert.equal(await page.getByRole('button',{name:action+' '+clip.name,exact:true}).count(),1);
   if(Number(character.id.slice(1))>=6){
    assert.equal(await page.getByRole('button',{name:/^A08 /}).count(),0);
    await player.screenshot({path:path.join(output,character.id+'-base.png')});
   }
   results.push({id:character.id,rendered:true,preparedActions:actual.map(([id])=>id)});
  }
  for(const id of ['C09','C15']){
   const character=manifest.find(c=>c.id===id);
   await page.getByRole('button',{name:character.name+' 미리보기',exact:true}).click();
   for(const action of ['A02','A23','A45']){
    await page.getByRole('button',{name:action+' '+character.actions[action].name,exact:true}).click();
    const player=page.getByTestId('animal-'+id+'-'+action);await player.locator('svg').waitFor();
    const first=await player.locator('svg').innerHTML();await page.waitForTimeout(200);
    assert.notEqual(await player.locator('svg').innerHTML(),first,'Approved motion must actually move');
    await player.screenshot({path:path.join(output,id+'-'+character.actions[action].slug+'.png')});
   }
  }
  await page.getByRole('button',{name:'코끼리 미리보기',exact:true}).click();
  await page.getByRole('button',{name:'이 친구를 앱에 적용',exact:true}).click();
  await page.waitForFunction(()=>localStorage.getItem('routine.animal.character.v1')==='C17');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.getByTestId('animal-C17-A01').locator('svg').waitFor();
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
  assert(!overflow);assert.deepEqual(errors,[]);
  await page.screenshot({path:path.join(output,'selected-elephant-390.png')});
  const result={url,environment:'Windows Chrome / actual app AnimalPreviewScreen / fresh browser / external requests blocked',characters:results,approvedMotionsActuallyMove:6,selectionPersistsAfterReload:'C17',overflow,errors,blockedExternalOrigins:[...new Set(blocked)],native_iphone_verified:false};
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
 }catch(error){await page.screenshot({path:path.join(output,'failure.png')}).catch(()=>{});console.error((await page.locator('body').innerText()).slice(-1200));throw error;}
 finally{await context.close();await browser.close();}
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
