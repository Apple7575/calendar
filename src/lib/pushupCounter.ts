export type PushupPose='up'|'down'|'between'|'out';
export type PushupCounter={count:number;phase:'ready'|'up'|'down';previous:PushupPose;frames:number};
export const emptyPushupCounter:PushupCounter={count:0,phase:'ready',previous:'out',frames:0};

/** One repetition requires stable top, bottom and top. A lost pose invalidates only the unfinished repetition. */
export function countPushup(state:PushupCounter,pose:PushupPose):PushupCounter{
 if(pose==='out')return {...emptyPushupCounter,count:state.count};
 const frames=state.previous===pose?state.frames+1:1;
 const next={...state,previous:pose,frames};
 if(frames<2)return next;
 if(pose==='down'&&state.phase==='up')return {...next,phase:'down'};
 if(pose==='up')return {...next,phase:'up',count:state.count+(state.phase==='down'?1:0)};
 return next;
}
