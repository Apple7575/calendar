"""Static, explicitly authored keyposes only. No interpolation, animation or R1 generator use."""
from pathlib import Path
import json,math,html,hashlib
OUT=Path(__file__).resolve().parents[1]
BASE=next(parent for parent in OUT.parents if parent.name in ('alpaca','koala'))
ANIMAL=BASE.name;ALP=ANIMAL=='alpaca'
SOURCE=json.loads((BASE/'base'/f'{ANIMAL}_idle.json').read_text(encoding='utf-8'))
MAIN='#fdeed2' if ALP else '#a69590';SHADE='#ebd1ae' if ALP else '#978682';LINE='#e0b88e' if ALP else '#83706a'
def value(prop):
 if not prop.get('a'):return prop['k']
 v=prop['k'][0]['s'];return v[0] if len(v)==1 else v
def numbers(v):return ' '.join(str(round(x,3)) for x in v)
def transform(ks):
 pos=value(ks.get('p',{'a':0,'k':[0,0]}));anchor=value(ks.get('a',{'a':0,'k':[0,0]}));scale=value(ks.get('s',{'a':0,'k':[100,100]}));rotation=value(ks.get('r',{'a':0,'k':0}))
 return f'translate({numbers(pos[:2])}) rotate({rotation}) scale({scale[0]/100} {scale[1]/100}) translate({-anchor[0]} {-anchor[1]})'
def color(p):return '#'+''.join(f'{round(c*255):02x}' for c in value(p)[:3])
def shape_path(shape):
 s=value(shape['ks']);v=s['v'];incoming=s['i'];outgoing=s['o'];commands=['M '+numbers(v[0])]
 for i in range(1,len(v)):
  commands.append('C '+numbers([v[i-1][j]+outgoing[i-1][j] for j in (0,1)]+[v[i][j]+incoming[i][j] for j in (0,1)]+v[i]))
 if s['c']:
  commands.append('C '+numbers([v[-1][j]+outgoing[-1][j] for j in (0,1)]+[v[0][j]+incoming[0][j] for j in (0,1)]+v[0])+' Z')
 return ' '.join(commands)
def shapes_svg(shapes):
 fill=next((s for s in shapes if s['ty']=='fl'),None);stroke=next((s for s in shapes if s['ty']=='st'),None)
 style=f'fill="{color(fill["c"]) if fill else "none"}"'
 if stroke:style+=f' stroke="{color(stroke["c"])}" stroke-width="{value(stroke["w"])}" stroke-linecap="round" stroke-linejoin="round"'
 output=[]
 for shape in shapes:
  if shape['ty']=='sh':output.append(f'<path d="{shape_path(shape)}" {style}/>')
  elif shape['ty']=='el':
   x,y=value(shape['p']);w,h=value(shape['s']);output.append(f'<ellipse cx="{x}" cy="{y}" rx="{w/2}" ry="{h/2}" {style}/>')
 for shape in reversed(shapes):
  if shape['ty']=='gr':
   tr=next((s for s in shape['it'] if s['ty']=='tr'),{})
   output.append(f'<g transform="{transform(tr)}">{shapes_svg(shape["it"])}</g>')
 return ''.join(output)
def layer_svg(layer,extra=''):
 if value(layer['ks']['o'])==0:return ''
 return f'<g data-part="{html.escape(layer["nm"])}" transform="{extra} {transform(layer["ks"])}">{shapes_svg(layer["shapes"])}</g>'
def path(d,fill=MAIN,stroke=None,width=1.8,part=''):
 return f'<path data-part="{part}" d="{d}" fill="{fill}"'+(f' stroke="{stroke}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"' if stroke else '')+'/>'
def capsule(a,b,r=24,fill=MAIN,part='arm'):
 dx=b[0]-a[0];dy=b[1]-a[1];length=math.hypot(dx,dy);u=[dx/length,dy/length];n=[-u[1],u[0]];k=.55228475
 def pt(c,x,y):return [c[j]+r*(x*u[j]+y*n[j]) for j in (0,1)]
 aa=pt(a,0,1);bb=pt(b,0,1);bt=pt(b,1,0);bm=pt(b,0,-1);am=pt(a,0,-1);at=pt(a,-1,0)
 d='M '+numbers(aa)+' L '+numbers(bb)+' C '+numbers(pt(b,k,1)+pt(b,1,k)+bt)+' C '+numbers(pt(b,1,-k)+pt(b,k,-1)+bm)+' L '+numbers(am)+' C '+numbers(pt(a,-k,-1)+pt(a,-1,-k)+at)+' C '+numbers(pt(a,-1,k)+pt(a,-k,1)+aa)+' Z'
 return path(d,fill,part=part)
