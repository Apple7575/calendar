import React from 'react';

export function ChallengeVideo({videoId,title}:{videoId:string;title:string}){
 return <iframe title={title} src={`https://www.youtube-nocookie.com/embed/${videoId}?rel=0&playsinline=1`}
  allow="encrypted-media; fullscreen; picture-in-picture" sandbox="allow-scripts allow-same-origin allow-presentation" allowFullScreen
  style={{display:'block',width:'100%',aspectRatio:'16/9',border:0,borderRadius:16,backgroundColor:'#000'}}/>;
}
