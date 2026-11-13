import {currentTrailPlace,enterView,noteScreen,noteTap,recentTrail,resetTrail} from '../lib/trail';

// #PKWHH: "지금 화면"이 route 이름 하나뿐이라 화면 안 보기·열린 창을 구분하지 못했다.
beforeEach(()=>resetTrail());

test('place = screen > views of that screen, innermost last; views of a screen underneath are not attached',()=>{
 noteScreen('LongRadio');
 const leaveView=enterView('대본','LongRadio');
 const leaveSheet=enterView('보기 설정','LongRadio');
 expect(currentTrailPlace()).toBe('LongRadio > 대본 > 보기 설정');
 leaveSheet();
 expect(currentTrailPlace()).toBe('LongRadio > 대본');
 noteScreen('Study');
 expect(currentTrailPlace()).toBe('Study');
 leaveView();
 noteScreen('LongRadio');
 expect(currentTrailPlace()).toBe('LongRadio');
});

test('views without a known screen attach to whatever screen is current, and taps record the full place',()=>{
 noteScreen('CommuteRadio');
 const leave=enterView('듣기 설정',null);
 noteTap('Action·play');
 expect(recentTrail().at(-1)).toMatchObject({kind:'tap',screen:'CommuteRadio > 듣기 설정'});
 leave();
 expect(currentTrailPlace()).toBe('CommuteRadio');
});

test('no screen yet means no place',()=>{
 enterView('창',null);
 expect(currentTrailPlace()).toBeNull();
});
