// Local-only browser review. No app hooks, credentials or real backups.
const fs = require('fs');
const path = require('path');
const {chromium} = require('C:/Users/SSAFY/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const OUT = path.resolve(__dirname, '../design/gallery/build-59');
fs.mkdirSync(OUT, {recursive:true});
async function navigate(p, route, params) {
  await p.evaluate(({route,params}) => {
    let nav;
    for (const el of document.querySelectorAll('*')) {
      const key = Object.keys(el).find(k=>k.startsWith('__reactFiber$'));
      for(let f=key&&el[key]; f; f=f.return) {
        const n=f.memoizedProps?.navigation;
        if(n?.navigate && n?.getState) { nav=n; break; }
      }
      if(nav) break;
    }
    if(!nav) throw Error('navigation fiber missing');
    while(nav.getParent?.()) nav=nav.getParent();
    nav.navigate(route,params);
  }, {route,params});
  await p.waitForTimeout(1200);
  return p.evaluate(() => {
    for(const el of document.querySelectorAll('*')) {
      const key=Object.keys(el).find(k=>k.startsWith('__reactFiber$'));
      for(let f=key&&el[key];f;f=f.return){
        let nav=f.memoizedProps?.navigation;
        if(!nav?.getState)continue;
        while(nav.getParent?.())nav=nav.getParent();
        let s=nav.getState(),r=s.routes[s.index];
        while(r.state){s=r.state;r=s.routes[s.index??0]}
        return r.name;
      }
    }
    return null;
  });
}
async function launch(theme='routine', time='08:00', query='') {
 const b=await chromium.launch({channel:'chrome',headless:true});
 const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true,reducedMotion:'reduce'});
 await ctx.route('**/*',r=>/^https?:\/\/(localhost|127\.0\.0\.1):8097\//.test(r.request().url())?r.continue():r.abort());
 await ctx.addInitScript(t=>{localStorage.setItem('theme.id.v2',t);localStorage.setItem('strange.hint.v1','seen')},theme);
 const p=await ctx.newPage();
 await p.clock.install({time:new Date(`2026-11-11T${time}:00+09:00`)});
 await p.goto('http://localhost:8097/'+query,{waitUntil:'networkidle',timeout:600000});
 await p.waitForTimeout(3000);
 return {b,ctx,p};
}
async function probe() {
 const {b,p}=await launch();
 console.log((await p.locator('body').innerText()).slice(0,4000));
 await navigate(p,'GuidedRoutine',{slot:'morning'});
 console.log('GUIDED',await p.locator('body').innerText());
 await p.screenshot({path:OUT+'/probe.png'});await b.close();
}
module.exports={OUT,launch,navigate};
if(require.main===module)probe().catch(e=>{console.error(e);process.exitCode=1});
