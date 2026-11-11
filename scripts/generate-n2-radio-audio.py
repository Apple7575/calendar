"""Resumable bounded speech generation. Credentials only from environment, never logged."""
from pathlib import Path
import concurrent.futures,hashlib,json,os,re,subprocess,time,urllib.request,urllib.error

ROOT=Path(__file__).resolve().parents[1]
WORK=ROOT.parent/'rey-out/n2-production'
WORK.mkdir(parents=True,exist_ok=True)
RAW=WORK/'raw';RAW.mkdir(exist_ok=True)
KEY=os.environ.get('OPENAI_API_KEY')
if not KEY:raise SystemExit('OPENAI_API_KEY missing')
MODEL='gpt-4o-mini-tts-2025-12-15'
INSTRUCTIONS='標準的な日本語の落ち着いたラジオの語り手として、自然な抑揚で読んでください。中上級の日本語学習者向けです。本文だけを一度読み、前置き、説明、翻訳、繰り返しを追加しないでください。句読点と段落に自然な短い間を置き、単語ごとに区切らないでください。'
programs=json.loads((ROOT/'assets/radio/n2-programs.json').read_text(encoding='utf-8'))['programs']

def checked(args):
    r=subprocess.run(args,stdout=subprocess.PIPE,stderr=subprocess.PIPE,creationflags=subprocess.CREATE_NO_WINDOW)
    if r.returncode:raise RuntimeError('Audio conversion failed: '+r.stderr.decode('utf-8',errors='replace')[-300:])
    return r

def generate(item):
    pid,s=item
    payload=dict(model=MODEL,voice='cedar',input=s['ja'],instructions=INSTRUCTIONS,response_format='mp3',speed=.95)
    digest=hashlib.sha256(json.dumps(payload,ensure_ascii=False,sort_keys=True).encode()).hexdigest()
    raw=RAW/f'{digest}.mp3';dest=ROOT/'assets/radio'/pid/f"{s['id']:03}-{digest[:12]}.mp3"
    dest.parent.mkdir(exist_ok=True)
    generated=False
    if not raw.exists():
        for attempt in range(3):
            req=urllib.request.Request('https://api.openai.com/v1/audio/speech',data=json.dumps(payload,ensure_ascii=False).encode(),headers={'Authorization':'Bearer '+KEY,'Content-Type':'application/json'})
            try:
                with urllib.request.urlopen(req,timeout=180) as response:audio=response.read()
                if len(audio)<1000:raise RuntimeError('Speech response too small')
                raw.write_bytes(audio);generated=True;break
            except urllib.error.HTTPError as exc:
                if exc.code not in (429,500,502,503,504) or attempt==2:raise RuntimeError(f'TTS HTTP {exc.code}; no credentials logged') from None
                time.sleep(3*(attempt+1))
    if not dest.exists():
        probe=checked(['ffprobe','-v','error','-show_entries','format=duration','-of','json',str(raw)])
        duration=float(json.loads(probe.stdout)['format']['duration'])
        detect=checked(['ffmpeg','-hide_banner','-i',str(raw),'-af','silencedetect=noise=-45dB:d=0.08','-f','null','-'])
        log=detect.stderr.decode(errors='replace')
        starts=[float(x) for x in re.findall(r'silence_start: ([\d.]+)',log)]
        ends=[float(x) for x in re.findall(r'silence_end: ([\d.]+)',log)]
        start=max(0,ends[0]-.02) if starts and starts[0]<.03 and ends else 0
        end=min(duration,starts[-1]+.08) if starts and ends and ends[-1]>=duration-.05 else duration
        assert end-start>2
        checked(['ffmpeg','-v','error','-y','-i',str(raw),'-ss',str(start),'-t',str(end-start),'-ar','24000','-ac','1','-codec:a','libmp3lame','-b:a','96k','-write_xing','1',str(dest)])
    info=json.loads(checked(['ffprobe','-v','error','-show_entries','format=duration','-of','json',str(dest)]).stdout)
    checked(['ffmpeg','-v','error','-i',str(dest),'-f','null','-'])
    return dict(key=s['audio'],file=str(dest.relative_to(ROOT)).replace('\\','/'),sha256=hashlib.sha256(dest.read_bytes()).hexdigest(),duration=float(info['format']['duration']),bytes=dest.stat().st_size,payload=payload,requestHash=digest,generated=generated)

items=[(p['id'],s) for p in programs for s in p['sentences']]
rows=[]
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
    for done in concurrent.futures.as_completed([pool.submit(generate,item) for item in items]):
        row=done.result();rows.append(row)
        with (WORK/'generation.jsonl').open('a',encoding='utf-8') as log:log.write(json.dumps(row,ensure_ascii=False)+'\n')
        print(f"{len(rows)}/{len(items)} {row['key']} {row['duration']:.1f}s",flush=True)
rows.sort(key=lambda x:x['key'])
(WORK/'audio-manifest.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
lines=['// Original N2 radio recordings; literal requires for Metro.','export const n2RadioAudio: Record<string,number> = {']
lines += [f'  "{r["key"]}": require("./{r["file"].removeprefix("assets/radio/")}"),' for r in rows]
lines+=['};','']
(ROOT/'assets/radio/n2RadioAudio.ts').write_text('\n'.join(lines),encoding='utf-8')
print('COMPLETE',len(rows),'clips',round(sum(r['duration'] for r in rows)/60,1),'minutes',flush=True)
