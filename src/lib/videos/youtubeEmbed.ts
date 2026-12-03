/** 앱 안 재생용 YouTube IFrame 플레이어 페이지. WebView에 html로 넣고 baseUrl을 EMBED_ORIGIN으로 둔다. */
export const EMBED_ORIGIN='https://routine.app.local';

/** WebView에 넣어 플레이어를 멈추는 코드. */
export const PAUSE_JS='try{window.player&&window.player.pauseVideo&&window.player.pauseVideo()}catch(e){};true;';

/** v: 그때 플레이어에 실린 영상 id(페이지가 알 때만). 다른 영상이면 화면이 무시한다. */
export type EmbedMessage={type:'state';state:number;v?:string}|{type:'time';t:number;v?:string}|{type:'error';code:number};

/** JSON 문자열을 <script> 안에 그대로 넣어도 닫는 태그가 생기지 않게 한다. */
const literal=(v:unknown)=>JSON.stringify(v).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');

/**
 * autoplay=false는 남은 시간 없이 열 때. 재생이 잠깐 비치지 않게 한다.
 * 플레이어 안의 끝 화면·일시정지 화면에서 다른 영상을 눌러도 앱 안에서 이어 보지 않게:
 *  - 다른 영상이 실리면 바로 이 영상으로 되돌리고(cueVideoById) 멈춤으로 알린다. 그 영상의 시간·상태는 보내지 않는다.
 *  - 끝나면(ENDED) 끝 알림을 보낸 뒤 stopVideo로 관련 영상 끝 화면을 닫는다. 다시 재생할 때까지 시간도 보내지 않는다.
 */
export function embedHtml(videoId:string,startS:number,autoplay=true):string{
 const start=Number.isFinite(startS)&&startS>0?Math.floor(startS):0;
 return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>html,body{margin:0;padding:0;height:100%;background:#000;overflow:hidden}#player{position:absolute;inset:0;width:100%;height:100%}</style></head>
<body><div id="player"></div>
<script>
var VID=${literal(videoId)},lastT=${start},ended=false;
function send(m){try{window.ReactNativeWebView.postMessage(JSON.stringify(m))}catch(e){}}
function current(p){try{var d=p&&p.getVideoData&&p.getVideoData();return d&&d.video_id?String(d.video_id):''}catch(e){return ''}}
function onYouTubeIframeAPIReady(){
 window.player=new YT.Player('player',{width:'100%',height:'100%',videoId:VID,
  playerVars:{playsinline:1,rel:0,modestbranding:1,start:${start},autoplay:${autoplay?1:0},origin:${literal(EMBED_ORIGIN)}},
  events:{
   onStateChange:function(e){
    var p=e.target,v=current(p);
    if(v&&v!==VID){send({type:'state',state:2});try{p.cueVideoById({videoId:VID,startSeconds:Math.floor(lastT)})}catch(x){}return;}
    if(e.data===0){ended=true;send({type:'state',state:0,v:VID});try{p.stopVideo()}catch(x){}return;}
    if(e.data===1)ended=false;
    send({type:'state',state:e.data,v:VID});
   },
   onError:function(e){send({type:'error',code:e.data})}
  }});
 setInterval(function(){try{var p=window.player,v;if(!p||!p.getCurrentTime||ended)return;v=current(p);if(v&&v!==VID)return;lastT=p.getCurrentTime();send({type:'time',t:lastT,v:VID})}catch(e){}},1000);
}
</script>
<script src="https://www.youtube.com/iframe_api"></script>
</body></html>`;
}

export function parseEmbedMessage(s:string):EmbedMessage|null{
 let m:any;
 try{m=JSON.parse(s);}catch{return null;}
 if(!m||typeof m!=='object')return null;
 const n=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
 const v=typeof m.v==='string'&&m.v?{v:m.v as string}:{};
 if(m.type==='state'&&n(m.state))return {type:'state',state:m.state,...v};
 if(m.type==='time'&&n(m.t))return {type:'time',t:m.t,...v};
 if(m.type==='error'&&n(m.code))return {type:'error',code:m.code};
 return null;
}

/**
 * 플레이어 페이지가 갈 수 있는 곳. 제목·로고를 눌러 youtube.com으로 나가는 이동은 막는다.
 * 맨 위 창: about:blank, EMBED_ORIGIN, youtube(-nocookie).com/embed, googlevideo만.
 * 안쪽 프레임(플레이어 속 광고 등)은 화면을 떠나게 하지 못해 https면 두되, 유튜브 일반 페이지는 막는다.
 */
export function allowEmbedNavigation(url:string,isTopFrame=true,onlyVideoId?:string):boolean{
 if(url==='about:blank'||url.startsWith('about:srcdoc'))return true;
 if(url===EMBED_ORIGIN||url.startsWith(EMBED_ORIGIN+'/'))return true;
 // RN의 URL은 hostname을 읽지 못할 수 있어 직접 나눈다.
 const m=/^https:\/\/([^/?#:@]+)(?::\d+)?([/?#]|$)(.*)$/i.exec(url);
 if(!m)return false;
 const host=m[1].toLowerCase(),path=m[2]==='/'?'/'+m[3]:'';
 const youtube=host==='youtu.be'||/(^|\.)youtube(-nocookie)?\.com$/.test(host);
 if(youtube)return /^(www\.)?youtube(-nocookie)?\.com$/.test(host)&&path.startsWith('/embed/')&&(!onlyVideoId||path.split(/[?#]/,1)[0]===`/embed/${onlyVideoId}`);
 if(host==='googlevideo.com'||host.endsWith('.googlevideo.com'))return true;
 return !isTopFrame;
}
