// BL-88: 개인 복습 숫자. 숫자가 없거나 깨졌거나 스위치가 꺼지면 지금과 똑같은 간격이어야 한다.
import {createEmptyCard,Rating} from 'ts-fsrs';

type Model=typeof import('../lib/routineModel');
type Switches=typeof import('../lib/featureSwitches');
/** 앱을 새로 여는 것처럼, 주어진 개인 숫자로 모듈을 처음부터 불러온다. */
function launch(w:unknown):{model:Model;switches:Switches}{
 let model!:Model,switches!:Switches;
 jest.isolateModules(()=>{
  jest.doMock('../lib/fsrsPersonalParams',()=>({PERSONAL_FSRS_W:w}));
  model=require('../lib/routineModel');switches=require('../lib/featureSwitches');
 });
 return {model,switches};
}
// 앞 네 숫자가 새 카드의 첫 간격이다. 넷째(쉬움)를 50으로 두면 목표 기억률 0.9에서 첫 간격이 50일.
const PERSONAL=[2,8,20,50,6.4133,0.8334,3.0194,0.001,1.8722,0.1666,0.796,1.4835,0.0614,0.2629,1.6483,0.6014,1.8729,0.5425,0.0912,0.0658,0.1542];
const now=new Date('2026-11-09T01:00:00.000Z');
const firstEasyDays=(m:Model)=>m.scheduler.next(createEmptyCard(now),now,Rating.Easy).card.scheduled_days;
const previewEasyDays=(m:Model)=>m.scheduler.repeat(createEmptyCard(now),now)[Rating.Easy].card.scheduled_days;
const DEFAULT_DAYS=8; // ts-fsrs 5.2.3 기본 넷째 숫자 8.2956을 하루 단위로 내림

afterEach(()=>jest.dontMock('../lib/fsrsPersonalParams'));

test('with no personal numbers the switch being on changes nothing',()=>{
 const {model}=launch(null);
 expect(firstEasyDays(model)).toBe(DEFAULT_DAYS);
});

test('personal numbers with the switch on set the answer and the button preview',()=>{
 const {model}=launch(PERSONAL);
 expect(firstEasyDays(model)).toBe(50);
 expect(previewEasyDays(model)).toBe(50);
});

test('turning the switch off goes straight back to the default intervals',()=>{
 const {model,switches}=launch(PERSONAL);
 expect(firstEasyDays(model)).toBe(50);
 switches.setSwitchesForTest({device:{personalFsrs:false}});
 expect(firstEasyDays(model)).toBe(DEFAULT_DAYS);
 expect(previewEasyDays(model)).toBe(DEFAULT_DAYS);
});

test.each([
 ['too few numbers',[1,2,3]],
 ['a number that is not finite',[NaN,...PERSONAL.slice(1)]],
 ['a negative first interval',[-1,...PERSONAL.slice(1)]],
 ['not a list','0.2,1.2'],
])('%s falls back to the default instead of breaking study',(_name,w)=>{
 const {model}=launch(w);
 expect(firstEasyDays(model)).toBe(DEFAULT_DAYS);
});

test('the settings row appears only once there are numbers for it to turn off',()=>{
 const rowKeys=(s:Switches)=>s.FEATURE_SWITCH_ROWS.map(r=>r[0]);
 expect(rowKeys(launch(null).switches)).not.toContain('personalFsrs');
 expect(rowKeys(launch(PERSONAL).switches)).toContain('personalFsrs');
});