def foot(cx,cy=439,width=48,fill=MAIN,part='hind foot'):
 x=cx-width/2;y=cy-16
 return path(f'M {x+5} {y} C {x-1} {y+5} {x-1} {y+21} {x+5} {y+28} C {x+12} {y+34} {x+width-10} {y+34} {x+width-3} {y+28} C {x+width+1} {y+20} {x+width+2} {y+7} {x+width-5} {y} Z',fill,part=part)
def head_layers(pose,ear_only=False):
 dx,dy=(-20,50) if pose=='support' else (-43,103) if pose=='prone' else (0,0)
 result=[]
 for layer in reversed(SOURCE['layers']):
  if layer.get('parent')!=1001 or layer['ty']!=4:continue
  name=layer['nm'];ear=('ear' in name and 'forearm' not in name and ('alpaca ear' in name or 'inner ear' in name or 'koala ear' in name or 'ear tuft' in name))
  if ear!=ear_only:continue
  if name=='curved closed eyelid':continue
  if pose not in ('quarter','side'):
   if ALP and name=='alpaca scalloped face and wool crown':result.append(layer_svg(layer,f'translate({dx} {dy})'))
   else:result.append(layer_svg(layer,f'translate({dx} {dy})'))
   continue
  if ALP and name=='alpaca scalloped face and wool crown':continue
  if name=='koala cheek fur':continue
  if ear:
   far=name.startswith('left')
   if pose=='side' and (far or ALP):continue
   cx=197 if ALP and far else 341 if ALP else 170 if far else 361;cy=85 if ALP else 140
   target=(220 if far else 325) if ALP and pose=='quarter' else (282 if ALP else 280) if pose=='side' else (205 if far else 334)
   sy=1; sx=.86 if far else .96 if pose=='quarter' else .91
   result.append(layer_svg(layer,f'translate({target} {cy}) scale({sx} {sy}) translate({-cx} {-cy})'));continue
  if name in ('white sclera','amber iris','dark pupil','soft eyebrow'):
   primitive=next(s for s in layer['shapes'] if s['ty'] in ('el','sh'));x=value(primitive['p'])[0] if primitive['ty']=='el' else value(primitive['ks'])['v'][0][0];far=x<260
   if pose=='side' and far:continue
   cx=214 if far else 312;cy=177 if ALP else 184
   tx=240 if far else 303 if pose=='quarter' else 320;ty=177 if pose=='quarter' else 180 if ALP else 182
   sx=34/61 if far else 54/61 if pose=='quarter' else 48/61;sy=.94 if far else .97
   if name=='soft eyebrow':ty=cy if pose=='quarter' else cy+1
   result.append(layer_svg(layer,f'translate({tx} {ty}) scale({sx} {sy}) translate({-cx} {-cy})'));continue
  if 'nose' in name or name in ('short nose mouth connector','left smiling mouth curve','right smiling mouth curve'):
   if pose=='side' and name=='right smiling mouth curve':continue
   tx=348 if pose=='quarter' else 374;dy2=(13 if ALP else 8) if pose=='quarter' else 3 if ALP else 5
   result.append(layer_svg(layer,f'translate({tx-267} {dy2})'));continue
  if name in ('round cream wool curl','wool curl soft lower edge'):
   shape=layer['shapes'][0];x,y=value(shape['p']);target=217 if x<215 else 243 if x<240 else 275 if x<285 else 307 if x<320 else 331
   if pose=='side':target=257 if x<215 else 276 if x<240 else 294 if x<285 else 315 if x<320 else 331
   result.append(layer_svg(layer,f'translate({target} {y}) scale({.91 if pose=="quarter" else .84} 1) translate({-x} {-y})'));continue
  result.append(layer_svg(layer))
 return ''.join(result)

