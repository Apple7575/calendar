// BL-69 (decision #54 A, Diana v2): sizes for the big friend behind the two reward pages. Look only; no reward values here.
// The poster picture is square; the character fills x 0.22–0.69 and y 0.355–0.835 of it (Diana's measurement).
const CHAR_X=0.475,CHAR_TOP=0.355,CHAR_CENTRE=0.455;

export type RewardStage={landscape:boolean;characterWidth:number;mascotSize:number;mascotTop:number;mascotLeft:number;stageHeight:number;overlap:number;columnWidth:number};

/** Portrait: character about half the width (195 on a 390 phone; was 290 until the lead asked for a smaller friend on 11/12),
 * head just under the dots, a little of the body behind the card. Large text: character 150 on a 110 stage.
 * Landscape: the friend fills the left 330 column, cut at the left and bottom. */
export function rewardStage(width:number,height:number,fontScale:number):RewardStage{
 if(width>height){
  const columnWidth=330,characterWidth=380,mascotSize=Math.round(characterWidth/CHAR_X);
  return {landscape:true,characterWidth,mascotSize,columnWidth,stageHeight:height,overlap:0,
   mascotLeft:Math.round(columnWidth/2-CHAR_CENTRE*mascotSize),mascotTop:Math.round(-CHAR_TOP*mascotSize+20)};
 }
 const large=fontScale>=1.3,characterWidth=large?150:Math.min(195,Math.round(width*0.5)),mascotSize=Math.round(characterWidth/CHAR_X);
 return {landscape:false,characterWidth,mascotSize,columnWidth:width,overlap:28,
  stageHeight:large?110:Math.min(215,Math.round(height*0.255)),
  mascotLeft:Math.round(width/2-CHAR_CENTRE*mascotSize),mascotTop:Math.round(-CHAR_TOP*mascotSize+4)};
}

/** Portrait: how far to move the friend and the card down so the pair sits in the middle of the room above the buttons
 * instead of leaving the bottom empty (lead 11/12). room = height of the scroll area, card = measured card height.
 * Page two keeps page one's lift so the friend stays put, and gives up only what it needs to fit. */
export function rewardLift(room:number,stage:Pick<RewardStage,'stageHeight'|'overlap'|'landscape'>,card:number,keep?:number):number{
 if(stage.landscape||!(room>0)||!(card>0))return 0;
 const free=Math.max(0,Math.floor(room-(stage.stageHeight-stage.overlap)-card-8)),centred=Math.floor(free/2);
 return keep===undefined?centred:Math.min(keep,free);
}

/** Page two asks "keep studying?" (with the lock line and both choices) only while the timer waits for a choice. */
export function rewardSecondPage({asking}:{asking:boolean}):'choose'|'next'{
 return asking?'choose':'next';
}

/** Landscape has 369 pt on a 13 Pro, so the card tightens and page two puts the streak beside the week (Diana v2, June review). */
export function rewardCardFit(landscape:boolean){
 return landscape?{padding:10,gap:4,amountSize:34,amountLine:40,streakBesideWeek:true}:{padding:16,gap:8,amountSize:52,amountLine:60,streakBesideWeek:false};
}

export type RewardKind='plan'|'handwriting'|'speaking'|'content'|'reservation';
/** Why +N came: one small line under it (Diana v2 supplement). Labels and units are the old tiles' ones.
 * Pending handwriting has no earned time yet, so it shows the count alone. */
export function rewardQuantityLine(kind:RewardKind,quantity:number,pending:boolean):string{
 const label=kind==='reservation'?'지킨 예약':kind==='content'?'인증한 영상':kind==='speaking'?'인정 글자':kind==='plan'?'저장한 계획':'인정 필기';
 const unit=kind==='reservation'?'번':kind==='plan'||kind==='content'?'개':'자';
 return (pending?'':'이번 적립 시간 · ')+`${label} ${quantity}${unit}`;
}
