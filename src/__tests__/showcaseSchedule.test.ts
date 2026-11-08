import React from 'react';
import {useDayData} from '../hooks/useDayData';
import {useGoogleEvents} from '../hooks/useGoogleEvents';
import {showcaseEvents} from '../lib/showcase';
import {supabase} from '../lib/supabase';
import * as googleCalendar from '../lib/googleCalendar';

// BL-39 (Sophie 리뷰): 예시 기록 모드의 오늘 탭은 실제 일정(Supabase·구글)을 부르지 않는다. 캡처에 실제 일정 제목이 찍히지 않게.
jest.mock('@react-navigation/native',()=>({useFocusEffect:(effect:()=>void|(()=>void))=>{const R=require('react');R.useEffect(effect,[effect]);}}));
jest.mock('../lib/supabase',()=>({supabase:{auth:{getUser:jest.fn(async()=>({data:{user:{id:'u1'}}}))}}}));
jest.mock('../lib/events',()=>({listLocalEventsInRange:jest.fn(async()=>[{id:'real',title:'실제 일정'}])}));
jest.mock('../lib/tasks',()=>({listTasks:jest.fn(async()=>[])}));
jest.mock('../lib/diary',()=>({getDiaryWithPhotos:jest.fn(async()=>({diary:null,photos:[]}))}));
jest.mock('../lib/routines',()=>({listRoutines:jest.fn(async()=>[]),listCheckedRoutineIds:jest.fn(async()=>new Set()),routinesForDate:()=>[]}));
jest.mock('../lib/recurrence',()=>({expandEventRows:(rows:any[])=>rows}));
jest.mock('../lib/googleCalendar',()=>({listEvents:jest.fn(async()=>[])}));
jest.mock('../lib/googleTokens',()=>({GoogleNotLinkedError:class extends Error{}}));
const renderer=require('react-test-renderer');
beforeEach(()=>{jest.clearAllMocks();(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;});

async function run(enabled:boolean){
 let day:any,google:any;
 function Probe(){day=useDayData('2026-11-08',enabled);google=useGoogleEvents('2026-11',enabled);return null;}
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(Probe));});
 await renderer.act(async()=>{await google.refresh();await day.reload();});
 await renderer.act(async()=>tree.unmount());
 return {day,google};
}

test('대조: 평소에는 일정을 서버와 구글에서 불러온다',async()=>{
 const {day}=await run(true);
 expect(supabase.auth.getUser).toHaveBeenCalled();
 expect(googleCalendar.listEvents).toHaveBeenCalled();
 expect(day.localEvents.map((e:any)=>e.title)).toEqual(['실제 일정']);
});

test('예시 모드(enabled=false): 서버·구글을 한 번도 부르지 않고 빈 일정만',async()=>{
 const {day,google}=await run(false);
 expect(supabase.auth.getUser).not.toHaveBeenCalled();
 expect(googleCalendar.listEvents).not.toHaveBeenCalled();
 expect(day.localEvents).toEqual([]);
 expect(day.loading).toBe(false);
 expect(google.events).toEqual([]);
});

test('오늘 탭의 예시 일정은 그날 2개, 직접 만든 제목',()=>{
 const events=showcaseEvents('2026-11-08');
 expect(events.map(e=>e.title)).toEqual(['영어 모의 면접 연습','N3 단어 복습']);
 expect(events.every(e=>e.startAt<e.endAt&&e.id.startsWith('showcase-'))).toBe(true);
});
