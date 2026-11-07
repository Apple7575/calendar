import {Alert,Linking,Platform} from 'react-native';

/**
 * S2-07 한 달 앨범 카드 저장(PM 조건 2026-11-07).
 * - 권한은 사진 '추가 전용'(requestPermissionsAsync(true)). 읽기 권한은 묻지 않는다.
 * - 거절하면 설정 안내 알림창은 앱이 켜져 있는 동안 한 번만. 그 뒤로는 화면의 한 줄 안내만 보인다.
 * - 웹 미리보기는 권한 없이 PNG를 내려받는다(검사용).
 */
export type MonthAlbumSaveResult='saved'|'denied'|'downloaded'|'failed';
export type MonthAlbumSaveDeps={
 os:string;
 requestAddOnly:(writeOnly:boolean)=>Promise<{granted:boolean}>;
 capture:(view:unknown,options:object)=>Promise<string>;
 saveToLibrary:(uri:string)=>Promise<void>;
 alert:(title:string,message:string,buttons:{text:string;style?:'cancel';onPress?:()=>void}[])=>void;
 openSettings:()=>void;
 download:(uri:string,name:string)=>void;
};
export const MONTH_ALBUM_SIZE={width:1080,height:1350} as const;

let deniedNoticeShown=false;
/** 테스트용: 한 번만 띄우는 안내를 다시 띄울 수 있게 한다. */
export function resetMonthAlbumNotice(){deniedNoticeShown=false;}

function defaultDeps():MonthAlbumSaveDeps{
 if(Platform.OS==='web')return {...nativeless(),capture:captureWeb};
 const MediaLibrary=require('expo-media-library'),{captureRef}=require('react-native-view-shot');
 return {
  ...nativeless(),
  requestAddOnly:writeOnly=>MediaLibrary.requestPermissionsAsync(writeOnly),
  capture:(view,options)=>captureRef(view,options),
  saveToLibrary:uri=>MediaLibrary.saveToLibraryAsync(uri),
 };
}
// 웹: view-shot의 웹 구현은 findNodeHandle을 불러 실패한다. ref가 곧 DOM 요소라 html2canvas(view-shot이 쓰는 것)로 직접 찍는다.
async function captureWeb(view:unknown,options:object){
 const html2canvas=require('html2canvas').default??require('html2canvas');
 const {width,height}=options as {width:number;height:number};
 const element=view as HTMLElement,scale=width/element.offsetWidth;
 const canvas:HTMLCanvasElement=await html2canvas(element,{scale,backgroundColor:null,logging:false});
 if(canvas.width===width&&canvas.height===height)return canvas.toDataURL('image/png');
 const out=document.createElement('canvas');out.width=width;out.height=height;out.getContext('2d')!.drawImage(canvas,0,0,width,height);
 return out.toDataURL('image/png');
}
function nativeless():MonthAlbumSaveDeps{
 return {
  os:Platform.OS,
  requestAddOnly:async()=>({granted:false}),
  capture:async()=>{throw new Error('no capture');},
  saveToLibrary:async()=>{throw new Error('no library');},
  alert:(title,message,buttons)=>Alert.alert(title,message,buttons),
  openSettings:()=>{void Linking.openSettings();},
  download:(uri,name)=>{const a=document.createElement('a');a.href=uri;a.download=name;document.body.appendChild(a);a.click();a.remove();},
 };
}

/** ready: 카드 그림(동물 얼굴·스티커)이 다 불러와지고 한 프레임 지난 뒤 끝나는 기다림. 찍기 전에 기다린다. */
export async function saveMonthAlbum(view:unknown,month:string,deps:MonthAlbumSaveDeps=defaultDeps(),ready:()=>Promise<void>=async()=>{}):Promise<MonthAlbumSaveResult>{
 try{
  if(deps.os==='web'){
   await ready();
   const uri=await deps.capture(view,{format:'png',result:'data-uri',...MONTH_ALBUM_SIZE});
   deps.download(uri,`month-album-${month}.png`);
   return 'downloaded';
  }
  const permission=await deps.requestAddOnly(true);
  if(!permission.granted){
   if(!deniedNoticeShown){
    deniedNoticeShown=true;
    deps.alert('사진 추가를 허용해 주세요','설정 > 사진에서 "사진 추가만"을 허용하면 카드를 저장할 수 있어요.',[{text:'닫기',style:'cancel'},{text:'설정 열기',onPress:deps.openSettings}]);
   }
   return 'denied';
  }
  await ready();
  // 화면 밖(left -10000)에 그린 뷰는 iOS 기본 방식(drawViewHierarchyInRect)에서 빈 그림이 될 수 있다(Felix 리뷰).
  const uri=await deps.capture(view,{format:'png',result:'tmpfile',useRenderInContext:true,...MONTH_ALBUM_SIZE});
  await deps.saveToLibrary(uri);
  return 'saved';
 }catch{return 'failed';}
}
