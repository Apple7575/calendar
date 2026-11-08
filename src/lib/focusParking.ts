// BL-80 (#61): "parking" for thoughts that come up while focusing. One line from the timer menu, shown again when the
// rest opens and when the run ends. Pure list rules here; the phone-only store is focusParkingStore.ts.
// Nothing here touches the timer, rewards or penalties.
export type ParkingNote={id:string;text:string;at:number;done?:true};
export const PARKING_KEY='focus.parking.v1';
/** One line, short enough to read at a glance on the rest screen. */
export const PARKING_TEXT_MAX=80;
/** Old lines drop off the front once the list is this long. */
export const PARKING_MAX=20;

const isNote=(n:unknown):n is ParkingNote=>{
 const o=n as ParkingNote;
 return !!o&&typeof o.id==='string'&&typeof o.text==='string'&&o.text.trim().length>0&&typeof o.at==='number'&&(o.done===undefined||o.done===true);
};
export function parseParking(raw:string|null):ParkingNote[]{
 if(!raw)return [];
 try{const v=JSON.parse(raw);return Array.isArray(v)?v.filter(isNote).map(({id,text,at,done})=>done?{id,text,at,done}:{id,text,at}):[];}catch{return [];}
}
export function addParking(list:ParkingNote[],text:string,id:string,now:number):ParkingNote[]{
 const line=text.trim().slice(0,PARKING_TEXT_MAX);
 if(!line)return list;
 return [...list,{id,text:line,at:now}].slice(-PARKING_MAX);
}
export const toggleParking=(list:ParkingNote[],id:string):ParkingNote[]=>list.map(n=>n.id!==id?n:n.done?{id:n.id,text:n.text,at:n.at}:{...n,done:true});
export const openParking=(list:ParkingNote[])=>list.filter(n=>!n.done);
export const removeDoneParking=(list:ParkingNote[])=>list.filter(n=>!n.done);
export const removeParking=(list:ParkingNote[],id:string)=>list.filter(n=>n.id!==id);
/** The first new line after everything was ticked starts a clean list, so old ticked lines do not come back on another day. */
export const startFreshParking=(list:ParkingNote[])=>openParking(list).length?list:[];
export const PARKING_CARD_LINES=3;
/** Study tab card: nothing when no line is open. Lines stay where they are while being ticked, and the window only moves once the first three are all ticked. */
export function parkingCardLines(list:ParkingNote[]):ParkingNote[]{
 const firstOpen=list.findIndex(n=>!n.done);
 if(firstOpen<0)return [];
 const start=firstOpen<PARKING_CARD_LINES?0:Math.min(firstOpen,list.length-PARKING_CARD_LINES);
 return list.slice(start,start+PARKING_CARD_LINES);
}
