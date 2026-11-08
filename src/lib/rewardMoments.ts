/**
 * When a reward screen (EarnedReward) was last shown, kept in memory only. S1-10 (Grace): starting from a saved plan shows
 * the plan reward, then the timer, then the reservation reward, back to back with two sounds. A small reward right after
 * another one stays quiet; its minutes are in the wallet either way.
 */
let lastShownAt=0;
export function markRewardShown(at=Date.now()){lastShownAt=Math.max(lastShownAt,at);}
export const rewardShownWithin=(ms:number,now=Date.now())=>lastShownAt>0&&now-lastShownAt>=0&&now-lastShownAt<ms;
/** For tests. */
export function resetRewardShown(){lastShownAt=0;}
