/* Original Bori vector rig, independently articulated limbs, eyes, leaves and handled props.
 * Reproducible scene sources. No generated animation is allowed to mutate product records. */
const fs=require('fs'),path=require('path');
const {withFriendlyEyes}=require('../src/features/routine/boriEyeStyle.cjs');
const root=path.join(__dirname,'..'),out=path.join(root,'assets/bori/acting-v3');fs.mkdirSync(out,{recursive:true});
const scenes=[
 ['B01','숨 쉬기','breathe',null,true],['B02','사용자 발견','notice'],['B03','반갑게 인사','wave'],['B04','아침 기지개','stretch'],['B05','하품과 눈 비비기','yawn'],['B06','볼을 톡','cheek'],['B07','간지러워 웃기','laugh'],['B08','잎을 올려다보기','look',null,true],['B09','작은 걸음','walk'],['B10','다시 만나 인사','welcome'],
 ['B11','이불 접기','fold','blanket',true],['B12','양치하기','brush','brush',true],['B13','수건으로 닦기','wash','towel',true],['B14','약통 확인','check','medicine'],['B15','좌우 스트레칭','sideStretch',null,true],['B16','명상과 호흡','meditate',null,true],['B17','책장 넘기기','read','book',true],['B18','연필로 쓰기','write','pencil',true],['B19','바구니에 정리','tidy','basket',true],['B20','가방 챙기기','pack','bag'],
 ['B21','힘 있게 끄덕','nod'],['B22','박수','clap'],['B23','잘했어요','thumb'],['B24','하이파이브','highfive'],['B25','두 팔 벌려 점프','jump'],['B26','책 덮고 환호','bookWin','book'],['B27','기쁜 춤','dance'],['B28','리본 펼치기','ribbonWin','ribbon'],['B29','운동 완료','workoutWin','towel'],['B30','저녁 인사','bow'],
 ['B31','책 펴기','openBook','book'],['B32','생각하기','think'],['B33','평가 후 끄덕','understand'],['B34','한 번 더 응원','again'],['B35','응원 깃발','flag','flag'],['B36','책상에서 쓰기','desk','desk',true],['B37','잠깐 몸 풀기','seatedStretch'],['B38','휴식 스트레칭','restStretch'],['B39','물 마시기','drink','cup',true],['B40','이어폰으로 듣기','listen','headphones',true],
 ['B41','화분에 물 주기','water','watering',true],['B42','새싹 관찰','inspect','plant'],['B43','소품 구경','explore'],['B44','의자에 앉기','sit','chair',true],['B45','쿠션에서 졸기','doze','cushion',true],['B46','새 소품 발견','surprise'],['B47','봉오리 성장 미리보기','bud','plant'],['B48','꽃 피우기 미리보기','bloom','flower'],['B49','앨범 펼치기','album','album'],['B50','기념 사진 포즈','photo','frame'],
 ['B51','일기 질문','question','diary'],['B52','일기장 안기','hug','diary'],['B53','사진 꽂기','insert','album'],['B54','시간 빛 담기','deposit','chest'],['B55','시간 보관함 열기','unlock','chest'],['B56','달력에 도장','stamp','calendar'],['B57','백업 상자 보관','store','box'],['B58','돋보기 탐색','search','magnifier',true],['B59','연결 확인','connect','plug'],['B60','다시 시작 권하기','invite']
].map(([id,label,act,prop,loop=false])=>({id,label,act,prop,loop,frames:120,poster:52}));
const c=k=>({a:0,k}),clone=x=>JSON.parse(JSON.stringify(x));
const anim=arr=>({a:1,k:arr.map(([t,s],i)=>({t,s:Array.isArray(s)?s:[s],...(i<arr.length-1?{e:Array.isArray(arr[i+1][1])?arr[i+1][1]:[arr[i+1][1]],i:{x:.65,y:1},o:{x:.25,y:0}}:{})}))});
const tr=(pivot=[0,0])=>({a:c(pivot),p:c(pivot),s:c([100,100]),r:c(0),o:c(100)});
const color=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).concat(1);
function group(nm,geometry,fill){return {ty:'gr',nm,it:[geometry,{ty:'fl',c:c(color(fill)),o:c(100),r:1,bm:0},{ty:'tr',...tr()}]};}
const rect=(nm,x,y,w,h,fill,r=8)=>group(nm,{ty:'rc',p:c([x,y]),s:c([w,h]),r:c(r),d:1},fill);
const oval=(nm,x,y,w,h,fill)=>group(nm,{ty:'el',p:c([x,y]),s:c([w,h]),d:1},fill);
const line=(nm,x,y,w,h,fill)=>rect(nm,x,y,w,h,fill,Math.min(w,h)/2);
const propShapes=type=>{
 const book=[rect('blue cover',200,310,156,104,'#069EED',10),rect('left paper',166,302,63,78,'#FFFDF0',4),rect('right paper',234,302,63,78,'#FFFDF0',4),line('spine',200,308,5,91,'#1879C2'),...[0,1,2].map(i=>line('handwritten study '+i,165,286+i*14,43,3,'#9DB4CC'))];
 switch(type){
 case 'book':case 'album':case 'diary':return type==='diary'?[rect('diary binding',200,310,133,110,'#F4B74C',10),rect('diary pages',209,310,102,94,'#FFF9E8'),oval('diary heart',206,304,34,27,'#F18788')]:book;
 case 'blanket':return [rect('folding blue quilt',200,343,228,84,'#36B4FF',20),...[0,1,2,3].map(i=>oval('quilt flower '+i,119+i*52,340,17,17,'#E4F6FF')),rect('folded quilt corner',243,321,99,35,'#9CDFFF',12)];
 case 'brush':return [rect('toothbrush handle',253,321,12,82,'#15ACF1'),rect('toothbrush bristles',241,284,31,19,'#FFF9E9',4),oval('toothpaste foam',226,287,31,14,'#FFFFFF')];
 case 'towel':return [rect('soft towel',205,285,159,55,'#C5EFFF',15),line('towel stripe',205,301,146,4,'#39B8F5')];
 case 'medicine':return [rect('closed medicine box',257,304,81,61,'#FFFFFF',10),rect('medicine box lid',257,274,89,14,'#F5AC54'),line('check upright',254,304,9,23,'#54AC39'),line('check baseline',264,313,24,9,'#54AC39')];
 case 'pencil':return [rect('yellow pencil',271,300,12,89,'#FFC92B',3),rect('pencil eraser',271,251,13,14,'#F68D9D',3),oval('pencil tip',271,348,8,13,'#3A4971')];
 case 'desk':return [rect('blue desk surface',200,363,345,24,'#179AD9',8),rect('left desk leg',55,411,14,82,'#B78150',4),rect('right desk leg',345,411,14,82,'#B78150',4),rect('open notebook',201,347,154,16,'#FFFBEA',3),line('notebook center',201,344,4,15,'#92B9D0'),rect('writing pencil',271,319,10,65,'#FFD23C',3),oval('graphite',271,352,7,6,'#3A4971')];
 case 'basket':return [rect('basket',210,344,157,63,'#E6AA63',11),line('basket rim',210,317,165,12,'#BD7B38'),rect('toy block',229,299,33,32,'#28B8FF'),rect('toy block two',179,307,29,25,'#E67B72')];
 case 'bag':return [rect('backpack',240,320,115,113,'#26ADFA',19),rect('bag handle',240,257,45,14,'#187BB2'),rect('front pocket',240,343,76,38,'#FFD44C',10)];
 case 'ribbon':return [rect('celebration ribbon',200,299,252,48,'#0DABF7',5),rect('ribbon shine',200,289,222,4,'#85DDFF')];
 case 'flag':return [line('flagpole',281,263,8,166,'#A57141'),rect('red flag',325,198,89,53,'#FF775E',4)];
 case 'cup':return [oval('mug handle',283,306,40,40,'#4DAB33'),oval('handle opening',283,306,21,23,'#DDF7CA'),rect('green mug',250,308,54,55,'#55B838',11),oval('mug surface',250,282,50,11,'#FCFAE7')];
 case 'headphones':return [oval('headband outer',200,230,286,220,'#139BED'),oval('headband opening',200,230,259,198,'#F5D0A9'),rect('left ear cushion',57,251,33,64,'#0570C4',12),rect('right ear cushion',343,251,33,64,'#0570C4',12)];
 case 'watering':return [rect('watering can',268,319,74,56,'#30B9DF',13),line('can spout',316,294,46,12,'#30B9DF'),oval('water drop',347,324,8,16,'#6EDBFF')];
 case 'plant':case 'flower':return [rect('terracotta pot',200,359,81,54,'#E9A174',9),line('flower stem',200,311,8,54,'#4BA72E'),oval('plant left leaf',184,306,36,19,'#6AC238'),oval('plant right leaf',218,288,36,22,'#83D044'),...(type==='flower'?[oval('flower',200,266,57,51,'#FFE9EF'),oval('flower center',200,266,23,23,'#FFCC31')]:[])];
 case 'chair':return [rect('chair back',200,298,188,115,'#F4BF47',22),line('chair left leg',129,387,12,56,'#A46B3E'),line('chair right leg',271,387,12,56,'#A46B3E')];
 case 'cushion':return [oval('soft blue cushion',200,364,249,81,'#65B9F0'),oval('cushion top',200,347,226,49,'#9BDFFD')];
 case 'frame':return [rect('photo frame',200,266,304,260,'#FFFFFF',9),rect('frame opening',200,254,279,214,'#D8F1FF',6)];
 case 'chest':return [rect('blue time chest',271,338,127,86,'#009FE8',12),rect('chest lid',271,289,133,23,'#66D0FF',9),oval('clock face',271,330,50,50,'#FFFFFF'),line('clock hand',271,321,5,23,'#079FE3'),line('clock minute',281,332,24,5,'#079FE3'),oval('time light',213,265,21,21,'#FFE144')];
 case 'calendar':return [rect('calendar',244,313,116,108,'#FFFFFF',10),rect('calendar binding',244,266,119,21,'#28B75A',6),...[0,1,2,3,4,5].map(i=>oval('day '+i,215+(i%3)*27,301+Math.floor(i/3)*28,12,12,i===4?'#5BBE35':'#ACCDD9'))];
 case 'box':return [rect('backup box',200,333,155,99,'#FFC84B',10),rect('box lid',200,285,167,17,'#F2AB26'),rect('label',200,335,62,34,'#FFFFFF',4)];
 case 'magnifier':return [oval('lens rim',270,257,89,89,'#129BE6'),oval('lens glass',270,257,69,69,'#CDF3FD'),line('magnifier handle',300,315,15,63,'#116EA5')];
 case 'plug':return [line('connection wire',203,337,100,9,'#13A5EB'),rect('left connector',148,337,26,36,'#42BE67'),rect('right connector',260,337,26,36,'#42BE67')];
 default:return [];
 }};
