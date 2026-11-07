import React from 'react';
import {Image,Text} from 'react-native';
import {emptyData,checkMorning,type RoutineData} from '../lib/routineModel';
import {monthAlbumCard,monthAlbumText} from '../lib/monthAlbum';
import {MonthAlbumCardView} from '../features/routine/MonthAlbumCard';
import {warmRender,WARM_TIMEOUT} from './warmRender';

// S2-07: 그려진 카드의 글자는 monthAlbumText 목록과 정확히 같다(달·동물·날짜·숫자 3개뿐).
const renderer=require('react-test-renderer');
const small=(data:RoutineData,key:string)=>checkMorning(checkMorning(data,key,'min',0),key,'min',1);
const data=['2026-11-02','2026-11-03','2026-11-10'].reduce(small,emptyData());
const card=monthAlbumCard(data,'2026-11','2026-11-20')!;

beforeAll(()=>warmRender(()=>React.createElement(MonthAlbumCardView,{card})),WARM_TIMEOUT);

async function rendered(){
 let tree:any;
 await renderer.act(async()=>{tree=renderer.create(React.createElement(MonthAlbumCardView,{card}))});
 const texts=tree.root.findAllByType(Text).map((t:any)=>[t.props.children].flat().join(''));
 const images=tree.root.findAllByType(Image).length;
 await renderer.act(async()=>tree.unmount());
 return {texts,images};
}

test('그려진 글자는 카드 글자 목록 그대로',async()=>{
 expect((await rendered()).texts).toEqual(monthAlbumText(card));
});
test('그림은 그 달 동물 얼굴 하나와 실천한 날 스티커뿐',async()=>{
 expect((await rendered()).images).toBe(1+card.stickers.length);
});

test('그림이 모두 불러와지면(실패 포함) 한 번만 알린다',async()=>{
 const onReady=jest.fn();let tree:any;
 await renderer.act(async()=>{tree=renderer.create(React.createElement(MonthAlbumCardView,{card,onReady}))});
 const images=tree.root.findAllByType(Image);
 await renderer.act(async()=>{images.slice(0,-1).forEach((i:any)=>i.props.onLoad?.())});
 expect(onReady).not.toHaveBeenCalled();
 await renderer.act(async()=>{images[images.length-1].props.onError?.();images[0].props.onLoad?.()});
 expect(onReady).toHaveBeenCalledTimes(1);
 await renderer.act(async()=>tree.unmount());
});
