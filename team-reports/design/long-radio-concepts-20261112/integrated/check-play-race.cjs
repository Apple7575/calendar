const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const fn=html.split(/\r?\n/).find(s=>s.startsWith('async function playAudio('));
const deferred=[],error={textContent:''},states=[];
const audio={src:'clip1',paused:true,error:null,play(){this.paused=false;return new Promise((resolve,reject)=>deferred.push({resolve,reject}));}};
const context=vm.createContext({audio,playAttempt:0,$:()=>error,usable:()=>true,src:()=>audio.src,ep:()=>({}),seg:0,notify:()=>{},update:()=>states.push({paused:audio.paused,error:error.textContent})});
vm.runInContext(fn,context);
(async()=>{
 const older=vm.runInContext('playAudio()',context);audio.src='clip2';context.playAttempt++;const middle=vm.runInContext('playAudio()',context);audio.src='clip1';context.playAttempt++;const latest=vm.runInContext('playAudio()',context);
 deferred[2].resolve();await latest;deferred[1].reject(Object.assign(new Error('interrupted by pause'),{name:'AbortError'}));await middle;deferred[0].reject(Object.assign(new Error('old source failed'),{name:'NotSupportedError'}));await older;assert.equal(error.textContent,'');assert.equal(audio.paused,false);
 const failure=vm.runInContext('playAudio()',context);deferred[3].reject(Object.assign(new Error('latest blocked'),{name:'NotAllowedError'}));await failure;assert.notEqual(error.textContent,'');
 const retry=vm.runInContext('playAudio()',context);deferred[4].resolve();await retry;assert.equal(error.textContent,'');
 const intentionalPause=vm.runInContext('playAudio()',context);audio.paused=true;deferred[5].reject(Object.assign(new Error('shadow entry pause'),{name:'AbortError'}));await intentionalPause;assert.equal(error.textContent,'');assert.equal(states.at(-1).paused,true);
 const result={checks:4,passed:4,scenarios:['rapid skip stale AbortError and old-source failure ignored','current real failure retained','current successful retry clears error','intentional pause remains paused without failure'],browserRun:false};fs.writeFileSync(path.join(__dirname,'play-race-result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
})().catch(e=>{console.error(e);process.exitCode=1;});
