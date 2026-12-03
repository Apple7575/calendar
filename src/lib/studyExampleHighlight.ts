const godan:Record<string,[string,string,string]>={
 'う':['い','わ','って'],'く':['き','か','いて'],'ぐ':['ぎ','が','いで'],
 'す':['し','さ','して'],'つ':['ち','た','って'],'ぬ':['に','な','んで'],
 'ぶ':['び','ば','んで'],'む':['み','ま','んで'],'る':['り','ら','って'],
};

/** Find a dictionary form or common inflected surface form without highlighting a bare stem. */
export function studyExampleMatch(sentence:string,headword:string):{start:number;length:number}|undefined{
 const word=headword.trim();
 if(!word)return;
 const forms=new Set([word]);
 const ending=word.slice(-1),stem=word.slice(0,-1);
 // Avoid deriving forms from one-character or Latin-script entries.
 if(stem&&/^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+$/u.test(word)){
  const rows=godan[ending];
  const polite=['ます','ました','ません','ませんでした'];
  if(rows){
   const [i,a,te]=rows;
   polite.forEach(s=>forms.add(stem+i+s));
   for(const s of ['ない','なかった','なくて'])forms.add(stem+a+s);
   const teForm=(word==='行く'||word==='いく')?'って':te;
   forms.add(stem+teForm);forms.add(stem+teForm.replace(/て$/,'た').replace(/で$/,'だ'));
  }
  if(ending==='る'){
   for(const s of [...polite,'て','た','ない','なかった','られる','られた'])forms.add(stem+s);
  }
  if(ending==='い')for(const s of ['かった','くない','くなかった','くて'])forms.add(stem+s);
  if(word.endsWith('する')){
   for(const s of ['します','しました','して','した','しない','しなかった'])forms.add(word.slice(0,-2)+s);
  }
 }
 for(const form of [...forms].sort((a,b)=>b.length-a.length)){
  const start=sentence.indexOf(form);
  if(start>=0)return {start,length:form.length};
 }
}
