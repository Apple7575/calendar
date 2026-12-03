import React,{useMemo,useState} from 'react';
import {View} from 'react-native';
import WebView from 'react-native-webview';
import {allowEmbedNavigation,embedHtml,EMBED_ORIGIN,parseEmbedMessage} from '../../lib/videos/youtubeEmbed';
import {Notice} from '../routine/ui';

export function ChallengeVideo({videoId,title}:{videoId:string;title:string}){
 const [error,setError]=useState(false);
 const source=useMemo(()=>({html:embedHtml(videoId,0,false),baseUrl:EMBED_ORIGIN}),[videoId]);
 return <>
  <View style={{width:'100%',aspectRatio:16/9,borderRadius:16,overflow:'hidden',backgroundColor:'#000'}}>
   <WebView accessibilityLabel={title} source={source} style={{flex:1,backgroundColor:'#000'}} originWhitelist={['*']}
    allowsInlineMediaPlayback allowsFullscreenVideo allowsLinkPreview={false}
    onShouldStartLoadWithRequest={request=>allowEmbedNavigation(request.url,request.isTopFrame!==false)
     &&(!request.url.includes('/embed/')||request.url.split('/embed/')[1]?.split(/[?#/]/)[0]===videoId)}
    onMessage={event=>{if(parseEmbedMessage(event.nativeEvent.data)?.type==='error')setError(true)}} onError={()=>setError(true)}/>
  </View>
  {error?<Notice tone="warning">영상 제공자가 앱 안 재생을 허용하지 않았어요. 아래 원본 링크에서 열 수 있어요.</Notice>:null}
 </>;
}
