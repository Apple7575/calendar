import {useEffect} from 'react';
import {AlbumSceneInput,recordAlbumScene} from '../../lib/friendAlbum';
import {useRoutine} from './RoutineProvider';

/** BL-79: writes the friend a finish screen is showing. `update` always saves, so an already written scene skips it. */
export function useAlbumScene(scene:AlbumSceneInput|null){
 const {data,update,dayKey,ready}=useRoutine();
 const id=scene?`${scene.friend}:${scene.action}:${scene.place}`:'';
 useEffect(()=>{
  if(!scene||!ready||recordAlbumScene(data,scene,dayKey)===data)return;
  void update(s=>recordAlbumScene(s,scene,dayKey)).catch(()=>{});
  // Once per scene and day: a redraw or a new `data` must not write again.
 },[id,dayKey,ready]);// eslint-disable-line react-hooks/exhaustive-deps
}
