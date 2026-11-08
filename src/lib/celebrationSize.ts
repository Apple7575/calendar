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

/**
 * BL-54 (Diana): with a result card, the friend takes the height that is left once the title and the card are laid out,
 * so no big gap opens between the card and the buttons. Never below min (120), never above the size it had before.
 * viewport: the scroll area's height; used: everything else in it (title block, card, gaps, padding).
 */
export function fitCelebrationMascot({viewport,used,min=120,max}:{viewport:number;used:number;min?:number;max:number}){
 if(!(viewport>0)||!(used>=0))return Math.max(min,Math.min(max,min));
 return Math.round(Math.max(min,Math.min(max,viewport-used)));
}
