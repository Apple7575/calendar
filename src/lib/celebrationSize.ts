/**
 * The friend's size. A screen with a result card under the friend (the routine done screen, children) gives the friend
 * less room so the card and its rounded bottom stay above the buttons on iPhone 13 Pro, at least 120 (BL-17, Diana·June).
 * The rest scrolls (large text). Milestones and screens without a card keep their size.
 */
export function celebrationMascotSize({width,height,milestone=false,detailedResult=false,withCard=false}:{width:number;height:number;milestone?:boolean;detailedResult?:boolean;withCard?:boolean}){
 if(milestone)return Math.min(360,width-32,Math.max(175,height*.43));
 if(detailedResult)return Math.min(360,width-32,Math.max(175,height*.23));
 if(withCard)return Math.min(360,width-32,Math.max(120,height*.2));
 return Math.min(360,width-32,Math.max(175,height*.34));
}
