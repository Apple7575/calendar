"""ASR spot-check: first and last segment of every episode, with no target-text prompt."""
from pathlib import Path
import concurrent.futures,difflib,json,os,re,time,urllib.request,uuid
ROOT=Path(__file__).resolve().parents[1];WORK=ROOT.parent/'rey-out/n2-production'
rows=json.loads((WORK/'audio-manifest.json').read_text(encoding='utf-8'))
KEY=os.environ['OPENAI_API_KEY']
MODEL=os.environ.get('RADIO_ASR_MODEL','gpt-4o-mini-transcribe')
def audit(row):
    cache=WORK/(row['key'].replace('/','-')+'-'+row['sha256'][:12]+'-'+MODEL+'-asr.json')
    if cache.exists():return json.loads(cache.read_text(encoding='utf-8'))
    boundary='rey'+uuid.uuid4().hex;chunks=[]
    for name,value in [('model',MODEL),('language','ja'),('response_format','json')]:
        chunks.append((f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n{value}\r\n').encode())
    chunks.append((f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="clip.mp3"\r\nContent-Type: audio/mpeg\r\n\r\n').encode()+(ROOT/row['file']).read_bytes()+b'\r\n')
    chunks.append(f'--{boundary}--\r\n'.encode())
    req=urllib.request.Request('https://api.openai.com/v1/audio/transcriptions',data=b''.join(chunks),headers={'Authorization':'Bearer '+KEY,'Content-Type':'multipart/form-data; boundary='+boundary})
    with urllib.request.urlopen(req,timeout=120) as response:result=json.load(response)
    text=result['text'];normalize=lambda s:re.sub(r'[\W_\s]','',s)
    expected=row['payload']['input'];ratio=difflib.SequenceMatcher(None,normalize(expected),normalize(text),autojunk=False).ratio()
    output={'key':row['key'],'expected':expected,'transcript':text,'text_similarity':ratio,'model':MODEL,'prompt_supplied':False}
    cache.write_text(json.dumps(output,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');return output
selected=[r for r in rows if r['key'].endswith(('/001','/012'))]
results=[]
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
    for r in pool.map(audit,selected):results.append(r);print(r['key'],round(r['text_similarity'],3),flush=True)
(WORK/('asr-spotcheck-'+MODEL+'.json')).write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print('ASR checked',len(results),'segments; requires review if similarity < .9')
