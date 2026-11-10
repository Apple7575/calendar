import {addDays} from '../../lib/dateUtils';
import {AlbumSceneInput,recordAlbumScene,weekStart} from '../../lib/friendAlbum';
import {emptyData,routineDay} from '../../lib/routineModel';

/** Web preview only (?albumDemo=1): two weeks of scenes, so badges and the week arrows can be looked at. */
const repeated:[AlbumSceneInput,number][]=[
 [{friend:'C01',action:'A11',place:'morning'},6],[{friend:'C01',action:'A12',place:'morning'},7],[{friend:'C01',action:'A14',place:'morning'},5],
 [{friend:'C03',action:'A29',place:'gym'},4],[{friend:'C02',action:'A26',place:'words'},3],[{friend:'C04',action:'A12',place:'evening'},5],
 [{friend:'C04',action:'A30',place:'evening'},3],[{friend:'C03',action:'A27',place:'study'},2],[{friend:'C01',action:'A25',place:'morning'},2],
];
const fresh:AlbumSceneInput[]=[{friend:'C02',action:'A24',place:'words'},{friend:'C04',action:'A45',place:'evening'},{friend:'C03',action:'A22',place:'study'}];

export function albumDemoData(){
 const thisWeek=weekStart(routineDay());
 let data=emptyData();
 const days=(week:string,count:number)=>Array.from({length:count},(_,i)=>addDays(week,i));
 for(const week of [addDays(thisWeek,-7),thisWeek])for(const [scene,count] of repeated)for(const day of days(week,count))data=recordAlbumScene(data,scene,day);
 for(const scene of fresh)data=recordAlbumScene(data,scene,addDays(thisWeek,1));
 return data;
}
