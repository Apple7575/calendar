// build54 report: "집중 모드에서 소리 아이콘을 누르면 앱이 꺼진다." A Modal without supportedOrientations is portrait only, and
// iOS ends the app when one opens over a landscape screen (big timer, rest, guided routine: useTimerScreenHold). Any Modal
// can end up over such a screen later, so every <Modal> in src must allow both, not only the ones open there today.
import fs from 'fs';
import path from 'path';

const SRC=path.join(__dirname,'..');
const files=(dir:string):string[]=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
 const p=path.join(dir,e.name);
 if(e.isDirectory())return e.name==='__tests__'?[]:files(p);
 return /\.(tsx|ts)$/.test(e.name)?[p]:[];
});
/** The opening tag from "<Modal" to its own ">", skipping ">" inside {…} (arrow functions in props). */
function openingTag(text:string,at:number){
 let depth=0;
 for(let i=at;i<text.length;i++){
  const ch=text[i];
  if(ch==='{')depth++;
  else if(ch==='}')depth--;
  else if(ch==='>'&&depth===0)return text.slice(at,i+1);
 }
 return text.slice(at);
}
function modals(){
 return files(SRC).flatMap(file=>{
  const text=fs.readFileSync(file,'utf8'),out:{file:string;line:number;tag:string}[]=[];
  for(const m of text.matchAll(/<Modal(?=[\s>])/g)){
   out.push({file:path.relative(SRC,file),line:text.slice(0,m.index).split('\n').length,tag:openingTag(text,m.index!)});
  }
  return out;
 });
}

test('the check finds the Modals it is meant to guard',()=>{
 expect(modals().length).toBeGreaterThanOrEqual(14);
 expect(openingTag("<Modal visible onRequestClose={()=>x>1} a>rest",0)).toBe('<Modal visible onRequestClose={()=>x>1} a>');
});
test('every <Modal> allows portrait and landscape, so opening it over the landscape timer does not end the app',()=>{
 const missing=modals().filter(m=>!/supportedOrientations=\{\[\s*'portrait'\s*,\s*'landscape'\s*\]\}/.test(m.tag.replace(/"/g,"'")));
 expect(missing.map(m=>`${m.file}:${m.line}`)).toEqual([]);
});