def static_pose(pose):
 if pose in ('front','raised_arm'):
  result=''.join(layer_svg(l) for l in reversed(SOURCE['layers']) if l['ty']==4 and l['nm']!='source ground contact shadow' and not(pose=='raised_arm' and l['nm']=='left tucked forearm'))
  if pose=='raised_arm':result+=capsule([180,295],[128,236],24,part='near raised closed rounded arm')+path('M116 233 C122 228 130 229 135 235','none',LINE,part='paw back crease')
  return result
 output=[]
 # Tail and hind feet are drawn before the solid torso. Broad overlap is deliberate, not a thin bridge.
 for layer in reversed(SOURCE['layers']):
  if 'tail' in layer['nm']:
   extra='translate(20 20)' if pose=='prone' and ALP else 'translate(42 10)' if pose=='prone' else 'translate(6 9)' if pose=='support' else 'translate(-140 9)' if pose=='quarter' else 'translate(-205 8)'
   output.append(layer_svg(layer,extra))
 if pose in ('support','prone'):
  output.extend([foot(310,439,40,SHADE,'far hind foot'),foot(365,439,50,MAIN,'near hind foot')])
 elif pose=='quarter':output.extend([foot(247,439,40,SHADE,'far hind foot'),foot(296,439,50,MAIN,'near hind foot')])
 else:output.extend([foot(267,439,36,SHADE,'far hind foot'),foot(291,439,50,MAIN,'near hind foot')])
 output.append(head_layers(pose,True))
 if pose=='quarter':output.append(capsule([213,289],[214,328],18,SHADE,'far arm fully occluded by torso'))
 if pose=='support':
  body='M160 246 C190 256 254 254 292 260 C315 266 338 286 359 303 C398 326 416 362 413 395 C410 429 379 446 339 447 L251 447 C208 447 166 425 153 393 C143 360 144 310 151 277 Z' if ALP else 'M128 211 C157 183 202 168 242 177 C292 185 326 211 344 245 C360 260 365 282 355 300 C373 308 405 340 410 377 C420 420 386 444 339 448 L245 448 C201 447 160 430 137 399 C114 369 104 333 107 294 C110 262 113 232 128 211 Z'
 elif pose=='prone':
  body='M155 292 C185 301 255 300 285 308 C295 317 310 326 337 330 C390 334 429 364 430 403 C430 434 393 448 350 448 L216 448 C175 449 143 430 140 393 C136 360 135 326 151 306 Z' if ALP else 'M117 269 C141 232 181 218 220 221 C267 224 300 253 311 285 C331 300 340 315 341 333 C365 330 400 347 418 373 C436 399 431 426 405 439 C380 450 340 450 293 449 L217 447 C172 444 134 428 115 400 C100 376 96 347 102 315 C104 296 109 281 117 269 Z'
 elif pose=='quarter':
  body='M220 190 C246 185 288 188 315 196 C337 217 349 249 357 291 C373 337 368 384 341 415 C323 436 288 443 251 438 C213 433 182 413 167 380 C153 347 157 309 175 271 C187 239 202 211 220 190 Z' if ALP else 'M175 166 C193 140 235 122 272 124 C316 124 355 143 372 168 C382 181 390 192 389 207 C389 223 369 234 352 246 C354 280 365 315 358 355 C351 399 324 431 285 440 C245 445 212 427 193 394 C177 368 172 337 176 303 C180 268 182 236 175 210 Z'
 else:
  body='M245 190 C269 181 298 191 316 216 C337 250 357 287 362 326 C366 368 344 409 309 431 C283 449 249 444 221 426 C193 409 177 376 173 344 C170 305 193 263 216 232 C227 214 237 199 245 190 Z' if ALP else 'M223 156 C236 131 267 120 291 126 C321 133 339 153 348 176 C363 178 380 184 389 194 C399 204 390 216 375 220 C359 226 347 237 341 251 C353 280 370 316 366 352 C362 391 338 421 306 436 C281 451 249 441 220 422 C190 402 168 371 163 341 C159 302 184 258 207 220 C218 196 216 176 223 156 Z'
 # Edge fill is a separately authored broad shadow, not a scaled/compressed whole animal.
 output.append(path(body,SHADE,part='torso core shadow'))
 output.append(f'<g transform="translate(5 -3)">{path(body,MAIN,part="continuous neck chest torso core")}</g>')
 if pose=='prone':
  output.append(path('M348 375 C371 366 399 380 405 402 C415 422 404 439 390 446 C380 455 346 455 334 445 C321 433 333 418 352 414 C335 407 334 386 348 375 Z',MAIN,part='near folded closed hind leg'))
  output.append(path('M350 389 C371 383 391 400 376 414 C365 422 348 430 355 439','none',LINE,part='folded hock crease'))
 if pose in ('support','prone'):
  arm='M170 340 C160 346 160 362 166 381 L174 402 C163 410 154 424 157 438 C160 451 181 454 198 450 C213 447 218 437 212 424 L206 400 L210 362 C214 345 201 335 187 335 C180 335 174 337 170 340 Z' if pose=='support' else 'M177 388 C162 390 158 403 167 416 L177 427 C162 426 152 435 157 445 C164 455 184 457 200 451 C215 446 219 435 211 424 L201 408 C199 394 191 385 177 388 Z'
  output.append(f'<g transform="translate(51 0)">{path(arm,MAIN,part="far closed support arm")}</g>')
  output.append(path(arm,MAIN,part='near closed support arm'))
  output.append(path('M161 433 C170 428 187 428 197 433','none',LINE,part='rounded grounded paw crease'))
  output.append(path('M212 433 C221 428 238 428 248 433','none',LINE,part='far rounded grounded paw crease'))
  if pose=='support':
   # Partial boundary strokes keep the shoulder cap joined to the chest.
   for shift,depth in ((51,'far'),(0,'near')):
    output.append(f'<g transform="translate({shift} 0)">'+path('M173 344 C163 351 162 370 166 383 L175 406','none',LINE,part=depth+' support outer elbow wrist boundary')+path('M201 347 C211 360 207 380 205 399 L211 421','none',LINE,part=depth+' support inner forearm boundary')+'</g>')

 else:
  output.append(capsule([322,302],[327,337],24,MAIN,'near attached tucked arm'))
  output.append(path('M305 322 C302 342 313 358 328 358 C342 357 349 341 347 325','none',LINE,part='near rounded tucked paw contour'))
 if ALP and pose in ('quarter','side'):
  face='M190 128 C181 110 194 97 210 100 C217 80 239 78 249 87 C265 65 292 70 302 89 C325 83 340 97 341 112 C357 113 365 133 357 146 C371 155 371 173 367 181 C382 184 391 198 380 211 C365 222 347 223 337 225 C307 241 265 237 239 229 C218 226 201 214 198 198 C185 186 183 164 190 151 C182 144 184 133 190 128 Z' if pose=='quarter' else 'M226 133 C218 114 234 96 250 92 C267 75 290 80 303 94 C325 97 335 118 332 139 C340 157 351 172 365 180 C381 183 397 194 389 207 C381 218 357 220 342 224 C324 237 292 240 270 231 C248 231 229 214 227 193 C219 176 220 153 226 133 Z'
  output.append(path(face,MAIN,part='head face occlusion silhouette'))
 output.append(head_layers(pose,False))
 if ALP and pose=='side':
  # Draw the attached near ear in front of crown bulk; only its basal seam is fur-covered.
  for layer in reversed(SOURCE['layers']):
   if layer['nm'] in ('right tall alpaca ear','right peach inner ear'):
    output.append(layer_svg(layer,'translate(316 85) scale(.91 1) translate(-341 -85)'))
  output.append(path('M288 122 C300 115 313 116 326 120 C339 124 343 135 331 140 C316 146 295 140 288 132 Z',MAIN,part='near ear basal wool overlap'))
 return ''.join(output)

