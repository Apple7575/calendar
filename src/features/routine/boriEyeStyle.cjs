/* Lottie shapes are painted back-to-front. Keep sclera behind pupils and glints. */
function withFriendlyEyes(input){
 const doc=JSON.parse(JSON.stringify(input)),eyes=doc.layers?.find(l=>l.nm==='animated eyes');
 if(!eyes)return doc;
 if(eyes.shapes?.some(s=>s.nm==='left white sclera'))return doc;
 const c=k=>({a:0,k}),fill=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).concat(1);
 const ellipse=(nm,x,y,w,h,hex)=>({ty:'gr',nm,it:[{ty:'el',p:c([x,y]),s:c([w,h]),d:1},{ty:'fl',c:c(fill(hex)),o:c(100),r:1},{ty:'tr',a:c([0,0]),p:c([0,0]),s:c([100,100]),r:c(0),o:c(100)}]});
 const pupils=eyes.shapes.filter(s=>/^(left|right) pupil$/.test(s.nm));
 if(pupils.length!==2)return doc;
 const sclera=[],centers=[],glints=[];
 for(const p of pupils){const g=p.it?.find(s=>s.ty==='el');if(!g?.p?.k)continue;const [x,y]=g.p.k,side=p.nm.startsWith('left')?'left':'right';
  sclera.push(ellipse(`${side} white sclera`,x,y,35,44,'#FFFEFC'));
  centers.push(ellipse(`${side} pupil`,x,y+1,21,30,'#302825'));
  glints.push(ellipse(`${side} main catchlight`,x-4,y-5,8,10,'#FFFFFF'),ellipse(`${side} small catchlight`,x+4,y+7,3.6,4,'#FFFFFF'));
 }
 if(sclera.length===2)eyes.shapes=[...glints,...centers,...sclera];
 return doc;
}
module.exports={withFriendlyEyes};
