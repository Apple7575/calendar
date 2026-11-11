const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {chromium}=require(process.env.ROUTINE_PLAYWRIGHT_MODULE||'C:/Users/SSAFY/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..'),output=path.join(root,'.expo/character-fit/web');
const manifest=require('../assets/animals/runtime/manifest.json'),fit=require('../assets/animals/runtime/display-fit.json');
(async()=>{
 fs.mkdirSync(output,{recursive:true});const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
  await context.route('**/*',route=>['127.0.0.1','localhost'].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
  await context.addInitScript(()=>{if(!localStorage.getItem('fit-seeded')){localStorage.setItem('routine.animal.character.v1','C02');localStorage.setItem('fit-seeded','true')}});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8343/?animals=1',{timeout:120000});
  await page.getByTestId('animal-C05-A01').locator('svg').waitFor({timeout:180000});
  assert.equal(await page.evaluate(()=>localStorage.getItem('routine.animal.character.v1')),'C02','legacy preference must not be rewritten by hydration');
  for(const character of manifest.slice(0,4))assert.equal(await page.getByRole('button',{name:character.name+' 미리보기',exact:true}).count(),0);
  const rendered=[];
  for(const character of manifest.slice(4)){
   await page.getByRole('button',{name:character.name+' 미리보기',exact:true}).click();
   const player=page.getByTestId('animal-'+character.id+'-A01');await player.locator('svg').waitFor();
   await player.screenshot({path:path.join(output,character.id+'-base.png')});
   rendered.push(character.id);
  }
  await page.screenshot({path:path.join(output,'selector-13-390.png')});
  await page.getByRole('button',{name:'이 친구를 앱에 적용',exact:true}).click();
  await page.waitForFunction(()=>localStorage.getItem('routine.animal.character.v1')==='C17');
  await page.reload();await page.getByTestId('animal-C17-A01').locator('svg').waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('routine.animal.character.v1')),'C17');
  await context.close();
  const gallery=await browser.newPage({viewport:{width:1000,height:1120}});
  const cards=manifest.slice(4).map(c=>{
   const src=fs.readFileSync(path.join(root,'assets/animals/runtime/display-posters',c.id+'.png')).toString('base64');
   return `<article><b>${c.id} ${c.name}</b><div class="art"><img src="data:image/png;base64,${src}"></div><small>height ${(fit.characters[c.id].idleBounds.height*fit.characters[c.id].scale).toFixed(2)} / baseline ${fit.referenceTarget.bottom}</small></article>`;
  }).join('');
  const html=`<!doctype html><meta charset="utf-8"><style>body{font:16px system-ui;background:#f8f5ee;margin:20px}h1{font-size:22px}main{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}article{padding:12px;background:white;border-radius:12px}.art{height:190px;background:linear-gradient(transparent 82.8%,#bccebd 82.8%,#bccebd 83.2%,transparent 83.2%)}img{width:190px;height:190px}small{font-size:10px}</style><h1>13 friends · measured fit · C05 unchanged reference</h1><main>${cards}</main>`;
  fs.writeFileSync(path.join(output,'fit-comparison.html'),html);await gallery.setContent(html);await gallery.screenshot({path:path.join(output,'fit-comparison.png'),fullPage:true});
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(output,'result.json'),JSON.stringify({rendered,retiredChoices:0,legacySavedIdUnchanged:'C02',newChoiceSavedAndReloaded:'C17',errors,native_iphone_verified:false},null,2));
  console.log('PASS: 13 actual app SVG renders; retired choices hidden; legacy C02 retained on disk / displayed C05; C17 save; normalized gallery');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
