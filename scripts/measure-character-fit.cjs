// Offline SVG raster bounds; no artist source edits and no native performance claims.
const fs=require('fs'),path=require('path'),http=require('http'),crypto=require('crypto');
const {chromium}=require(process.env.ROUTINE_PLAYWRIGHT_MODULE||'C:/Users/SSAFY/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'../assets/animals/runtime'),out=path.resolve(__dirname,'../.expo/character-fit');
const manifest=require('../assets/animals/runtime/manifest.json'),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const posters=process.argv.includes('--posters');
const html=`<!doctype html><body style="margin:0"><div id="player" style="width:512px;height:512px"></div><script src="/lottie.js"></script><script>
window.measure=async(data,frames)=>{
 const host=document.getElementById('player');host.innerHTML='';
 const anim=lottie.loadAnimation({container:host,renderer:'svg',autoplay:false,loop:false,animationData:data});
 await new Promise((resolve,reject)=>{anim.addEventListener('DOMLoaded',resolve);anim.addEventListener('data_failed',reject)});
 const bounds=[];
 for(const frame of frames){
  anim.goToAndStop(frame,true);
  const svg=host.querySelector('svg'),image=new Image();
  image.src='data:image/svg+xml;base64,'+btoa(unescape(encodeURIComponent(new XMLSerializer().serializeToString(svg))));await image.decode();
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,512,512);
  const pixels=ctx.getImageData(0,0,512,512).data;let left=512,top=512,right=-1,bottom=-1;
  for(let y=0;y<512;y++)for(let x=0;x<512;x++)if(pixels[(y*512+x)*4+3]>10){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)}
  bounds.push({frame,left,top,right:right+1,bottom:bottom+1,width:right-left+1,height:bottom-top+1});
 }
 window.lastSVG=host.querySelector('svg').outerHTML;anim.destroy();return bounds;
};</script>`;
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const server=http.createServer((request,response)=>{response.setHeader('Content-Type',request.url==='/lottie.js'?'text/javascript':'text/html');response.end(request.url==='/lottie.js'?fs.readFileSync(require.resolve('lottie-web/build/player/lottie.min.js')):html)});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port);
  const records=[];
  for(const character of manifest.filter(c=>Number(c.id.slice(1))>=5)){
   for(const [action,clip]of Object.entries(character.actions)){
    if(posters&&action!=='A01')continue;
    if(character.id==='C05'&&action!=='A01')continue;
    const bytes=fs.readFileSync(path.join(root,clip.json)),data=JSON.parse(bytes);
    const frames=action==='A01'?[clip.poster_frame]:Array.from({length:clip.frames},(_,n)=>n);
    const bounds=await page.evaluate(({data,frames})=>window.measure(data,frames),{data,frames});
    records.push({character:character.id,action,file:clip.json,sha256:sha(bytes),bounds});
    if(posters){
     const fit=require('../assets/animals/runtime/display-fit.json').characters[character.id];
     const png=await page.evaluate(async fit=>{const image=new Image();image.src='data:image/svg+xml;base64,'+btoa(unescape(encodeURIComponent(window.lastSVG)));await image.decode();const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const ctx=canvas.getContext('2d');ctx.translate(256+fit.moveRight*512,256+fit.moveDown*512);ctx.scale(fit.scale,fit.scale);ctx.drawImage(image,-256,-256,512,512);return canvas.toDataURL('image/png').split(',')[1]},fit);
     const folder=path.join(root,'display-posters');fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.join(folder,character.id+'.png'),Buffer.from(png,'base64'));
    }
   }
  }
  fs.writeFileSync(path.join(out,posters?'poster-bounds.json':'raw-bounds.json'),JSON.stringify({method:'512px SVG raster alpha >10/255, actual visible paths including ground shadow; idle poster plus every approved-motion frame',native_iphone_verified:false,records},null,2));
  console.log('Measured '+records.length+' clips / '+records.reduce((n,r)=>n+r.bounds.length,0)+' rendered frames: '+path.join(out,posters?'poster-bounds.json':'raw-bounds.json'));
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1});