OUT.mkdir(parents=True,exist_ok=True);(OUT/'svg').mkdir(exist_ok=True)
records=[]
for pose in ('front','raised_arm','support','prone','quarter','side'):
 char=static_pose(pose);shadow='<ellipse cx="265" cy="453" rx="170" ry="9" fill="#cd906a"/>'
 svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><g id="ground">{shadow}</g><g id="character">{char}</g></svg>'
 file=OUT/'svg'/f'{ANIMAL}_{pose}.svg';file.write_text(svg,encoding='utf-8');records.append({'pose':pose,'file':str(file.relative_to(OUT)),'sha256':hashlib.sha256(svg.encode()).hexdigest(),'stage':'STATIC_ONLY_NOT_A_TRANSITION'})
manifest={'animal':ANIMAL,'stage':'R3_static_five_fixes_review_pending','source_base_sha256':hashlib.sha256((BASE/'base'/f'{ANIMAL}_idle.json').read_bytes()).hexdigest(),'outputs':records,'animation_files_created':0,'transition_authorized':False,'production_30_authorized':False,'native_iphone_verified':False,'arm_width_reference':{'approved_front_tucked_width_px':47,'candidate_closed_wave_diameter_px':48,'ratio':48/47},'review':{'june':'pending','diana':'pending'},'method':'Explicit static pose paths and landmark placements. No arc-length pose interpolation, no animation samples, no R1 generator.'}
(OUT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
poses={r['pose']:(OUT/r['file']).read_text(encoding='utf-8') for r in records}
page='<!doctype html><meta charset="utf-8"><title>R2 static keyposes</title><style>body{margin:0;font:16px sans-serif;background:#f5f1e8}header{height:80px;padding:12px;box-sizing:border-box}select{padding:8px}#stage{width:512px;height:512px}svg{display:block}</style><header>'+ANIMAL+' · R2 정적키포즈만 / 전이 없음 <select id="pose">'+''.join('<option>'+r['pose']+'</option>' for r in records)+'</select></header><div id="stage"></div><script>const POSES='+json.dumps(poses,separators=(',',':'))+';window.showPose=name=>document.getElementById("stage").innerHTML=POSES[name];document.getElementById("pose").onchange=e=>showPose(e.target.value);showPose("front");window.ready=true;</script>'
(OUT/'preview.html').write_text(page,encoding='utf-8');print(ANIMAL,'static6 SVG authored; transition files0')
