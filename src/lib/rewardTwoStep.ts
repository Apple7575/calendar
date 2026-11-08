// BL-69 (decision #54 A, Diana v2): sizes for the big friend behind the two reward pages. Look only; no reward values here.
// The poster picture is square; the character fills x 0.22–0.69 and y 0.355–0.835 of it (Diana's measurement).
const CHAR_X=0.475,CHAR_TOP=0.355,CHAR_CENTRE=0.455;

export type RewardStage={landscape:boolean;characterWidth:number;mascotSize:number;mascotTop:number;mascotLeft:number;stageHeight:number;overlap:number;columnWidth:number};

/** Portrait: character about 74% of the width (290 on a 390 phone), head just under the dots, body behind the card.
 * Large text: character 220 on a 120 stage. Landscape: the friend fills the left 330 column, cut at the left and bottom. */
export function rewardStage(width:number,height:number,fontScale:number):RewardStage{
 if(width>height){
  const columnWidth=330,characterWidth=380,mascotSize=Math.round(characterWidth/CHAR_X);
  return {landscape:true,characterWidth,mascotSize,columnWidth,stageHeight:height,overlap:0,
   mascotLeft:Math.round(columnWidth/2-CHAR_CENTRE*mascotSize),mascotTop:Math.round(-CHAR_TOP*mascotSize+20)};
 }
 const large=fontScale>=1.3,characterWidth=large?220:Math.min(290,Math.round(width*0.745)),mascotSize=Math.round(characterWidth/CHAR_X);
 return {landscape:false,characterWidth,mascotSize,columnWidth:width,overlap:28,
  stageHeight:large?120:Math.min(300,Math.round(height*0.355)),
  mascotLeft:Math.round(width/2-CHAR_CENTRE*mascotSize),mascotTop:Math.round(-CHAR_TOP*mascotSize+4)};
}

/** Page two asks "keep studying?" (with the lock line and both choices) only while the timer waits for a choice. */
export function rewardSecondPage({asking}:{asking:boolean}):'choose'|'next'{
 return asking?'choose':'next';
}