function make(scene,stage){
 const d=JSON.parse(fs.readFileSync(path.join(root,'assets/bori/growth-v3',`bori_${stage}_${['jump','dance','bookWin','ribbonWin','workoutWin','highfive','laugh'].includes(scene.act)?'success':'blink'}.json`),'utf8'));
 d.w=500;d.h=560;d.fr=30;d.ip=0;d.op=120;d.nm=`${scene.id} ${scene.label} / ${stage}`;for(const l of d.layers)l.op=120;
 const base=d.layers.find(l=>l.ind===10);base.parent=1000;base.ks.a=c([200,360]);base.ks.p=anim([[0,[200,360]],[60,[200,356]],[120,[200,360]]]);base.ks.s=c([100,100]);base.ks.r=c(0);
 const body=d.layers.find(l=>l.nm==='peach body');
 for(const g of body.shapes){if(g.nm==='peach seed body')g.it=g.it.map(item=>item.ty==='fl'?{ty:'gf',o:c(100),r:1,t:1,s:c([165,155]),e:c([225,360]),g:{p:2,k:c([0,1,.87,.70,1,.98,.69,.46])}}:item);}
 d.layers.push({ty:3,ind:1000,nm:'safe composition inset',ks:{...tr(),p:c([50,105])},ip:0,op:120,st:0,sr:1});
 const all=d.layers.find(l=>l.nm==='feet and hands');d.layers=d.layers.filter(l=>l!==all);let ind=200;const limbs={};
 for(const g of all.shapes){const left=g.nm.startsWith('left'),hand=g.nm.includes('hand'),pivot=hand?[left?75:325,303]:[left?147:253,360];const layer={ty:4,ind:ind++,parent:10,nm:g.nm,ks:tr(pivot),shapes:[g],ip:0,op:120,st:0,sr:1};limbs[hand?left?'lh':'rh':left?'lf':'rf']=layer;d.layers.splice(d.layers.findIndex(l=>l.nm==='peach body'),0,layer);}
 const arm=(side,points,rot=0)=>{const l=limbs[side];l.ks.p=anim(points);if(rot)l.ks.r=anim([[0,0],[28,rot],[54,-rot*.4],[85,rot*.3],[120,0]]);};
 const both=(l,r,rot=15)=>{arm('lh',l,rot);arm('rh',r,-rot)};
 const rootRot=points=>base.ks.r=anim(points),eyes=d.layers.find(l=>l.nm==='animated eyes'),mouth=d.layers.find(l=>l.nm==='state-specific mouth');
 const blink=()=>eyes.ks.s=anim([[0,[100,100]],[38,[100,100]],[42,[100,8]],[46,[100,100]],[120,[100,100]]]);blink();
 const smile=()=>{mouth.shapes=[oval('open happy mouth',200,286,43,32,'#713A30'),oval('tongue',200,296,24,10,'#ED8D7E')].reverse();mouth.ks.s=anim([[0,[100,80]],[25,[115,125]],[80,[110,110]],[120,[100,80]]]);};
 const jump=(height=83)=>{base.ks.p=anim([[0,[200,360]],[12,[200,373]],[28,[200,360-height]],[40,[200,355-height]],[57,[200,366]],[66,[200,355]],[78,[200,360]],[120,[200,360]]]);base.ks.s=anim([[0,[100,100]],[12,[113,85]],[28,[91,111]],[57,[119,81]],[68,[96,105]],[80,[100,100]],[120,[100,100]]]);both([[0,[75,303]],[28,[45,218]],[42,[50,217]],[64,[75,303]],[120,[75,303]]],[[0,[325,303]],[28,[355,218]],[42,[350,217]],[64,[325,303]],[120,[325,303]]],30);smile();};
 switch(scene.act){
 case 'breathe':base.ks.s=anim([[0,[100,100]],[60,[102,103]],[120,[100,100]]]);break;
 case 'notice':eyes.ks.p=anim([[0,[182,249]],[24,[182,249]],[39,[205,243]],[67,[200,249]],[120,[200,249]]]);rootRot([[0,-9],[39,4],[67,0],[120,0]]);break;
 case 'wave':case 'welcome':arm('rh',[[0,[325,303]],[22,[338,220]],[38,[354,218]],[53,[332,220]],[68,[353,217]],[89,[325,303]],[120,[325,303]]],scene.act==='welcome'?35:22);if(scene.act==='welcome')base.ks.s=anim([[0,[97,97]],[22,[105,105]],[80,[100,100]],[120,[97,97]]]);smile();break;
 case 'stretch':case 'restStretch':case 'seatedStretch':both([[0,[75,303]],[30,[60,190]],[65,[50,180]],[100,[75,303]],[120,[75,303]]],[[0,[325,303]],[30,[340,190]],[65,[350,180]],[100,[325,303]],[120,[325,303]]],25);base.ks.s=anim([[0,[100,100]],[40,[96,110]],[80,[100,100]],[120,[100,100]]]);break;
 case 'yawn':case 'doze':eyes.ks.s=anim([[0,[100,100]],[35,[100,12]],[84,[100,12]],[120,[100,100]]]);mouth.ks.s=anim([[0,[80,70]],[40,[70,150]],[83,[70,150]],[120,[80,70]]]);arm('rh',[[0,[325,303]],[25,[251,268]],[58,[246,251]],[78,[252,260]],[120,[325,303]]],12);rootRot([[0,0],[65,9],[120,0]]);break;
 case 'cheek':arm('lh',[[0,[75,303]],[22,[129,274]],[55,[122,276]],[90,[75,303]],[120,[75,303]]]);base.ks.s=anim([[0,[100,100]],[30,[107,96]],[62,[97,103]],[100,[100,100]],[120,[100,100]]]);break;
 case 'laugh':base.ks.r=anim([[0,0],[22,-6],[40,6],[58,-6],[76,6],[100,0],[120,0]]);eyes.ks.s=c([100,12]);smile();break;
 case 'look':eyes.ks.p=anim([[0,[200,249]],[45,[200,233]],[83,[211,237]],[120,[200,249]]]);break;
 case 'walk':base.ks.p=anim([[0,[156,360]],[30,[178,351]],[60,[200,360]],[90,[222,351]],[120,[244,360]]]);for(const [side,sign]of [['lf',1],['rf',-1]])limbs[side].ks.r=anim([[0,sign*-20],[30,sign*25],[60,sign*-20],[90,sign*25],[120,sign*-20]]);break;
 case 'fold':both([[0,[75,303]],[27,[119,334]],[58,[186,320]],[85,[120,334]],[120,[75,303]]],[[0,[325,303]],[27,[281,334]],[58,[220,320]],[85,[280,334]],[120,[325,303]]]);break;
 case 'brush':arm('rh',[[0,[325,303]],[20,[259,271]],[35,[237,271]],[50,[261,271]],[65,[237,271]],[80,[261,271]],[100,[325,303]],[120,[325,303]]],-12);mouth.ks.s=c([90,50]);break;
 case 'wash':both([[0,[75,303]],[20,[139,265]],[45,[139,244]],[70,[139,270]],[95,[139,244]],[120,[75,303]]],[[0,[325,303]],[20,[270,265]],[45,[270,244]],[70,[270,270]],[95,[270,244]],[120,[325,303]]]);eyes.ks.s=c([100,10]);break;
 case 'check':case 'stamp':arm('rh',[[0,[325,303]],[25,[268,272]],[50,[259,315]],[72,[268,277]],[95,[259,315]],[120,[325,303]]],20);break;
 case 'sideStretch':rootRot([[0,0],[25,-17],[55,0],[85,17],[120,0]]);both([[0,[75,303]],[25,[61,205]],[55,[75,303]],[120,[75,303]]],[[0,[325,303]],[55,[325,303]],[85,[339,205]],[120,[325,303]]]);break;
 case 'meditate':eyes.ks.s=c([100,9]);base.ks.s=anim([[0,[100,100]],[60,[104,104]],[120,[100,100]]]);both([[0,[75,320]],[120,[75,320]]],[[0,[325,320]],[120,[325,320]]]);break;
 case 'read':case 'openBook':case 'album':arm('rh',[[0,[325,303]],[25,[265,312]],[50,[203,306]],[70,[265,312]],[120,[325,303]]],-20);eyes.ks.p=c([200,257]);break;
 case 'write':case 'desk':arm('rh',[[0,[296,318]],[20,[267,331]],[40,[285,335]],[60,[260,343]],[80,[280,347]],[100,[267,331]],[120,[296,318]]],15);arm('lh',[[0,[120,323]],[60,[124,327]],[120,[120,323]]]);eyes.ks.p=c([200,257]);break;
 case 'tidy':case 'pack':both([[0,[75,303]],[30,[134,285]],[70,[194,330]],[120,[75,303]]],[[0,[325,303]],[40,[270,281]],[80,[228,330]],[120,[325,303]]],24);break;
 case 'nod':case 'understand':rootRot([[0,0],[20,8],[38,0],[55,7],[77,0],[120,0]]);base.ks.p=anim([[0,[200,360]],[20,[200,371]],[38,[200,360]],[55,[200,367]],[77,[200,360]],[120,[200,360]]]);break;
 case 'clap':both([[0,[75,303]],[25,[185,295]],[40,[140,292]],[55,[185,295]],[70,[140,292]],[85,[185,295]],[120,[75,303]]],[[0,[325,303]],[25,[215,295]],[40,[260,292]],[55,[215,295]],[70,[260,292]],[85,[215,295]],[120,[325,303]]]);smile();break;
 case 'thumb':case 'highfive':arm('rh',[[0,[325,303]],[24,[333,224]],[48,[322,201]],[76,[333,224]],[120,[325,303]]],-25);limbs.rh.ks.s=anim([[0,[100,100]],[48,[160,170]],[120,[100,100]]]);smile();break;
 case 'jump':case 'bookWin':case 'ribbonWin':case 'workoutWin':jump(scene.act==='jump'?98:73);break;
 case 'dance':rootRot([[0,0],[20,-14],[40,14],[60,-14],[80,14],[100,0],[120,0]]);both([[0,[75,303]],[25,[47,251]],[50,[90,319]],[75,[47,251]],[120,[75,303]]],[[0,[325,303]],[25,[310,319]],[50,[353,251]],[75,[310,319]],[120,[325,303]]],25);break;
 case 'bow':rootRot([[0,0],[35,14],[72,14],[120,0]]);eyes.ks.s=anim([[0,[100,100]],[32,[100,8]],[76,[100,8]],[120,[100,100]]]);break;
 case 'think':arm('rh',[[0,[325,303]],[25,[228,284]],[85,[228,284]],[120,[325,303]]]);eyes.ks.p=anim([[0,[200,249]],[35,[212,240]],[90,[212,240]],[120,[200,249]]]);break;
 case 'again':case 'invite':arm('lh',[[0,[75,303]],[25,[48,282]],[48,[102,285]],[71,[48,282]],[95,[102,285]],[120,[75,303]]],-18);break;
 case 'flag':arm('rh',[[0,[325,303]],[22,[312,246]],[42,[339,235]],[62,[308,246]],[82,[339,235]],[120,[325,303]]],-30);smile();break;
 case 'drink':arm('rh',[[0,[325,303]],[27,[253,277]],[70,[240,264]],[100,[325,303]],[120,[325,303]]],-16);break;
 case 'listen':rootRot([[0,-4],[30,4],[60,-4],[90,4],[120,-4]]);eyes.ks.s=c([100,10]);break;
 case 'water':arm('rh',[[0,[325,303]],[30,[280,298]],[75,[283,298]],[120,[325,303]]],-35);break;
 case 'inspect':case 'explore':rootRot([[0,0],[34,12],[72,10],[120,0]]);eyes.ks.p=anim([[0,[200,249]],[35,[215,261]],[75,[215,261]],[120,[200,249]]]);break;
 case 'sit':limbs.lf.ks.r=anim([[0,-13],[30,14],[60,-13],[90,14],[120,-13]]);limbs.rf.ks.r=anim([[0,13],[30,-14],[60,13],[90,-14],[120,13]]);break;
 case 'surprise':eyes.ks.s=anim([[0,[100,100]],[24,[125,125]],[74,[125,125]],[120,[100,100]]]);mouth.ks.s=anim([[0,[100,100]],[24,[60,155]],[74,[60,155]],[120,[100,100]]]);break;
 case 'bud':case 'bloom':both([[0,[75,303]],[40,[65,230]],[85,[65,230]],[120,[75,303]]],[[0,[325,303]],[40,[335,230]],[85,[335,230]],[120,[325,303]]]);smile();break;
 case 'photo':arm('lh',[[0,[75,303]],[25,[68,225]],[88,[68,225]],[120,[75,303]]],20);eyes.ks.s=anim([[0,[100,100]],[40,[100,12]],[60,[100,100]],[120,[100,100]]]);break;
 case 'question':arm('rh',[[0,[325,303]],[30,[290,250]],[90,[290,250]],[120,[325,303]]],-18);rootRot([[0,0],[40,-8],[80,-8],[120,0]]);break;
 case 'hug':both([[0,[75,303]],[30,[150,315]],[85,[155,315]],[120,[75,303]]],[[0,[325,303]],[30,[250,315]],[85,[245,315]],[120,[325,303]]]);eyes.ks.s=c([100,10]);smile();break;
 case 'insert':case 'store':arm('rh',[[0,[325,303]],[25,[286,261]],[65,[219,311]],[90,[219,311]],[120,[325,303]]],25);break;
 case 'deposit':arm('lh',[[0,[75,303]],[24,[177,264]],[56,[260,290]],[82,[260,306]],[120,[75,303]]],30);break;
 case 'unlock':arm('rh',[[0,[325,303]],[24,[288,266]],[56,[310,211]],[82,[310,211]],[120,[325,303]]],-25);smile();break;
 case 'search':rootRot([[0,-6],[30,7],[60,-6],[90,7],[120,-6]]);eyes.ks.p=anim([[0,[193,249]],[60,[211,249]],[120,[193,249]]]);break;
 case 'connect':both([[0,[75,303]],[30,[142,337]],[65,[186,337]],[100,[186,337]],[120,[75,303]]],[[0,[325,303]],[30,[265,337]],[65,[224,337]],[100,[224,337]],[120,[325,303]]]);break;
 }
 // Arm capsules connect shoulders to hands; arms never float away from the body.
 for(const [side,shoulder]of [['lh',[83,289]],['rh',[317,289]]]){
  const hand=limbs[side],points=hand.ks.p.a?hand.ks.p.k.map(k=>[k.t,k.s]):[[0,hand.ks.p.k],[120,hand.ks.p.k]],ks=tr();
  ks.p=anim(points.map(([t,p])=>[t,[(p[0]+shoulder[0])/2,(p[1]+shoulder[1])/2]]));
  ks.s=anim(points.map(([t,p])=>[t,[100,Math.max(12,Math.hypot(p[0]-shoulder[0],p[1]-shoulder[1]))/20*100]]));
  ks.r=anim(points.map(([t,p])=>[t,-Math.atan2(p[0]-shoulder[0],p[1]-shoulder[1])*180/Math.PI]));
  d.layers.splice(d.layers.findIndex(l=>l.nm==='peach body')+1,0,{ty:4,ind:side==='lh'?510:511,parent:10,nm:side+' connected arm',ks,shapes:[rect('peach arm',0,0,22,20,'#F6BD8E',11)],ip:0,op:120,st:0,sr:1});
 }
 if(scene.prop){const pivot=[200,310],ks=tr(pivot),shapes=propShapes(scene.prop).reverse();const layer={ty:4,ind:500,parent:10,nm:`handled ${scene.prop}`,ks,shapes,ip:0,op:120,st:0,sr:1};
  if(['brush','wash','write','drink','water'].includes(scene.act)){
   const x=scene.act==='brush'?0:scene.act==='wash'?0:0;ks.p=anim([[0,[200,310]],[25,[scene.act==='brush'?190:200,scene.act==='drink'?285:scene.act==='wash'?280:310]],[45,[scene.act==='brush'?174:207,scene.act==='drink'?280:scene.act==='wash'?259:317]],[65,[190,scene.act==='wash'?280:310]],[85,[207,scene.act==='wash'?259:317]],[120,[200,310]]]);ks.r=anim([[0,0],[35,scene.act==='water'?32:scene.act==='drink'?-18:9],[75,scene.act==='water'?32:scene.act==='drink'?-20:-7],[120,0]]);
  }
  if(['fold','bookWin','openBook','ribbonWin','album','unlock','insert','store','deposit','bud','bloom'].includes(scene.act)){ks.s=anim([[0,[scene.act==='ribbonWin'?10:100,100]],[35,[100,100]],[70,[100,scene.act==='fold'?55:100]],[120,[scene.act==='ribbonWin'?10:100,100]]]);ks.r=anim([[0,0],[35,scene.act==='bookWin'?-12:0],[70,scene.act==='bookWin'?12:0],[120,0]]);}
  if(['bookWin','openBook','read','album'].includes(scene.act))for(const g of shapes){if(g.nm.includes('paper')||g.nm.startsWith('handwritten')){const trans=g.it.find(i=>i.ty==='tr');trans.a=c([200,310]);trans.p=c([200,310]);trans.s=anim(scene.act==='bookWin'?[[0,[100,100]],[18,[100,100]],[40,[0,100]],[120,[0,100]]]:scene.act==='openBook'?[[0,[0,100]],[35,[100,100]],[120,[100,100]]]:[[0,[100,100]],[35,[100,100]],[55,[12,100]],[78,[100,100]],[120,[100,100]]]);}}
  if(scene.act==='desk')for(const g of shapes.filter(g=>g.nm.includes('pencil'))){const t=g.it.find(i=>i.ty==='tr');t.a=c([271,352]);t.p=c([271,352]);t.r=anim([[0,-8],[20,9],[40,-8],[60,9],[80,-8],[100,9],[120,-8]]);}
  if(scene.act==='deposit'){const g=shapes.find(g=>g.nm==='time light'),t=g.it.find(i=>i.ty==='tr');t.a=c([213,265]);t.p=anim([[0,[150,260]],[30,[185,240]],[64,[271,310]],[100,[271,330]],[120,[271,330]]]);t.o=anim([[0,0],[12,100],[65,100],[90,0],[120,0]]);}
  if(scene.act==='unlock'){const g=shapes.find(g=>g.nm==='chest lid'),t=g.it.find(i=>i.ty==='tr');t.a=c([210,289]);t.p=c([210,289]);t.r=anim([[0,0],[25,0],[60,-65],[120,-65]]);}
  const behind=['chair','cushion','headphones','frame'].includes(scene.prop);if(behind)d.layers.splice(d.layers.findIndex(l=>l.nm==='peach body')+1,0,layer);else d.layers.unshift(layer);
 }
 // Anticipation and follow-through in the leaves, independently of the body.
 for(const leaf of d.layers.filter(l=>l.nm.includes('sprout leaf'))){const sign=leaf.nm.startsWith('left')?1:-1;leaf.ks.r=anim([[0,0],[22,sign*-7],[47,sign*10],[73,sign*-5],[98,sign*3],[120,0]]);}
 if(scene.act==='bud'||scene.act==='bloom'){
  const target=JSON.parse(fs.readFileSync(path.join(root,'assets/bori/growth-v3',`bori_${scene.act==='bud'?'growing':'blooming'}_blink.json`),'utf8')).layers.find(l=>l.nm==='growth ornament');
  const ornament=d.layers.find(l=>l.nm==='growth ornament');ornament.shapes=target.shapes;ornament.ks.o=c(100);ornament.ks.s=anim([[0,[0,0]],[30,[10,10]],[62,[118,118]],[82,[95,95]],[100,[100,100]],[120,[100,100]]]);
 }
 return withFriendlyEyes(d);
}
for(const stage of ['sprout','growing','blooming'])for(const scene of scenes)fs.writeFileSync(path.join(out,`${scene.id}_${stage}.json`),JSON.stringify(make(scene,stage)));
fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify({version:3,sceneCount:60,stages:3,notes:'B47/B48 are previews only; product growth is never changed by playback.',scenes},null,2));
fs.writeFileSync(path.join(root,'src/features/routine/actingAssets.ts'),`// Generated by scripts/build-bori-world.cjs. Actual 60 scene files per stage.\nexport const actingScenes = ${JSON.stringify(scenes)} as const;\nexport type ActingId = typeof actingScenes[number]['id'];\nexport const actingAssets = {\n${['sprout','growing','blooming'].map(stage=>`${stage}:{${scenes.map(s=>`${s.id}:require('../../../assets/bori/acting-v3/${s.id}_${stage}.json')`).join(',')}},`).join('\n')}\n};\n`);
console.log('Created 60 named scenes x 3 existing growth forms = 180 Lotties, plus runtime registry.');
